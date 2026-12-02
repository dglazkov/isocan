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

import { createHash } from "node:crypto";

/**
 * **Scrubbed structured 502 & background-failure diagnostics** (OS1 ADR 0331,
 * `ebbc899a`).
 *
 * Logs only a scrubbed route template, a short hashed actor/badge tag, and a
 * bounded machine classification code — never raw upstream error prose, user
 * prompts, filesystem paths, or secrets.
 */

export interface Scrubbed502Event {
  readonly event: "upstream.502";
  readonly route: string;
  readonly callerTag: string;
  readonly source: string;
  readonly classification: string;
}

const SAFE_CLASS_RE = /^[a-z0-9._:-]{1,64}$/i;

/** Scrub dynamic IDs, hex hashes, and ports from a route path for safe logging. */
export function scrubRouteTemplate(rawPath: string): string {
  const pathOnly = rawPath.split("?")[0] ?? rawPath;
  return pathOnly
    .split("/")
    .map((seg) => {
      if (!seg) return "";
      if (/^(?:prj|itm|ver|thr|cmt|job|ag|ses|pt|gc|cc)_/i.test(seg)) return ":id";
      if (/^[0-9a-f]{16,}$/i.test(seg)) return ":hash";
      if (/^\d{2,5}$/.test(seg)) return ":port";
      return seg.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 32);
    })
    .join("/");
}

/** Deterministic 12-hex-char hashed tag for a badge or actor ID (never logs raw identity). */
export function hashCallerTag(caller: string | null | undefined): string {
  if (!caller) return "anon";
  return createHash("sha256").update(caller).digest("hex").slice(0, 12);
}

/** Format a scrubbed 502 diagnostic record with zero raw upstream prose or secrets. */
export function buildScrubbed502Event(input: {
  route: string;
  caller?: string | null;
  source: string;
  classification: string;
}): Scrubbed502Event {
  const cleanSource = input.source.replace(/[^a-z0-9._-]/gi, "_").slice(0, 32) || "unknown";
  const cleanClass = SAFE_CLASS_RE.test(input.classification)
    ? input.classification
    : input.classification.replace(/[^a-z0-9._:-]/gi, "_").slice(0, 64) || "upstream_error";
  return {
    event: "upstream.502",
    route: scrubRouteTemplate(input.route),
    callerTag: hashCallerTag(input.caller),
    source: cleanSource,
    classification: cleanClass,
  };
}

/** Emit one scrubbed JSON warning for an upstream 502 response. */
export function logScrubbed502(
  input: {
    route: string;
    caller?: string | null;
    source: string;
    classification: string;
  },
  warn: (line: string) => void = (line) => console.warn(line),
): Scrubbed502Event {
  const ev = buildScrubbed502Event(input);
  warn(`[isocan] ${JSON.stringify(ev)}`);
  return ev;
}
