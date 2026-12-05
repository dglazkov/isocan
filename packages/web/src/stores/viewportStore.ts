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

import { create } from "zustand";
import type { Viewport } from "../lib/viewport.ts";

/**
 * Dedicated camera store so 60Hz pan/zoom ticks never notify thousands of
 * `ItemView` `useUiStore` listeners. `uiStore.setViewport` / `followViewport`
 * write through here while keeping `useUiStore.getState().viewport` in sync
 * for imperative readers.
 */
interface ViewportState {
  viewport: Viewport;
  setViewport: (viewport: Viewport) => void;
}

/**
 * Scale-only store that updates ONLY when `viewport.scale` changes.
 * Kept separate from `useViewportStore` so 60Hz panning (`tx`/`ty` changes)
 * triggers ZERO `zoomDecisions` / `readabilityBand` selectors across 250 items,
 * while zoom updates synchronously with zero `blank` frames.
 */
interface ScaleState {
  scale: number;
}

export const useSettledScaleStore = create<ScaleState>()(() => ({
  scale: 1,
}));

export const useViewportStore = create<ViewportState>()((set, get) => ({
  viewport: { tx: 0, ty: 0, scale: 1 },
  setViewport: (viewport) => {
    const prev = get().viewport;
    set({ viewport });
    if (viewport.scale !== prev.scale) {
      useSettledScaleStore.setState({ scale: viewport.scale });
    }
  },
}));
