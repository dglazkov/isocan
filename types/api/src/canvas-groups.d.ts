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
import type { Actor, CanvasContents, CanvasGroupMigrationPreview, GroupAction, GroupAnchor, GroupBox, GroupCell, GroupLayout, GroupPlacementPolicy, Item, Operation, PostOpResponse } from "../../core/src/index.js";
import { groupArrangeAction } from "../../core/src/index.js";
import type { DaemonRoutes } from "./routes.js";
import { type CopyBytesPort } from "./copy-bytes.js";
/** Node's digest and the daemon's blob routes, bound to one source and one
 *  destination — the browser binds its own fetches to the same port. */
export declare function nodeCopyBytes(client: Pick<DaemonRoutes, "downloadBlob" | "uploadBlob">, sourceCanvasId: string, destinationCanvasId: string): CopyBytesPort;
type PublicAction = Exclude<GroupAction, {
    kind: "apply" | "migrate";
}>;
type GroupClient = Pick<DaemonRoutes, "snapshot" | "uploadBlob" | "downloadBlob" | "changeGroup" | "groupMigrationPreview">;
/** Migration receipts retain the reviewed complete plan and the actual writer sequence. */
export type CanvasGroupMigrationResult = CanvasGroupMigrationPreview & {
    dryRun: boolean;
    seq?: number;
    envelope?: PostOpResponse["envelope"];
};
export interface CanvasGroupCopyOptions {
    in?: string | undefined;
    at?: {
        x: number;
        y: number;
    } | undefined;
    cell?: GroupCell | undefined;
    dryRun?: boolean | undefined;
    /** Additional metadata for each copied root, such as one sprint hand-in. */
    properties?: Record<string, string> | undefined;
}
/** Membership inspection exposes the relation and both boxes, rather than counting overlap. */
export interface CanvasGroupView {
    id: string;
    title: string;
    description: string;
    parentId: string | null;
    directMemberIds: string[];
    directCount: number;
    descendantCount: number;
    outerBox: GroupBox;
    contentBox: GroupBox;
    layout: Item["groupLayout"];
    /** Shown as a pile of cards (`layout.display`); members keep their spread x/y either way. */
    stacked: boolean;
    members: Array<{
        id: string;
        title: string;
        parentId: string | null;
        kind: string | null;
    }>;
}
/** Dry runs and receipts share the actual resolver's effects; no guessed placement summary. */
export interface CanvasGroupResult {
    dryRun: boolean;
    intent: PublicAction["kind"];
    itemId?: string;
    affectedRoots: string[];
    changes: Array<{
        itemId: string;
        parentBefore: string | null;
        parentAfter: string | null;
        boxBefore: GroupBox | null;
        boxAfter: GroupBox | null;
        state: "live" | "trash";
    }>;
    constraints: {
        valid: true;
        adjustedFrameIds: string[];
    };
    seq?: number;
}
/** Creation accepts bytes as text; preview hashes them locally and never uploads a blob. */
export interface CanvasGroupCreateOptions {
    at?: {
        x: number;
        y: number;
    };
    size?: {
        width: number;
        height: number;
    };
    note?: string;
    properties?: Record<string, string>;
    dryRun?: boolean;
}
/** Exact IDs win; every other title/ID prefix must identify one item, with candidates on refusal. */
export declare function resolveCanvasGroupRef(canvas: CanvasContents, ref: string, groupOnly?: boolean): Item;
/** The canonical canvas-group family, shared by `connect()` and the CLI without argv or UI state. */
export declare class CanvasGroups {
    private client;
    readonly canvasId: string;
    private identity;
    constructor(client: GroupClient, canvasId: string, identity: Actor | (() => Actor));
    /** Read the writer's plan; applying names its exact revision and never runs
     * geometric membership against a cached client snapshot. */
    migrate(options?: {
        dryRun?: boolean;
        expectedRevision?: number;
        opId?: string;
    }): Promise<CanvasGroupMigrationResult>;
    private read;
    /** Listing reads explicit group identities, including valid empty groups. */
    list(): Promise<CanvasGroupView[]>;
    /** Recursive inspection expands descendants without changing anybody's selection. */
    show(ref: string, recursive?: boolean): Promise<CanvasGroupView>;
    /** An empty named frame is one creation; its card bytes are uploaded only after validation. */
    new(title: string, options?: CanvasGroupCreateOptions): Promise<CanvasGroupResult>;
    /** Wrapping preserves positions and lets the shared writer assign the lowest common parent. */
    wrap(refs: string[], title: string, options?: Pick<CanvasGroupCreateOptions, "note" | "dryRun">): Promise<CanvasGroupResult>;
    private create;
    /** Add and move-between-groups are one reparent intent, optionally placing the new members. */
    add(group: string, refs: string[], options?: {
        place?: boolean;
        dryRun?: boolean;
        cell?: GroupCell;
        groupPlacement?: GroupPlacementPolicy;
    }): Promise<CanvasGroupResult>;
    /** Move one root and its placement unit, with the dependency capture made before the write. */
    move(ref: string, destination: {
        at: {
            x: number;
            y: number;
        };
    } | {
        by: {
            x: number;
            y: number;
        };
    }, options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Several roots to absolute positions in one act: one plan, one undo, and no
     * sibling's move can make another's expectations stale. */
    moveMany(targets: Array<{
        ref: string;
        at: {
            x: number;
            y: number;
        };
    }>, options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Scale the group's native frames and attached marks, keeping the named corner fixed. */
    resize(ref: string, size: {
        width: number;
        height: number;
    }, options?: {
        anchor?: GroupAnchor;
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Frame edits never scale children. Fitting several groups still produces one record. */
    frame(refs: string | string[], options?: {
        fit?: boolean;
        at?: {
            x: number;
            y: number;
        };
        size?: {
            width: number;
            height: number;
        };
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    layout(ref: string, layout: GroupLayout, options?: {
        tidy?: boolean;
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Stack a group into a pile, or spread it back: the browser's act (`groupStackAction`), one undo, no member moved. */
    stack(ref: string, stacked: boolean, options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Grid counts and optional names use the same saved layout, and the same act, as the browser (`groupGridAction`). */
    grid(ref: string, counts: {
        rows: number;
        columns: number;
    } | null, options?: {
        rows?: string[];
        columns?: string[];
        tidy?: boolean;
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    arrange(refs: string[], arrangement: Parameters<typeof groupArrangeAction>[2], options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Sized content updates reserve headers and transform geometry in the same accepted record. */
    update(ref: string, update: Omit<Extract<Operation, {
        type: "item.update";
    }>, "type" | "itemId">, options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Native leaf fitting and frame-only group fitting share one bounded writer act. */
    fit(targets: Array<{
        itemId: string;
        width?: number;
        height?: number;
    }>, options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Remove promotes each root one level; mixed-parent selections still use one undoable act. */
    remove(refs: string[], options?: {
        toRoot?: boolean;
        placeOutside?: boolean;
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Dissolve frames while preserving their children; frame-attached marks follow the frame to trash. */
    ungroup(refs: string[], options?: {
        dryRun?: boolean;
    }): Promise<CanvasGroupResult>;
    /** Freeze the selected source graph, upload every face, then submit one creation. */
    copyFrom(sourceCanvasId: string, refs: string[], options?: CanvasGroupCopyOptions): Promise<CanvasGroupResult>;
    private perform;
}
export {};
