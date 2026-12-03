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

import type { Item } from "./model.ts";

/**
 * The item property that marks a placeholder frame: `"empty"` until an agent
 * or person fills it, which is what `isEmptyFrame` reads.
 */
export const EMPTY_FRAME_PROP = "frame.status";
const EMPTY_FRAME_ASPECT_PROP = "frame.aspect";
const EMPTY_FRAME_KIND_PROP = "frame.kind";

const EMPTY_FRAME_KINDS = ["image", "video", "glb"] as const;
type EmptyFrameKind = (typeof EMPTY_FRAME_KINDS)[number];

const EMPTY_FRAME_ASPECTS = ["16:9", "4:3", "1:1", "9:16"] as const;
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
export const ADD_OBJECT_ITEMS: readonly CatalogObjectEntry[] = [
  { id: "image", kind: "image", railLabel: "Image", menuLabel: "Image", emptyFrame: true, cliVerb: "add" },
  { id: "video", kind: "video", railLabel: "Video", menuLabel: "Video", emptyFrame: true, cliVerb: "add" },
  { id: "document", kind: "document", railLabel: ".MD", menuLabel: "Markdown", emptyFrame: false, cliVerb: "add" },
  { id: "glb", kind: "glb", railLabel: "3D", menuLabel: "3D", emptyFrame: true, cliVerb: "add" },
  { id: "note", kind: "text", railLabel: "Sticky note", menuLabel: "Sticky note", emptyFrame: false, cliVerb: "add" },
];

/** Workspace/tool items offered ONLY in More flyout and ⌘K (never right-click). */
export const MORE_ITEMS: readonly MoreMenuEntry[] = [
  { id: "session", label: "Agent session", sharedVisible: false, cliVerb: "workbench start" },
  { id: "slides", label: "Presentation", sharedVisible: true, cliVerb: "slides" },
  { id: "plan", label: "Plan", sharedVisible: true, cliVerb: "add" },
  { id: "memory", label: "Memory", sharedVisible: false, cliVerb: "memory reflect" },
  { id: "terminal", label: "Terminal", sharedVisible: false, cliVerb: "workbench start" },
  { id: "log", label: "Activity log", sharedVisible: false, cliVerb: "activity" },
];

/** Filter `MORE_ITEMS` for the canvas context (shared canvases show Plan + Presentation only). */
export function moreItemsFor(opts: { shared?: boolean } = {}): readonly MoreMenuEntry[] {
  return opts.shared ? MORE_ITEMS.filter((item) => item.sharedVisible) : MORE_ITEMS;
}

/** True when `kind` supports creating an empty placeholder frame. */
export function isEmptyFrameKind(kind: unknown): kind is EmptyFrameKind {
  return typeof kind === "string" && (EMPTY_FRAME_KINDS as readonly string[]).includes(kind);
}

/** True when an item is currently an unfilled placeholder frame. */
export function isEmptyFrame(item: Pick<Item, "properties"> | undefined | null): boolean {
  return item?.properties?.[EMPTY_FRAME_PROP] === "empty";
}

const ASPECT_DIMS: Readonly<Record<EmptyFrameAspect, { width: number; height: number }>> = {
  "16:9": { width: 640, height: 360 },
  "4:3": { width: 640, height: 480 },
  "1:1": { width: 512, height: 512 },
  "9:16": { width: 360, height: 640 },
};

/** Build canonical dimensions and properties for a new empty media frame. */
export function emptyFrameSpec(
  kind: EmptyFrameKind,
  aspect: EmptyFrameAspect = kind === "glb" ? "1:1" : "16:9",
): { width: number; height: number; properties: Record<string, string>; defaultTitle: string } {
  const dims = ASPECT_DIMS[aspect];
  const defaultTitle = kind === "image" ? "Empty image" : kind === "video" ? "Empty video" : "Empty 3D model";
  return {
    width: dims.width,
    height: dims.height,
    defaultTitle,
    properties: {
      [EMPTY_FRAME_PROP]: "empty",
      [EMPTY_FRAME_KIND_PROP]: kind,
      [EMPTY_FRAME_ASPECT_PROP]: aspect,
    },
  };
}
