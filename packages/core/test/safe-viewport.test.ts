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

import { describe, expect, it } from "vitest";
import {
  MAX_SAVED_VIEWPORTS,
  ZERO_SAFE_INSETS,
  chooseInitialViewport,
  computeSafeInsets,
  safeScreenRect,
  updateViewportHistory,
  viewportIntersectsAnyBox,
} from "../src/safe-viewport.ts";

describe("safe-viewport (OS1 ADR 0321)", () => {
  it("subtracts docked and floating overlays, dropping floating first when space is tight", () => {
    const view = { width: 1200, height: 800 };
    const insets = computeSafeInsets(view, [
      { edge: "top", size: 56, padding: 8 },
      { edge: "bottom", size: 64, padding: 12 },
      { edge: "right", size: 320, padding: 16, floating: true },
    ]);
    expect(insets).toEqual({ top: 64, right: 336, bottom: 76, left: 0 });
    expect(safeScreenRect(view, insets)).toEqual({ x: 0, y: 64, width: 864, height: 660 });

    // Narrow viewport where floating dock would squeeze width below 240: drop floating first.
    const narrow = { width: 500, height: 600 };
    const droppedFloating = computeSafeInsets(narrow, [
      { edge: "left", size: 60 },
      { edge: "right", size: 300, floating: true },
    ]);
    expect(droppedFloating).toEqual({ top: 0, right: 0, bottom: 0, left: 60 });

    // Extreme tiny viewport where docked panels alone violate 240x180: fall back to zero.
    const tiny = { width: 300, height: 200 };
    expect(computeSafeInsets(tiny, [{ edge: "left", size: 120 }])).toEqual(ZERO_SAFE_INSETS);
  });

  it("restores saved viewport when intersecting content, and fits into safe rect when off-screen", () => {
    const view = { width: 1000, height: 700 };
    const boxes = [{ x: 100, y: 100, width: 320, height: 240 }];

    const onScreen = chooseInitialViewport({
      saved: { tx: 0, ty: 0, scale: 1, updatedAt: 100 },
      view,
      boxes,
    });
    expect(onScreen.source).toBe("saved");
    expect(onScreen.viewport).toEqual({ tx: 0, ty: 0, scale: 1 });

    // Saved viewport is panned far away from all items -> fall back to fit inside safe rect.
    const offScreen = chooseInitialViewport({
      saved: { tx: -5000, ty: -5000, scale: 1, updatedAt: 100 },
      view,
      insets: { top: 60, right: 0, bottom: 80, left: 0 },
      boxes,
    });
    expect(offScreen.source).toBe("fit");
    expect(viewportIntersectsAnyBox(offScreen.viewport, view, boxes)).toBe(true);
  });

  it("evicts oldest viewports once LRU history exceeds MAX_SAVED_VIEWPORTS", () => {
    let history: Record<string, { tx: number; ty: number; scale: number; updatedAt: number }> = {};
    for (let i = 0; i < MAX_SAVED_VIEWPORTS + 5; i++) {
      history = updateViewportHistory(history, `prj_${i}`, { tx: i, ty: 0, scale: 1, updatedAt: i });
    }
    expect(Object.keys(history)).toHaveLength(MAX_SAVED_VIEWPORTS);
    expect(history["prj_0"]).toBeUndefined();
    expect(history["prj_4"]).toBeUndefined();
    expect(history[`prj_${MAX_SAVED_VIEWPORTS + 4}`]).toBeDefined();
  });
});
