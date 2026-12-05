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
 * **Home filtering, session activity ranking, inbox caps, and switcher
 * disclosure helpers (`@isocan/core/home-activity`).**
 *
 * Pure, dependency-free projection rules ported from OS1 ADR 0338 (Home
 * filtering & session activity) and ADR 0333 amendment (dynamic ordering,
 * collapsible sections, preview caps) with zero new ops and zero Postgres.
 */

import type { Canvas } from "./model.ts";
import { isShelved } from "./shelf.ts";

/** Initial visible rows in the Home waiting Inbox before expanding (OS1 `cbce6d3d`). */
export const HOME_INBOX_INITIAL_CAP = 3;

/** Maximum rows shown without scrolling once the Home Inbox is expanded (OS1 `cbce6d3d`). */
export const HOME_INBOX_EXPANDED_CAP = 10;

/** Maximum cards in the cross-space Recent row at the top of Home (OS1 ADR 0338). */
export const HOME_RECENT_CAP = 6;

/** Initial cards per open space section in grid view before `Show N more` (OS1 ADR 0338). */
export const HOME_SPACE_GRID_CAP = 6;

/** Initial rows per open space section in list view before `Show N more` (OS1 ADR 0338). */
export const HOME_SPACE_LIST_CAP = 15;

/** Initial items shown per open group in switcher dropdowns (OS1 ADR 0333 amendment). */
export const SWITCHER_PREVIEW_CAP = 3;

/** Maximum persisted collapsed-group ids to bound local storage size. */
export const MAX_COLLAPSED_GROUP_IDS = 200;

/** Supported Home quick-filter chips (OS1 ADR 0338). */
export const HOME_FILTERS = ["all", "working", "needs-you", "shared", "archived"] as const;

/** Union of supported Home quick-filter chip identifiers. */
export type HomeFilter = (typeof HOME_FILTERS)[number];

/** Display label for each Home quick-filter chip. */
export const HOME_FILTER_LABEL: Record<HomeFilter, string> = {
  all: "All",
  working: "Working now",
  "needs-you": "Needs you",
  shared: "Shared with me",
  archived: "Archived",
};

/** Parse a `?filter=` URL parameter into a valid `HomeFilter` (defaults to `"all"`). */
export function parseHomeFilter(raw: string | null | undefined): HomeFilter {
  if (!raw) return "all";
  const normalized = raw.trim().toLowerCase();
  return (HOME_FILTERS as readonly string[]).includes(normalized)
    ? (normalized as HomeFilter)
    : "all";
}

/** Serialize a `HomeFilter` for `?filter=` URL state (`null` removes the param for `"all"`). */
export function homeFilterQueryParam(filter: HomeFilter): string | null {
  return filter === "all" ? null : filter;
}

/** Live cross-canvas activity signal merged from home inbox, presence, and local open history. */
export interface CanvasActivitySignal {
  readonly working?: boolean;
  readonly needsYou?: boolean;
  /** Epoch milliseconds when this viewer last opened the canvas. */
  readonly lastOpenedAt?: number;
  /** True when the canvas belongs to another owner and was shared with the viewer. */
  readonly shared?: boolean;
}

/** Map from canvas id to its merged cross-canvas activity signal. */
export type CanvasActivityMap = Readonly<Record<string, CanvasActivitySignal | undefined>>;

function parseIsoMs(iso: string | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Safe own-property lookup against an activity map (immune to prototype keys). */
export function activityFor(
  signals: CanvasActivityMap | null | undefined,
  canvasId: string,
): CanvasActivitySignal | undefined {
  if (!signals || !Object.prototype.hasOwnProperty.call(signals, canvasId)) return undefined;
  return signals[canvasId];
}

/**
 * Effective recency score in epoch ms: the newer of when the canvas changed
 * (`updatedAt`) and when this person last opened it (`lastOpenedAt`).
 */
export function effectiveActivityMs(
  canvas: Pick<Canvas, "updatedAt">,
  signal?: CanvasActivitySignal,
): number {
  const updatedMs = parseIsoMs(canvas.updatedAt);
  const openedMs = typeof signal?.lastOpenedAt === "number" && Number.isFinite(signal.lastOpenedAt)
    ? signal.lastOpenedAt
    : 0;
  return Math.max(updatedMs, openedMs);
}

/**
 * Order canvases for Recent rows, flat filter results, and switchers (OS1 ADR 0338 / 0333):
 * 1. Optional `activeId` promoted to #1 (switcher mode)
 * 2. Working canvases first (`signal.working === true`)
 * 3. `effectiveActivityMs` descending
 * 4. `updatedAt` descending, `createdAt` descending, `id` ascending
 */
export function sortCanvasesByActivity<T extends Pick<Canvas, "id" | "updatedAt" | "createdAt">>(
  canvases: readonly T[],
  signals?: CanvasActivityMap,
  activeId?: string | null,
): T[] {
  return [...canvases].sort((a, b) => {
    if (activeId) {
      if (a.id === activeId && b.id !== activeId) return -1;
      if (b.id === activeId && a.id !== activeId) return 1;
    }
    const sigA = activityFor(signals, a.id);
    const sigB = activityFor(signals, b.id);
    const workA = sigA?.working ? 1 : 0;
    const workB = sigB?.working ? 1 : 0;
    if (workA !== workB) return workB - workA;

    const effDiff = effectiveActivityMs(b, sigB) - effectiveActivityMs(a, sigA);
    if (effDiff !== 0) return effDiff;

    const updDiff = parseIsoMs(b.updatedAt) - parseIsoMs(a.updatedAt);
    if (updDiff !== 0) return updDiff;

    const creDiff = parseIsoMs(b.createdAt) - parseIsoMs(a.createdAt);
    if (creDiff !== 0) return creDiff;

    return a.id.localeCompare(b.id);
  });
}

/** Minimal space shape needed for activity ranking. */
export interface RankableSpace {
  readonly id: string;
  readonly name: string;
  readonly canvasIds: readonly string[];
}

/**
 * Rank space sections by most recent activity across their live canvases
 * (busy spaces first, then highest `effectiveActivityMs`, falling back to
 * alphabetical name order and id tie-breaker).
 */
export function rankSpacesByActivity<S extends RankableSpace>(
  spaces: readonly S[],
  canvases: readonly Pick<Canvas, "id" | "updatedAt" | "properties">[],
  signals?: CanvasActivityMap,
): S[] {
  const byId = new Map<string, Pick<Canvas, "id" | "updatedAt" | "properties">>();
  for (const canvas of canvases) byId.set(canvas.id, canvas);

  const score = (space: S): { working: number; latestMs: number } => {
    let working = 0;
    let latestMs = 0;
    for (const id of space.canvasIds) {
      const canvas = byId.get(id);
      if (!canvas || isShelved(canvas)) continue;
      const sig = activityFor(signals, id);
      if (sig?.working) working = 1;
      const ms = effectiveActivityMs(canvas, sig);
      if (ms > latestMs) latestMs = ms;
    }
    return { working, latestMs };
  };

  const scores = new Map<string, { working: number; latestMs: number }>();
  for (const space of spaces) scores.set(space.id, score(space));

  return [...spaces].sort((a, b) => {
    const sa = scores.get(a.id)!;
    const sb = scores.get(b.id)!;
    if (sa.working !== sb.working) return sb.working - sa.working;
    if (sa.latestMs !== sb.latestMs) return sb.latestMs - sa.latestMs;
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}

/** Filter canvases according to the active Home quick-filter chip. */
export function filterCanvasesByChip<T extends Pick<Canvas, "id" | "properties">>(
  canvases: readonly T[],
  filter: HomeFilter,
  signals?: CanvasActivityMap,
): T[] {
  switch (filter) {
    case "archived":
      return canvases.filter((c) => isShelved(c));
    case "working":
      return canvases.filter((c) => !isShelved(c) && Boolean(activityFor(signals, c.id)?.working));
    case "needs-you":
      return canvases.filter((c) => !isShelved(c) && Boolean(activityFor(signals, c.id)?.needsYou));
    case "shared":
      return canvases.filter((c) => !isShelved(c) && Boolean(activityFor(signals, c.id)?.shared));
    case "all":
      return canvases.filter((c) => !isShelved(c));
  }
}

/** Per-chip canvas match counts for the Home filter bar. */
export interface HomeFilterCounts {
  readonly all: number;
  readonly working: number;
  readonly needsYou: number;
  readonly shared: number;
  readonly archived: number;
}

/** Count canvases matching each Home filter chip (a canvas can match both `working` and `needsYou`). */
export function countHomeFilterMatches(
  canvases: readonly Pick<Canvas, "id" | "properties">[],
  signals?: CanvasActivityMap,
): HomeFilterCounts {
  let all = 0;
  let working = 0;
  let needsYou = 0;
  let shared = 0;
  let archived = 0;
  for (const canvas of canvases) {
    if (isShelved(canvas)) {
      archived += 1;
      continue;
    }
    all += 1;
    const sig = activityFor(signals, canvas.id);
    if (sig?.working) working += 1;
    if (sig?.needsYou) needsYou += 1;
    if (sig?.shared) shared += 1;
  }
  return { all, working, needsYou, shared, archived };
}

/** Build the cross-space Recent row (live canvases, busy first, up to `limit`). */
export function buildRecentCanvases<T extends Pick<Canvas, "id" | "updatedAt" | "createdAt" | "properties">>(
  canvases: readonly T[],
  signals?: CanvasActivityMap,
  limit = HOME_RECENT_CAP,
): T[] {
  if (limit <= 0) return [];
  const live = canvases.filter((c) => !isShelved(c));
  return sortCanvasesByActivity(live, signals).slice(0, limit);
}

/** Sliced Home Inbox view applying the 3/10/scroll rule. */
export interface InboxSlice<T> {
  readonly visible: readonly T[];
  readonly hiddenCount: number;
  /** True when expanded beyond the 10-row visual cap and the list should scroll internally. */
  readonly scrollable: boolean;
  readonly total: number;
}

/**
 * Cap Home Inbox rows at 3 collapsed; when expanded, show all rows inside a
 * scrollable viewport capped to 10 visible rows (OS1 `cbce6d3d`).
 */
export function sliceInboxItems<T>(
  items: readonly T[],
  expanded: boolean,
  initialCap = HOME_INBOX_INITIAL_CAP,
  scrollThreshold = HOME_INBOX_EXPANDED_CAP,
): InboxSlice<T> {
  const total = items.length;
  if (!expanded) {
    const visible = items.slice(0, initialCap);
    return {
      visible,
      hiddenCount: Math.max(0, total - visible.length),
      scrollable: false,
      total,
    };
  }
  return {
    visible: items,
    hiddenCount: 0,
    scrollable: total > scrollThreshold,
    total,
  };
}

/** Sliced collapsible space/switcher section result. */
export interface PreviewGroupSlice<T> {
  readonly visible: readonly T[];
  readonly hiddenCount: number;
}

/**
 * Cap items in a collapsible space or switcher section unless expanded or
 * actively filtering/searching (OS1 ADR 0333 / 0338).
 */
export function slicePreviewGroup<T>(
  items: readonly T[],
  opts: { expanded: boolean; filtering?: boolean; limit?: number },
): PreviewGroupSlice<T> {
  const limit = opts.limit ?? HOME_SPACE_GRID_CAP;
  if (opts.expanded || opts.filtering || items.length <= limit) {
    return { visible: items, hiddenCount: 0 };
  }
  return {
    visible: items.slice(0, limit),
    hiddenCount: items.length - limit,
  };
}

/** Prototype-safe parser for persisted collapsed space/section IDs. */
export function parseCollapsedIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const entry of parsed) {
      if (typeof entry !== "string") continue;
      const trimmed = entry.trim();
      if (!trimmed || trimmed === "__proto__" || trimmed === "constructor" || trimmed === "prototype") continue;
      if (seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= MAX_COLLAPSED_GROUP_IDS) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Serialize collapsed group IDs deterministically (bounded to `MAX_COLLAPSED_GROUP_IDS`). */
export function serializeCollapsedIds(ids: readonly string[]): string {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const id of ids) {
    const trimmed = id.trim();
    if (!trimmed || trimmed === "__proto__" || trimmed === "constructor" || trimmed === "prototype") continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
    if (clean.length >= MAX_COLLAPSED_GROUP_IDS) break;
  }
  return JSON.stringify(clean);
}

/** Toggle one group ID in an immutable collapsed-IDs list. */
export function toggleCollapsedId(ids: readonly string[], id: string): string[] {
  const trimmed = id.trim();
  if (!trimmed) return [...ids];
  if (ids.includes(trimmed)) return ids.filter((entry) => entry !== trimmed);
  return [...ids, trimmed].slice(-MAX_COLLAPSED_GROUP_IDS);
}
