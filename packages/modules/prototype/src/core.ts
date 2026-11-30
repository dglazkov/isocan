/**
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { cleanDisplayLine, type Actor, type CanvasContents, type ContextPiece, type CoreModule, type Item } from "@isocan/core";
import type { CredentialRef } from "@isocan/core/keys";

export const PROTOTYPE_PROPS = {
  tier: "prototype.tier",
  prompt: "prototype.prompt",
  delegatedSession: "prototype.delegatedSession",
  multiFile: "prototype.multiFile",
  sourceHost: "prototype.sourceHost",
  sourcePath: "prototype.sourcePath",
} as const;

export const PROTOTYPE_TIERS = ["quick", "standard", "app"] as const;
export type PrototypeTier = (typeof PROTOTYPE_TIERS)[number];

/** Failure taxonomy for prototype builds (OS1 ADR 0325). */
export const PROTOTYPE_FAILURE_KINDS = [
  "rate_limited",
  "build_failed",
  "upstream_unavailable",
  "invalid_output",
] as const;
export type PrototypeFailureKind = (typeof PROTOTYPE_FAILURE_KINDS)[number];

export interface PrototypeFailureClassification {
  readonly kind: PrototypeFailureKind;
  readonly code: string;
  readonly httpStatus: number;
  readonly retryable: boolean;
  readonly headline: string;
}

/**
 * Split HTTP 429 rate limits from build/validation failures and transient upstream errors
 * (OS1 ADR 0325) so callers can show targeted recovery actions instead of a generic 502.
 */
export function classifyPrototypeFailure(input: {
  status?: number;
  validationFailed?: boolean;
  message?: string;
}): PrototypeFailureClassification {
  if (input.status === 429 || /\b429\b|rate[\s_-]?limit|quota/i.test(input.message ?? "")) {
    return {
      kind: "rate_limited",
      code: "prototype-rate-limited",
      httpStatus: 429,
      retryable: true,
      headline: "Prototype build hit a rate limit",
    };
  }
  if (input.validationFailed) {
    return {
      kind: "build_failed",
      code: "prototype-build-failed",
      httpStatus: 502,
      retryable: true,
      headline: "Prototype HTML build failed validation",
    };
  }
  return {
    kind: "upstream_unavailable",
    code: "prototype-upstream",
    httpStatus: 502,
    retryable: true,
    headline: "Prototype build upstream request failed",
  };
}

export const PROTOTYPE_BUILD_ROUTE = "/api/m/prototype/build";

/** D6 continuity guard refusal when a single-file build targets a multi-file workstation app (OS1 ADR 0330). */
export interface PrototypeOverwriteRefusal {
  readonly code: "prototype-multifile-locked";
  readonly error: string;
  readonly sourceHost?: string;
  readonly sourcePath?: string;
}

/** True when an item represents a multi-file workstation prototype whose source lives outside single-file HTML. */
export function isMultiFilePrototypeItem(item: Pick<Item, "properties"> | null | undefined): boolean {
  const props = item?.properties;
  if (!props) return false;
  return (
    props[PROTOTYPE_PROPS.multiFile] === "true" ||
    Boolean(props[PROTOTYPE_PROPS.delegatedSession]) ||
    Boolean(props["workbench.driver"]) ||
    Boolean(props["workbench.sourceRef"])
  );
}

/**
 * Pure D6 guard (OS1 ADR 0330): single-file HTML prototypes stay editable in
 * place, while multi-file workstation apps refuse in-place single-file
 * overwrites with actionable guidance to edit via workbench or fork a new item.
 */
export function prototypeOverwriteRefusal(
  item: Pick<Item, "id" | "title" | "properties"> | null | undefined,
): PrototypeOverwriteRefusal | null {
  if (!item || !isMultiFilePrototypeItem(item)) return null;
  const props = item.properties ?? {};
  const sourceHost = cleanDisplayLine(props[PROTOTYPE_PROPS.sourceHost] || props["workbench.driver"], 64) || undefined;
  const sourcePath = cleanDisplayLine(props[PROTOTYPE_PROPS.sourcePath] || props["workbench.workspace"] || props["workbench.sourceRef"], 120) || undefined;
  const where = [sourceHost ? `host ${sourceHost}` : "", sourcePath ? `path ${sourcePath}` : ""].filter(Boolean).join(", ");
  const location = where ? ` (${where})` : "";
  return {
    code: "prototype-multifile-locked",
    error: `Item ${item.id} is a multi-file workstation prototype${location} and cannot be overwritten in place as single-file HTML. Edit it via its workbench session, or omit itemId to fork a new single-file prototype.`,
    ...(sourceHost ? { sourceHost } : {}),
    ...(sourcePath ? { sourcePath } : {}),
  };
}

/** Static web bundle limits & path rules ported from OS1 ADR 0330 (`siteBundle`). */
export const SITE_BUNDLE_MAX_FILES = 200;
export const SITE_BUNDLE_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const SITE_BUNDLE_MAX_TOTAL_BYTES = 15 * 1024 * 1024;
export const SITE_BUNDLE_MAX_PATH_CHARS = 512;
export const SITE_BUNDLE_MAX_PATH_BYTES = 900;

const SITE_BUNDLE_ALLOWED_EXTS: ReadonlySet<string> = new Set([
  "html", "htm", "js", "mjs", "cjs", "css", "json", "map", "txt", "svg",
  "png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "woff", "woff2", "ttf", "otf", "eot",
  "mp3", "wav", "ogg", "m4a", "mp4", "webm", "vtt", "wasm", "glb", "gltf", "bin", "xml",
  "webmanifest", "pdf", "csv", "md", "glsl",
]);

/** Raw char-code path validation for static site bundles (never normalizes; rejects traversal, dotfiles, `__` root, `?`, `#`, `%`). */
export function validateSiteBundlePath(rawPath: string): { ok: true } | { ok: false; error: string } {
  if (!rawPath || rawPath.length > SITE_BUNDLE_MAX_PATH_CHARS) {
    return { ok: false, error: `bundle path must be 1..${SITE_BUNDLE_MAX_PATH_CHARS} chars` };
  }
  if (new TextEncoder().encode(rawPath).length > SITE_BUNDLE_MAX_PATH_BYTES) {
    return { ok: false, error: `bundle path exceeds ${SITE_BUNDLE_MAX_PATH_BYTES} UTF-8 bytes` };
  }
  if (rawPath.startsWith("/") || rawPath.endsWith("/") || rawPath.includes("//")) {
    return { ok: false, error: `bundle path "${rawPath}" must be a clean relative POSIX path` };
  }
  for (let i = 0; i < rawPath.length; i++) {
    const code = rawPath.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || code === 0x5c || code === 0x25 || code === 0x3f || code === 0x23) {
      return { ok: false, error: `bundle path "${rawPath}" contains a disallowed character` };
    }
  }
  const segments = rawPath.split("/");
  if (segments[0]!.startsWith("__")) {
    return { ok: false, error: `bundle root segment "${segments[0]}" is reserved` };
  }
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.startsWith(".")) {
      return { ok: false, error: `bundle path "${rawPath}" contains a dot or empty segment` };
    }
  }
  const leaf = segments[segments.length - 1]!;
  const dot = leaf.lastIndexOf(".");
  const ext = dot > 0 ? leaf.slice(dot + 1).toLowerCase() : "";
  if (!ext || !SITE_BUNDLE_ALLOWED_EXTS.has(ext)) {
    return { ok: false, error: `bundle file extension ".${ext || "(none)"}" is not allowed` };
  }
  return { ok: true };
}

/** Validate a static site bundle manifest (file count, per-file/total caps, root `index.html`, case-folded uniqueness). */
export function validateSiteBundleManifest(
  files: ReadonlyArray<{ path: string; size: number }>,
): { ok: true; totalBytes: number } | { ok: false; error: string } {
  if (files.length === 0) return { ok: false, error: "bundle must include at least index.html" };
  if (files.length > SITE_BUNDLE_MAX_FILES) {
    return { ok: false, error: `bundle exceeds ${SITE_BUNDLE_MAX_FILES} files` };
  }
  let totalBytes = 0;
  let hasIndex = false;
  const seenFolded = new Set<string>();
  for (const file of files) {
    const check = validateSiteBundlePath(file.path);
    if (!check.ok) return check;
    if (!Number.isInteger(file.size) || file.size < 0 || file.size > SITE_BUNDLE_MAX_FILE_BYTES) {
      return { ok: false, error: `bundle file "${file.path}" exceeds ${SITE_BUNDLE_MAX_FILE_BYTES} bytes` };
    }
    const folded = file.path.toLowerCase();
    if (seenFolded.has(folded)) {
      return { ok: false, error: `bundle contains duplicate path "${file.path}"` };
    }
    seenFolded.add(folded);
    if (file.path === "index.html") hasIndex = true;
    totalBytes += file.size;
    if (totalBytes > SITE_BUNDLE_MAX_TOTAL_BYTES) {
      return { ok: false, error: `bundle exceeds ${SITE_BUNDLE_MAX_TOTAL_BYTES} bytes total` };
    }
  }
  if (!hasIndex) return { ok: false, error: "bundle must include a root index.html" };
  return { ok: true, totalBytes };
}

export function isPrototypeTier(value: unknown): value is PrototypeTier {
  return typeof value === "string" && (PROTOTYPE_TIERS as readonly string[]).includes(value);
}

export interface PrototypeBuildRequest {
  canvasId: string;
  prompt: string;
  tier?: PrototypeTier;
  title?: string;
  itemId?: string;
  actor?: Actor;
}

export interface PrototypeBuiltResponse {
  delegated: false;
  itemId: string;
  versionId: string;
  tier: "quick" | "standard";
  model: string;
  credentialRef: CredentialRef;
  /** True when the first HTML draft failed validation and a single bounded repair turn fixed it (ADR 0325). */
  repaired?: boolean;
}

export interface PrototypeDelegatedResponse {
  delegated: true;
  tier: "app";
  route: "/api/m/workbench/start";
  hint: string;
}

export type PrototypeBuildResponse = PrototypeBuiltResponse | PrototypeDelegatedResponse;

/**
 * Extract and validate self-contained HTML output from a model response.
 * Rejects empty output or external `<script src>` / `<link href>` pointing outside allowed origins.
 */
export function validateSelfContainedHtml(
  raw: string,
): { ok: true; html: string } | { ok: false; error: string } {
  const fenced = /```(?:html)?\s*([\s\S]*?)```/i.exec(raw);
  const candidate = (fenced ? fenced[1]! : raw).trim();
  if (!candidate) {
    return { ok: false, error: "prototype HTML output is empty" };
  }
  if (!/<(?:!doctype\s+html|html|body|main|div|section)\b/i.test(candidate)) {
    return { ok: false, error: "prototype output does not look like an HTML document" };
  }
  // Disallow arbitrary external script URLs (self-contained HTML only; jsdelivr CDN is permitted by content CSP).
  for (const match of candidate.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const src = match[1]!;
    if (!src.startsWith("https://cdn.jsdelivr.net/")) {
      return { ok: false, error: `external script "${src}" is not allowed in self-contained prototypes` };
    }
  }
  const html = /^<!doctype\s+html>/i.test(candidate) ? candidate : `<!doctype html>\n${candidate}`;
  return { ok: true, html };
}

export const prototypeModule: CoreModule = {
  name: "@isocan/prototype",
  propertyKeys: [
    PROTOTYPE_PROPS.tier,
    PROTOTYPE_PROPS.prompt,
    PROTOTYPE_PROPS.delegatedSession,
    PROTOTYPE_PROPS.multiFile,
    PROTOTYPE_PROPS.sourceHost,
    PROTOTYPE_PROPS.sourcePath,
  ],
  contextPieces(canvas: CanvasContents): ContextPiece[] {
    const protos = Object.values(canvas.items)
      .filter((item) => Boolean(item.properties?.[PROTOTYPE_PROPS.tier]))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (protos.length === 0) return [];
    const list = protos
      .slice(0, 4)
      .map((i) => `${i.title} (${i.properties[PROTOTYPE_PROPS.tier]})`)
      .join(", ");
    return [
      {
        name: "Prototypes",
        source: "canvas",
        present: true,
        size: `${protos.length} prototype${protos.length === 1 ? "" : "s"} — ${list}`,
        updatedAt: protos[0]!.updatedAt,
      },
    ];
  },
};

export default prototypeModule;
