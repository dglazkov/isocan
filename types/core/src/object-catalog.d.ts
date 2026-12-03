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
 * **Unified object catalog and empty placeholder frames** (OS1 ADR 0317).
 *
 * One pure catalog feeds the rail flyouts, the right-click "Add object"
 * submenu, and the ⌘K palette:
 * - Content items (`ADD_OBJECT_ITEMS`) live in Add + right-click + ⌘K.
 * - Workspace/tool items (`MORE_ITEMS`: session, slides, plan, memory,
 *   terminal, log) live ONLY in More + ⌘K, never in the right-click menu
 *   (superseding OS1 ADR 0248). On shared canvases, More shows only Plan and
 *   Presentation (`sharedVisible: true`).
 * - Empty media frames (`image`, `video`, `glb`) carry `frame.status = "empty"`
 *   so people can place aspect-locked frames first and agents can fill them in
 *   place via `item.addVersion`.
 */
import type { Item } from "./model.js";
/**
 * The item property that marks a placeholder frame: `"empty"` until an agent
 * or person fills it, which is what `isEmptyFrame` reads.
 */
export declare const EMPTY_FRAME_PROP = "frame.status";
declare const EMPTY_FRAME_KINDS: readonly ["image", "video", "glb"];
type EmptyFrameKind = (typeof EMPTY_FRAME_KINDS)[number];
declare const EMPTY_FRAME_ASPECTS: readonly ["16:9", "4:3", "1:1", "9:16"];
type EmptyFrameAspect = (typeof EMPTY_FRAME_ASPECTS)[number];
interface CatalogObjectEntry {
    readonly id: string;
    readonly kind: string;
    /** Short label on the rail flyout (e.g. `.MD`). */
    readonly railLabel: string;
    /** Full label in right-click menus and ⌘K palette (e.g. `Markdown`). */
    readonly menuLabel: string;
    /** Whether this entry can spawn an empty placeholder frame. */
    readonly emptyFrame: boolean;
    /** CLI verb family for affordance parity. */
    readonly cliVerb: string;
}
interface MoreMenuEntry {
    readonly id: string;
    readonly label: string;
    /** Shown in the More flyout on shared canvases (ADR 0317 item 3). */
    readonly sharedVisible: boolean;
    readonly cliVerb: string;
}
/** Content objects offered in Add flyout, right-click "Add object", and ⌘K. */
export declare const ADD_OBJECT_ITEMS: readonly CatalogObjectEntry[];
/** Workspace/tool items offered ONLY in More flyout and ⌘K (never right-click). */
export declare const MORE_ITEMS: readonly MoreMenuEntry[];
/** Filter `MORE_ITEMS` for the canvas context (shared canvases show Plan + Presentation only). */
export declare function moreItemsFor(opts?: {
    shared?: boolean;
}): readonly MoreMenuEntry[];
/** True when `kind` supports creating an empty placeholder frame. */
export declare function isEmptyFrameKind(kind: unknown): kind is EmptyFrameKind;
/** True when an item is currently an unfilled placeholder frame. */
export declare function isEmptyFrame(item: Pick<Item, "properties"> | undefined | null): boolean;
/** Build canonical dimensions and properties for a new empty media frame. */
export declare function emptyFrameSpec(kind: EmptyFrameKind, aspect?: EmptyFrameAspect): {
    width: number;
    height: number;
    properties: Record<string, string>;
    defaultTitle: string;
};
export {};
