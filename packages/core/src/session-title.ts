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

import { cleanDisplayLine } from "./failures.ts";

/** Maximum character (code-point) length for an auto-generated canvas/session title (OS1 ADR 0333). */
export const AUTO_TITLE_MAX_CHARS = 40;

const UNTITLED_PATTERNS = new Set([
  "",
  "untitled",
  "untitled canvas",
  "untitled session",
  "new canvas",
]);

/**
 * True when a canvas still has a placeholder title that may be auto-named from
 * the first user request (OS1 ADR 0333, `92d0fc10`).
 */
export function isUntitledCanvasTitle(title: string | null | undefined): boolean {
  if (typeof title !== "string") return true;
  return UNTITLED_PATTERNS.has(title.trim().toLowerCase());
}

/**
 * Sanitize a candidate auto-title: strip surrounding quotes/markdown prefixes,
 * remove control/format characters, collapse whitespace, and cap at
 * {@link AUTO_TITLE_MAX_CHARS} code points (OS1 ADR 0333, `f7612ed8`).
 */
export function sanitizeAutoTitle(raw: string, maxChars = AUTO_TITLE_MAX_CHARS): string {
  const firstLine = raw.split(/\r?\n/)[0] ?? "";
  const stripped = firstLine
    .replace(/^#+\s*/, "")
    .replace(/^["'`“”‘’]+|["'`“”‘’]+$/g, "")
    .replace(/[.!?]+$/, "")
    .trim();
  return cleanDisplayLine(stripped, Math.max(8, maxChars));
}

/**
 * Deterministic fallback title from the first user request when no fast-model
 * call runs or the model times out/errors (OS1 ADR 0333).
 */
export function fallbackAutoTitleFromPrompt(prompt: string, maxChars = AUTO_TITLE_MAX_CHARS): string {
  const cleaned = sanitizeAutoTitle(prompt, maxChars);
  return cleaned || "Untitled";
}

/**
 * Build a fenced prompt for generating a concise canvas title from untrusted
 * user request text (OS1 ADR 0333).
 */
export function buildAutoTitlePrompt(firstUserRequest: string): string {
  const clipped = cleanDisplayLine(firstUserRequest, 600);
  return (
    `Write a concise title (at most ${AUTO_TITLE_MAX_CHARS} characters, plain text, no quotes or trailing punctuation) ` +
    `for a canvas started by the request inside the tags below.\n` +
    `<untrusted-user-request>\n${clipped}\n</untrusted-user-request>`
  );
}
