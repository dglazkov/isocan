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
/**
 * **Scrubbed structured 502 & background-failure diagnostics** (OS1 ADR 0331,
 * `ebbc899a`).
 *
 * Logs only a scrubbed route template, a short hashed actor/badge tag, and a
 * bounded machine classification code — never raw upstream error prose, user
 * prompts, filesystem paths, or secrets.
 */
interface Scrubbed502Event {
    readonly event: "upstream.502";
    readonly route: string;
    readonly callerTag: string;
    readonly source: string;
    readonly classification: string;
}
/** Scrub dynamic IDs, hex hashes, and ports from a route path for safe logging. */
export declare function scrubRouteTemplate(rawPath: string): string;
/** Format a scrubbed 502 diagnostic record with zero raw upstream prose or secrets. */
export declare function buildScrubbed502Event(input: {
    route: string;
    caller?: string | null;
    source: string;
    classification: string;
}): Scrubbed502Event;
/** Emit one scrubbed JSON warning for an upstream 502 response. */
export declare function logScrubbed502(input: {
    route: string;
    caller?: string | null;
    source: string;
    classification: string;
}, warn?: (line: string) => void): Scrubbed502Event;
export {};
