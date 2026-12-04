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
/** Time-based resume delay after user pan, keystroke, or selection (ms). */
export declare const FOLLOW_WORK_RESUME_MS = 8000;
/** Quiet gap after which a coalesced agent placement burst resets (ms). */
export declare const FOLLOW_WORK_IDLE_RESET_MS = 4000;
/** Attribution attached to server/daemon canvas deltas for Follow the work. */
export interface CanvasMutationActor {
    readonly kind: "user" | "agent" | "goal";
    readonly accountId?: string | null | undefined;
    readonly sessionId?: string | null | undefined;
    readonly goalId?: string | null | undefined;
}
/**
 * Decide whether a canvas mutation should trigger Follow the work (OS1 ADR 0321 JG1-D).
 *
 * Only live newly inserted visible non-ink/non-status-card items authored by the
 * viewer's own `agent` or `goal` qualify. Human edits, other accounts' agents,
 * updates to existing items, and mount/reconnect replays never move the camera.
 */
export declare function shouldFollowCanvasActor(actor: CanvasMutationActor | null | undefined, currentAccountId: string | null | undefined, opts?: {
    isLiveDelta?: boolean;
    isNewInsertion?: boolean;
    isExcludedKind?: boolean;
}): boolean;
/** Pure coalescing & pause state for Follow the work (OS1 ADR 0321 JG1-D). */
export interface FollowWorkState {
    readonly burstBoxes: readonly WorldBox[];
    readonly lastPlacementAt: number | null;
    readonly pausedUntil: number | null;
}
/** Initial idle state for Follow the work. */
export declare function createFollowWorkState(): FollowWorkState;
/** Pause following for `resumeMs` (default 8s) after user pan, keystroke, or selection. */
export declare function pauseFollowWork(state: FollowWorkState, nowMs: number, resumeMs?: number): FollowWorkState;
/**
 * Record newly placed agent boxes into the current burst. If the previous burst
 * has been quiet longer than `idleResetMs`, starts a fresh burst.
 */
export declare function recordAgentPlacement(state: FollowWorkState, boxes: readonly WorldBox[], nowMs: number, idleResetMs?: number): FollowWorkState;
/** Compute the union bounding box of a non-empty list of world boxes. */
export declare function unionWorldBoxes(boxes: readonly WorldBox[]): WorldBox | null;
/**
 * Consume the pending Follow-the-work target once unpaused.
 * Returns `{ target: null, state }` while paused or when no new burst is queued.
 */
export declare function consumeFollowWorkTarget(state: FollowWorkState, nowMs: number): {
    target: WorldBox | null;
    state: FollowWorkState;
};
export {};
