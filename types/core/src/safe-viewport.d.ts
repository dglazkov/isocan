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
/** How many canvases' saved viewports `updateViewportHistory` keeps before evicting the oldest. */
export declare const MAX_SAVED_VIEWPORTS = 100;
interface SafeInsets {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
}
/**
 * No overlay subtraction: what `computeSafeInsets` answers when nothing is
 * open, and falls back to when the open chrome would leave less than the
 * minimum safe box.
 */
export declare const ZERO_SAFE_INSETS: SafeInsets;
interface OverlayInset {
    readonly edge: "top" | "right" | "bottom" | "left";
    readonly size: number;
    readonly padding?: number;
    /** Floating overlays (e.g. AgentDock) are dropped before docked panels when space is tight. */
    readonly floating?: boolean;
}
interface ScreenSize {
    readonly width: number;
    readonly height: number;
}
interface ScreenRect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}
interface WorldBox {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}
interface SavedViewport {
    readonly tx: number;
    readonly ty: number;
    readonly scale: number;
    readonly updatedAt: number;
}
type ViewportHistoryMap = Readonly<Record<string, SavedViewport>>;
/**
 * Compute unobstructed safe insets from open overlays (OS1 ADR 0321).
 *
 * Drops `floating` overlays first when the remaining box shrinks below
 * `240x180`; falls back to `ZERO_SAFE_INSETS` if docked panels alone leave
 * less than the minimum safe box.
 */
export declare function computeSafeInsets(view: ScreenSize, overlays: readonly OverlayInset[]): SafeInsets;
/** Convert a viewport size + safe insets into the unobstructed screen rectangle. */
export declare function safeScreenRect(view: ScreenSize, insets?: SafeInsets): ScreenRect;
/** True when at least one world box intersects the visible world rectangle of `vp`. */
export declare function viewportIntersectsAnyBox(vp: {
    tx: number;
    ty: number;
    scale: number;
}, view: ScreenSize, boxes: readonly WorldBox[]): boolean;
/**
 * Cold-load viewport choice (OS1 ADR 0321):
 * - Restore the clamped saved viewport when the canvas is empty or the saved
 *   camera intersects at least one visible non-ink item.
 * - Otherwise fit all visible items into the unobstructed safe rect.
 */
export declare function chooseInitialViewport(opts: {
    saved?: SavedViewport | null;
    view: ScreenSize;
    insets?: SafeInsets;
    boxes: readonly WorldBox[];
    minScale?: number;
    maxScale?: number;
}): {
    viewport: {
        tx: number;
        ty: number;
        scale: number;
    };
    source: "saved" | "fit" | "default";
};
/**
 * Pure LRU update for per-account saved viewports, capped at `cap` (default 100).
 * Keeps the most recently updated entries and evicts oldest `updatedAt` entries.
 */
export declare function updateViewportHistory(history: ViewportHistoryMap, canvasId: string, entry: SavedViewport, cap?: number): Record<string, SavedViewport>;
export {};
