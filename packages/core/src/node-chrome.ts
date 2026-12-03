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
 * **Node chrome zoom degradation** (Open Stitch phase 1B, ADR 0146).
 *
 * "A zoomed-out board is a map, and a map of info icons is noise." Every card
 * has a screen-constant label row holding three pieces: the kind icon (the map
 * marker and drag handle), the title, and auxiliary info icons. As zoom falls:
 *
 * 1. Info icons shed below 33% zoom.
 * 2. The title sheds when the card has less than 56 screen pixels of width.
 * 3. The kind icon NEVER sheds.
 *
 * Pure arithmetic so both the canvas renderer and tests share one answer.
 */

/** Zoom floor below which secondary info icons (badges, timestamps, counts) shed. */
export const CHROME_INFO_MIN_ZOOM = 0.33;

/** Screen-pixel width floor below which the item title sheds. */
export const CHROME_TITLE_MIN_WIDTH_PX = 56;

/** Optional interaction state and user preferences affecting chrome visibility. */
interface NodeChromeOptions {
  /** Pointer is currently over the card. */
  hovered?: boolean;
  /** Card is currently selected. */
  selected?: boolean;
  /** When true, title and info icons stay hidden until hovered or selected. */
  hoverReveal?: boolean;
  /** Optional user-configured zoom threshold below which non-hovered labels hide. */
  hideBelowZoom?: number;
}

/** Which parts of a card's label row should render at the current zoom and screen width. */
interface NodeChromeVisibility {
  /** The map marker — always true; never sheds at any zoom. */
  kindIcon: true;
  /** Whether the title text has room and is permitted to render. */
  title: boolean;
  /** Whether secondary info icons (version badge, status pills, comment counts) render. */
  infoIcons: boolean;
  /** True whenever any chrome piece renders (always true because `kindIcon` never sheds). */
  labelRow: true;
}

/**
 * Compute which parts of a node's label row should show at `zoom` and
 * `screenWidthPx`. Pure arithmetic with no DOM or framework coupling.
 */
export function nodeChromeVisibility(
  zoom: number,
  screenWidthPx: number,
  opts: NodeChromeOptions = {},
): NodeChromeVisibility {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 0;
  const safeWidth = Number.isFinite(screenWidthPx) && screenWidthPx > 0 ? screenWidthPx : 0;
  const active = Boolean(opts.hovered || opts.selected);

  if (opts.hoverReveal && !active) {
    return { kindIcon: true, title: false, infoIcons: false, labelRow: true };
  }

  if (opts.hideBelowZoom !== undefined && safeZoom < opts.hideBelowZoom && !active) {
    return { kindIcon: true, title: false, infoIcons: false, labelRow: true };
  }

  const infoIcons = safeZoom >= CHROME_INFO_MIN_ZOOM;
  const title = safeWidth >= CHROME_TITLE_MIN_WIDTH_PX;

  return {
    kindIcon: true,
    title,
    infoIcons,
    labelRow: true,
  };
}

// ---------- Selection handles & responsive zoom band (OS1 ADR 0339)

/** Unified Figma-blue selection border token across light & dark themes (OS1 ADR 0339). */
export const SELECTION_ACCENT_COLOR = "#0c8ce9";

/** Minimum rendered width or height in screen px below which zoomed-out resize handles hide. */
export const MIN_HANDLE_SCREEN_PX = 24;

/**
 * Whether corner resize handles should render for a selected node (OS1 ADR 0339).
 *
 * Always `true` at `zoom >= 1` so short single-line text items keep corner handles
 * at 100%+ zoom; hides only when zoomed out (`zoom < 1`) and rendered width or
 * height falls below `MIN_HANDLE_SCREEN_PX` (24 px).
 */
export function shouldShowResizeHandles(width: number, height: number, zoom: number): boolean {
  if (!Number.isFinite(zoom) || zoom <= 0) return false;
  if (zoom >= 1) return true;
  const screenW = width * zoom;
  const screenH = height * zoom;
  return screenW >= MIN_HANDLE_SCREEN_PX && screenH >= MIN_HANDLE_SCREEN_PX;
}

/** Lower bound of the neutral zoom band where cards remain naturally `height: auto`. */
export const RESPONSIVE_ZOOM_NEUTRAL_MIN = 0.8;
/** Upper bound of the neutral zoom band where cards remain naturally `height: auto`. */
export const RESPONSIVE_ZOOM_NEUTRAL_MAX = 1.2;

/** Quantized responsive zoom band so pan/zoom gestures avoid per-frame React re-renders. */
export type ResponsiveZoomBand = 0.5 | 1 | 1.5;

/** Quantize continuous zoom into `0.5` (<0.8), `1` (0.8..1.2), or `1.5` (>1.2) (OS1 ADR 0339). */
export function quantizeResponsiveZoomBand(zoom: number): ResponsiveZoomBand {
  if (!Number.isFinite(zoom) || zoom <= 0) return 1;
  if (zoom < RESPONSIVE_ZOOM_NEUTRAL_MIN) return 0.5;
  if (zoom > RESPONSIVE_ZOOM_NEUTRAL_MAX) return 1.5;
  return 1;
}

/** True outside `0.8..1.2` zoom when cards lock `naturalHeight` with `overflow: hidden` (OS1 ADR 0339). */
export function shouldLockNaturalHeight(zoom: number): boolean {
  return quantizeResponsiveZoomBand(zoom) !== 1;
}

/** Clamped responsive inner viewport width (`360..1440` px) for zoomed dashboard/site frames (OS1 ADR 0339). */
export function computeResponsiveInterfaceViewport(
  cardWidth: number,
  zoom: number,
  opts: { minWidth?: number; maxWidth?: number } = {},
): { innerWidth: number; cssScale: number } {
  const minW = opts.minWidth ?? 360;
  const maxW = opts.maxWidth ?? 1440;
  const safeCardW = Number.isFinite(cardWidth) && cardWidth > 0 ? cardWidth : minW;
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const target = Math.round(safeCardW * safeZoom);
  const innerWidth = Math.min(maxW, Math.max(minW, target));
  return { innerWidth, cssScale: safeCardW / innerWidth };
}
