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
import type { Canvas } from "./model.js";
/** Initial visible rows in the Home waiting Inbox before expanding (OS1 `cbce6d3d`). */
export declare const HOME_INBOX_INITIAL_CAP = 3;
/** Maximum rows shown without scrolling once the Home Inbox is expanded (OS1 `cbce6d3d`). */
export declare const HOME_INBOX_EXPANDED_CAP = 10;
/** Maximum cards in the cross-space Recent row at the top of Home (OS1 ADR 0338). */
export declare const HOME_RECENT_CAP = 6;
/** Initial cards per open space section in grid view before `Show N more` (OS1 ADR 0338). */
export declare const HOME_SPACE_GRID_CAP = 6;
/** Initial rows per open space section in list view before `Show N more` (OS1 ADR 0338). */
export declare const HOME_SPACE_LIST_CAP = 15;
/** Initial items shown per open group in switcher dropdowns (OS1 ADR 0333 amendment). */
export declare const SWITCHER_PREVIEW_CAP = 3;
/** Maximum persisted collapsed-group ids to bound local storage size. */
export declare const MAX_COLLAPSED_GROUP_IDS = 200;
/** Supported Home quick-filter chips (OS1 ADR 0338). */
export declare const HOME_FILTERS: readonly ["all", "working", "needs-you", "shared", "archived"];
/** Union of supported Home quick-filter chip identifiers. */
export type HomeFilter = (typeof HOME_FILTERS)[number];
/** Display label for each Home quick-filter chip. */
export declare const HOME_FILTER_LABEL: Record<HomeFilter, string>;
/** Parse a `?filter=` URL parameter into a valid `HomeFilter` (defaults to `"all"`). */
export declare function parseHomeFilter(raw: string | null | undefined): HomeFilter;
/** Serialize a `HomeFilter` for `?filter=` URL state (`null` removes the param for `"all"`). */
export declare function homeFilterQueryParam(filter: HomeFilter): string | null;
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
/** Safe own-property lookup against an activity map (immune to prototype keys). */
export declare function activityFor(signals: CanvasActivityMap | null | undefined, canvasId: string): CanvasActivitySignal | undefined;
/**
 * Effective recency score in epoch ms: the newer of when the canvas changed
 * (`updatedAt`) and when this person last opened it (`lastOpenedAt`).
 */
export declare function effectiveActivityMs(canvas: Pick<Canvas, "updatedAt">, signal?: CanvasActivitySignal): number;
/**
 * Order canvases for Recent rows, flat filter results, and switchers (OS1 ADR 0338 / 0333):
 * 1. Optional `activeId` promoted to #1 (switcher mode)
 * 2. Working canvases first (`signal.working === true`)
 * 3. `effectiveActivityMs` descending
 * 4. `updatedAt` descending, `createdAt` descending, `id` ascending
 */
export declare function sortCanvasesByActivity<T extends Pick<Canvas, "id" | "updatedAt" | "createdAt">>(canvases: readonly T[], signals?: CanvasActivityMap, activeId?: string | null): T[];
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
export declare function rankSpacesByActivity<S extends RankableSpace>(spaces: readonly S[], canvases: readonly Pick<Canvas, "id" | "updatedAt" | "properties">[], signals?: CanvasActivityMap): S[];
/** Filter canvases according to the active Home quick-filter chip. */
export declare function filterCanvasesByChip<T extends Pick<Canvas, "id" | "properties">>(canvases: readonly T[], filter: HomeFilter, signals?: CanvasActivityMap): T[];
/** Per-chip canvas match counts for the Home filter bar. */
export interface HomeFilterCounts {
    readonly all: number;
    readonly working: number;
    readonly needsYou: number;
    readonly shared: number;
    readonly archived: number;
}
/** Count canvases matching each Home filter chip (a canvas can match both `working` and `needsYou`). */
export declare function countHomeFilterMatches(canvases: readonly Pick<Canvas, "id" | "properties">[], signals?: CanvasActivityMap): HomeFilterCounts;
/** Build the cross-space Recent row (live canvases, busy first, up to `limit`). */
export declare function buildRecentCanvases<T extends Pick<Canvas, "id" | "updatedAt" | "createdAt" | "properties">>(canvases: readonly T[], signals?: CanvasActivityMap, limit?: number): T[];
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
export declare function sliceInboxItems<T>(items: readonly T[], expanded: boolean, initialCap?: number, scrollThreshold?: number): InboxSlice<T>;
/** Sliced collapsible space/switcher section result. */
export interface PreviewGroupSlice<T> {
    readonly visible: readonly T[];
    readonly hiddenCount: number;
}
/**
 * Cap items in a collapsible space or switcher section unless expanded or
 * actively filtering/searching (OS1 ADR 0333 / 0338).
 */
export declare function slicePreviewGroup<T>(items: readonly T[], opts: {
    expanded: boolean;
    filtering?: boolean;
    limit?: number;
}): PreviewGroupSlice<T>;
/** Prototype-safe parser for persisted collapsed space/section IDs. */
export declare function parseCollapsedIds(raw: string | null | undefined): string[];
/** Serialize collapsed group IDs deterministically (bounded to `MAX_COLLAPSED_GROUP_IDS`). */
export declare function serializeCollapsedIds(ids: readonly string[]): string;
/** Toggle one group ID in an immutable collapsed-IDs list. */
export declare function toggleCollapsedId(ids: readonly string[], id: string): string[];
