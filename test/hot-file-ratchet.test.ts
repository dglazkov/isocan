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

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * **Hot-file line ratchet** (ported from Stitch `fileSizeRatchet.js` into
 * isocan's test-as-guard idiom, 0 runtime cost, 0 new deps).
 */
const ROOT = resolve(import.meta.dirname, "..");

const HOT_FILE_CEILINGS: Readonly<Record<string, number>> = {
  "packages/web/src/main.tsx": 100,
  "packages/web/src/components/CanvasViewport.tsx": 1640,
  "packages/web/src/pages/CanvasPage.tsx": 1430,
  "packages/web/src/stores/canvasStore.ts": 1680,
  "packages/web/src/stores/uiStore.ts": 1085,
};

describe("hot-file line ratchet", () => {
  for (const [relPath, ceiling] of Object.entries(HOT_FILE_CEILINGS)) {
    it(`${relPath} stays at or below ${ceiling} lines`, () => {
      const lines = readFileSync(resolve(ROOT, relPath), "utf8").split("\n").length;
      expect(
        lines,
        `${relPath} grew to ${lines} lines (ceiling ${ceiling}). Extract a pure helper or lazy chunk instead of growing a hot file.`,
      ).toBeLessThanOrEqual(ceiling);
    });
  }
});
