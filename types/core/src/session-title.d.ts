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
/** Maximum character (code-point) length for an auto-generated canvas/session title (OS1 ADR 0333). */
export declare const AUTO_TITLE_MAX_CHARS = 40;
/**
 * True when a canvas still has a placeholder title that may be auto-named from
 * the first user request (OS1 ADR 0333, `92d0fc10`).
 */
export declare function isUntitledCanvasTitle(title: string | null | undefined): boolean;
/**
 * Sanitize a candidate auto-title: strip surrounding quotes/markdown prefixes,
 * remove control/format characters, collapse whitespace, and cap at
 * {@link AUTO_TITLE_MAX_CHARS} code points (OS1 ADR 0333, `f7612ed8`).
 */
export declare function sanitizeAutoTitle(raw: string, maxChars?: number): string;
/**
 * Deterministic fallback title from the first user request when no fast-model
 * call runs or the model times out/errors (OS1 ADR 0333).
 */
export declare function fallbackAutoTitleFromPrompt(prompt: string, maxChars?: number): string;
/**
 * Build a fenced prompt for generating a concise canvas title from untrusted
 * user request text (OS1 ADR 0333).
 */
export declare function buildAutoTitlePrompt(firstUserRequest: string): string;
