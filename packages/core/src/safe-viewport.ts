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
 * **Safe-area viewport framing and per-canvas local viewport persistence**
 * (OS1 ADR 0321).
 *
 * Pure geometry and LRU state helpers shared between web and CLI:
 * - Subtract docked and floating overlays (`PromptPill`, `AgentDock`, rails)
 *   to compute the unobstructed safe canvas rect.
 * - Drop floating overlays first if the remaining box falls below 240x180;
 *   fall back to zero insets if docked chrome alone leaves too little room.
 * - Restore a client-local saved viewport on cold load only when the canvas is
 *   empty or the saved view intersects live content; otherwise fit-all into
 *   the safe rect.
 */

const MIN_SAFE_WIDTH = 240;
const MIN_SAFE_HEIGHT = 180;
/** How many canvases' saved viewports `updateViewportHistory` keeps before evicting the oldest. */
export const MAX_SAVED_VIEWPORTS = 100;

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
export const ZERO_SAFE_INSETS: SafeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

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

function sumEdgeInsets(overlays: readonly OverlayInset[]): SafeInsets {
  let top = 0;
  let right = 0;
  let bottom = 0;
  let left = 0;
  for (const ov of overlays) {
    const total = Math.max(0, ov.size) + Math.max(0, ov.padding ?? 0);
    if (total <= 0) continue;
    if (ov.edge === "top") top = Math.max(top, total);
    else if (ov.edge === "right") right = Math.max(right, total);
    else if (ov.edge === "bottom") bottom = Math.max(bottom, total);
    else if (ov.edge === "left") left = Math.max(left, total);
  }
  return { top, right, bottom, left };
}

function fitsMinSafe(view: ScreenSize, insets: SafeInsets): boolean {
  return (
    view.width - insets.left - insets.right >= MIN_SAFE_WIDTH &&
    view.height - insets.top - insets.bottom >= MIN_SAFE_HEIGHT
  );
}

/**
 * Compute unobstructed safe insets from open overlays (OS1 ADR 0321).
 *
 * Drops `floating` overlays first when the remaining box shrinks below
 * `240x180`; falls back to `ZERO_SAFE_INSETS` if docked panels alone leave
 * less than the minimum safe box.
 */
export function computeSafeInsets(view: ScreenSize, overlays: readonly OverlayInset[]): SafeInsets {
  if (view.width <= 0 || view.height <= 0 || overlays.length === 0) return ZERO_SAFE_INSETS;
  const all = sumEdgeInsets(overlays);
  if (fitsMinSafe(view, all)) return all;
  const dockedOnly = sumEdgeInsets(overlays.filter((ov) => !ov.floating));
  if (fitsMinSafe(view, dockedOnly)) return dockedOnly;
  return ZERO_SAFE_INSETS;
}

/** Convert a viewport size + safe insets into the unobstructed screen rectangle. */
export function safeScreenRect(view: ScreenSize, insets: SafeInsets = ZERO_SAFE_INSETS): ScreenRect {
  return {
    x: insets.left,
    y: insets.top,
    width: Math.max(1, view.width - insets.left - insets.right),
    height: Math.max(1, view.height - insets.top - insets.bottom),
  };
}

/** Clamp a saved viewport's scale to `[minScale, maxScale]`, guarding non-finite values. */
function clampSavedViewport(
  saved: SavedViewport,
  minScale = 0.05,
  maxScale = 8,
): SavedViewport | null {
  if (!Number.isFinite(saved.tx) || !Number.isFinite(saved.ty) || !Number.isFinite(saved.scale) || saved.scale <= 0) {
    return null;
  }
  return {
    tx: saved.tx,
    ty: saved.ty,
    scale: Math.min(maxScale, Math.max(minScale, saved.scale)),
    updatedAt: Number.isFinite(saved.updatedAt) ? saved.updatedAt : 0,
  };
}

/** True when at least one world box intersects the visible world rectangle of `vp`. */
export function viewportIntersectsAnyBox(
  vp: { tx: number; ty: number; scale: number },
  view: ScreenSize,
  boxes: readonly WorldBox[],
): boolean {
  if (boxes.length === 0 || view.width <= 0 || view.height <= 0 || vp.scale <= 0) return false;
  const minX = -vp.tx / vp.scale;
  const minY = -vp.ty / vp.scale;
  const maxX = (view.width - vp.tx) / vp.scale;
  const maxY = (view.height - vp.ty) / vp.scale;
  for (const b of boxes) {
    if (b.x + b.width > minX && b.x < maxX && b.y + b.height > minY && b.y < maxY) {
      return true;
    }
  }
  return false;
}

/** Fit a list of world boxes into a safe screen rect with padding and a max zoom cap. */
function fitBoxesInSafeRect(
  boxes: readonly WorldBox[],
  rect: ScreenRect,
  opts: { padding?: number; minScale?: number; maxScale?: number; maxFitScale?: number } = {},
): { tx: number; ty: number; scale: number } {
  const padding = opts.padding ?? 64;
  const minScale = opts.minScale ?? 0.05;
  const maxScale = opts.maxScale ?? 8;
  const maxFitScale = opts.maxFitScale ?? 1.5;
  if (boxes.length === 0) {
    return { tx: rect.x + rect.width / 2, ty: rect.y + rect.height / 2, scale: 1 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const w = Math.max(maxX - minX, 1);
  const h = Math.max(maxY - minY, 1);
  const availW = Math.max(1, rect.width - padding * 2);
  const availH = Math.max(1, rect.height - padding * 2);
  const scale = Math.min(maxScale, Math.max(minScale, Math.min(availW / w, availH / h, maxFitScale)));
  return {
    scale,
    tx: rect.x + (rect.width - w * scale) / 2 - minX * scale,
    ty: rect.y + (rect.height - h * scale) / 2 - minY * scale,
  };
}

/** Minimum fit-to-view zoom on cold load before filtering spatial outliers (Stitch `viewportFitUtils.ts`). */
export const INITIAL_LOAD_MIN_FIT_ZOOM = 0.15;
const MIN_OUTLIER_SPREAD_PX = 2000;

function quantile(sorted: readonly number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo);
}

/**
 * Filter extreme spatial outliers from a set of world boxes using Tukey IQR on
 * box centers with a `2000px` spread floor (Stitch `viewportFitUtils.ts`).
 */
export function filterOutlierBoxes(
  boxes: readonly WorldBox[],
  spreadFloor = MIN_OUTLIER_SPREAD_PX,
): readonly WorldBox[] {
  if (boxes.length < 4) return boxes;
  const xs = boxes.map((b) => b.x + b.width / 2).sort((a, b) => a - b);
  const ys = boxes.map((b) => b.y + b.height / 2).sort((a, b) => a - b);
  const q1x = quantile(xs, 0.25);
  const q3x = quantile(xs, 0.75);
  const q1y = quantile(ys, 0.25);
  const q3y = quantile(ys, 0.75);
  const fenceX = Math.max((q3x - q1x) * 1.5, spreadFloor);
  const fenceY = Math.max((q3y - q1y) * 1.5, spreadFloor);
  const kept = boxes.filter((b) => {
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    return cx >= q1x - fenceX && cx <= q3x + fenceX && cy >= q1y - fenceY && cy <= q3y + fenceY;
  });
  return kept.length >= 2 && kept.length < boxes.length ? kept : boxes;
}

/**
 * Cold-load viewport choice (OS1 ADR 0321 + Stitch `viewportFitUtils.ts`):
 * - Restore the clamped saved viewport when the canvas is empty or the saved
 *   camera intersects at least one visible non-ink item.
 * - Otherwise fit all visible items into the unobstructed safe rect; if fitting
 *   everything would zoom below `minReadableScale` (0.15), filter extreme
 *   Tukey IQR spatial outliers so stray distant items don't crush initial zoom.
 */
export function chooseInitialViewport(opts: {
  saved?: SavedViewport | null;
  view: ScreenSize;
  insets?: SafeInsets;
  boxes: readonly WorldBox[];
  minScale?: number;
  maxScale?: number;
  minReadableScale?: number;
}): { viewport: { tx: number; ty: number; scale: number }; source: "saved" | "fit" | "default" } {
  const minScale = opts.minScale ?? 0.05;
  const maxScale = opts.maxScale ?? 8;
  const minReadableScale = opts.minReadableScale ?? INITIAL_LOAD_MIN_FIT_ZOOM;
  const clamped = opts.saved ? clampSavedViewport(opts.saved, minScale, maxScale) : null;
  if (clamped && (opts.boxes.length === 0 || viewportIntersectsAnyBox(clamped, opts.view, opts.boxes))) {
    return { viewport: { tx: clamped.tx, ty: clamped.ty, scale: clamped.scale }, source: "saved" };
  }
  const rect = safeScreenRect(opts.view, opts.insets ?? ZERO_SAFE_INSETS);
  if (opts.boxes.length === 0) {
    return { viewport: { tx: rect.x + rect.width / 2, ty: rect.y + rect.height / 2, scale: 1 }, source: "default" };
  }
  const allFit = fitBoxesInSafeRect(opts.boxes, rect, { minScale, maxScale });
  if (allFit.scale < minReadableScale) {
    const inliers = filterOutlierBoxes(opts.boxes);
    if (inliers !== opts.boxes) {
      return { viewport: fitBoxesInSafeRect(inliers, rect, { minScale, maxScale }), source: "fit" };
    }
  }
  return { viewport: allFit, source: "fit" };
}

/**
 * Pure LRU update for per-account saved viewports, capped at `cap` (default 100).
 * Keeps the most recently updated entries and evicts oldest `updatedAt` entries.
 */
export function updateViewportHistory(
  history: ViewportHistoryMap,
  canvasId: string,
  entry: SavedViewport,
  cap = MAX_SAVED_VIEWPORTS,
): Record<string, SavedViewport> {
  const next: Record<string, SavedViewport> = { ...history, [canvasId]: entry };
  const keys = Object.keys(next);
  if (keys.length <= cap) return next;
  const sorted = keys.sort((a, b) => (next[b]!.updatedAt - next[a]!.updatedAt) || a.localeCompare(b));
  const trimmed: Record<string, SavedViewport> = {};
  for (const key of sorted.slice(0, Math.max(1, cap))) {
    trimmed[key] = next[key]!;
  }
  return trimmed;
}

// ---------- Follow the work (OS1 ADR 0321 Amendment, JG1-D)

/** Time-based resume delay after user pan, keystroke, or selection (ms). */
export const FOLLOW_WORK_RESUME_MS = 8_000;

/** Quiet gap after which a coalesced agent placement burst resets (ms). */
export const FOLLOW_WORK_IDLE_RESET_MS = 4_000;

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
export function shouldFollowCanvasActor(
  actor: CanvasMutationActor | null | undefined,
  currentAccountId: string | null | undefined,
  opts: { isLiveDelta?: boolean; isNewInsertion?: boolean; isExcludedKind?: boolean } = {},
): boolean {
  if (!actor || !currentAccountId) return false;
  if (actor.kind !== "agent" && actor.kind !== "goal") return false;
  if (actor.accountId !== currentAccountId) return false;
  if (opts.isLiveDelta === false) return false;
  if (opts.isNewInsertion === false) return false;
  if (opts.isExcludedKind === true) return false;
  return true;
}

/** Pure coalescing & pause state for Follow the work (OS1 ADR 0321 JG1-D). */
export interface FollowWorkState {
  readonly burstBoxes: readonly WorldBox[];
  readonly lastPlacementAt: number | null;
  readonly pausedUntil: number | null;
}

/** Initial idle state for Follow the work. */
export function createFollowWorkState(): FollowWorkState {
  return { burstBoxes: [], lastPlacementAt: null, pausedUntil: null };
}

/** Pause following for `resumeMs` (default 8s) after user pan, keystroke, or selection. */
export function pauseFollowWork(
  state: FollowWorkState,
  nowMs: number,
  resumeMs = FOLLOW_WORK_RESUME_MS,
): FollowWorkState {
  const until = nowMs + Math.max(0, resumeMs);
  return {
    ...state,
    pausedUntil: state.pausedUntil !== null ? Math.max(state.pausedUntil, until) : until,
  };
}

/**
 * Record newly placed agent boxes into the current burst. If the previous burst
 * has been quiet longer than `idleResetMs`, starts a fresh burst.
 */
export function recordAgentPlacement(
  state: FollowWorkState,
  boxes: readonly WorldBox[],
  nowMs: number,
  idleResetMs = FOLLOW_WORK_IDLE_RESET_MS,
): FollowWorkState {
  const valid = boxes.filter((b) => b.width > 0 && b.height > 0);
  if (valid.length === 0) return state;
  const reset = state.lastPlacementAt === null || nowMs - state.lastPlacementAt > idleResetMs;
  return {
    ...state,
    burstBoxes: reset ? [...valid] : [...state.burstBoxes, ...valid],
    lastPlacementAt: nowMs,
  };
}

/** Compute the union bounding box of a non-empty list of world boxes. */
export function unionWorldBoxes(boxes: readonly WorldBox[]): WorldBox | null {
  if (boxes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    if (b.width <= 0 || b.height <= 0) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Consume the pending Follow-the-work target once unpaused.
 * Returns `{ target: null, state }` while paused or when no new burst is queued.
 */
export function consumeFollowWorkTarget(
  state: FollowWorkState,
  nowMs: number,
): { target: WorldBox | null; state: FollowWorkState } {
  if (state.burstBoxes.length === 0) return { target: null, state };
  if (state.pausedUntil !== null && nowMs < state.pausedUntil) {
    return { target: null, state };
  }
  const target = unionWorldBoxes(state.burstBoxes);
  return {
    target,
    state: { burstBoxes: [], lastPlacementAt: state.lastPlacementAt, pausedUntil: null },
  };
}
