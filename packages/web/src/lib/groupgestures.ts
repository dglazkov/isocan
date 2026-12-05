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

import type { Actor, CanvasState, GroupAction, GroupAnchor, GroupBox, GroupPlacementPolicy } from "@isocan/core";
import { annotationsOf, captureGroupExpectations, groupPreviewBoxes, groupResizeBox, groupResizeMinimum, groupSelectionRoots, isGroupItem, newOpId } from "@isocan/core";
import { sendEchoedResult, setNotice, useCanvasStore } from "../stores/canvasStore.ts";
import { useUiStore } from "../stores/uiStore.ts";
import { canEditNow } from "./capability.ts";

type Transform = Extract<GroupAction, { kind: "transform" }>;
let interruptible: { id: string; finish: () => void } | null = null;

/** One keyboard burst owns its timer; starting a pointer gesture completes it exactly once. */
export function createGroupNudger(canvasId: string, actor: Actor, delay: number) {
  let gesture: ReturnType<typeof beginGroupGesture> = null;
  let selection = "";
  let delta = { x: 0, y: 0 };
  let timer: ReturnType<typeof setTimeout> | null = null;
  function flush(): Promise<boolean> {
    if (timer !== null) { clearTimeout(timer); timer = null; }
    const pending = gesture;
    gesture = null;
    return pending ? pending.commit(canvasId, actor) : Promise.resolve(false);
  }
  return {
    flush,
    nudge(ids: string[], dx: number, dy: number) {
      const key = [...ids].sort().join("\0");
      if (gesture?.active() && key !== selection) void flush();
      if (!gesture?.active()) { gesture = beginGroupGesture(ids, () => { void flush(); }); delta = { x: 0, y: 0 }; }
      selection = key;
      delta.x += dx; delta.y += dy;
      gesture?.move(delta.x, delta.y);
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => { void flush(); }, delay);
    },
  };
}

/** Pointer and keyboard gestures share one captured start, preview and authoritative completion. */
export function beginGroupGesture(itemIds: string[], onInterrupt?: () => void) {
  // A click starting another gesture completes a pending keyboard burst;
  // otherwise replacing its preview token would silently discard that move.
  const previous = interruptible;
  interruptible = null;
  previous?.finish();
  const { record: project, canvas } = useCanvasStore.getState();
  if (!project || !canvas || project.groupMode !== "groups" || !canEditNow()) return null;
  const start: CanvasState = { project, canvas };
  const roots = groupSelectionRoots(canvas, itemIds);
  if (!roots.length) return null;
  const expected = captureGroupExpectations(start, roots);
  const destinationExpected = new Map<string, typeof expected>();
  const resizeMinimums = new Map<string, ReturnType<typeof groupResizeMinimum>>();
  const id = newOpId();
  if (onInterrupt) interruptible = { id, finish: onInterrupt };
  let action: Transform | null = null;
  // What the hand holds, once a pointer drag has begun: `lift()` below.
  let lifted: readonly string[] | undefined;
  const active = () => useUiStore.getState().groupPreview?.id === id;
  const clear = () => {
    if (interruptible?.id === id) interruptible = null;
    if (!active()) return;
    const ui = useUiStore.getState();
    ui.setGroupPreview(null);
    ui.setGroupDropTarget(null);
    ui.setGuides([]);
  };
  useUiStore.getState().setGroupPreview({ id, boxes: new Map() });
  // Fast path: when every dragged root is a top-level non-group item with no
  // annotations riding on it and no drop destination is active, translating its
  // box needs no full-canvas `resolveGroupOperation` + `applyGroupChange` clone.
  const simpleTopLevel = roots.every((rid) => {
    const it = canvas.items[rid];
    return it !== undefined && !it.containerId && !isGroupItem(it) && annotationsOf(canvas, rid).length === 0;
  });
  function preview(next: Transform): void {
    if (!active()) return;
    try {
      let boxes: Map<string, GroupBox>;
      if (simpleTopLevel && next.kind === "transform" && "by" in next && next.containerId === undefined) {
        boxes = new Map();
        for (const rid of roots) {
          const it = start.canvas.items[rid]!;
          boxes.set(rid, { x: it.x + next.by.x, y: it.y + next.by.y, width: it.width, height: it.height });
        }
      } else {
        boxes = groupPreviewBoxes(start, next);
      }
      action = next;
      useUiStore.getState().setGroupPreview(lifted ? { id, boxes, lift: lifted } : { id, boxes });
    } catch (error) {
      clear();
      setNotice(error instanceof Error ? error.message : "That group transform is not possible.");
    }
  }
  return {
    start, roots, active,
    /** The press has become a drag: the roots wear the lift from the next
     * preview on. Only a pointer drag calls it — a nudge is not held. */
    lift(): void { lifted = roots; },
    /** `containerId` names a destination: a group, or `null` for the open
     * canvas (a ⌘-drag out). Left out, the roots keep their parents. */
    move(dx: number, dy: number, containerId?: string | null, groupPlacement: GroupPlacementPolicy = "preserve"): void {
      if (containerId && !destinationExpected.has(containerId)) destinationExpected.set(containerId, captureGroupExpectations(start, [...roots, containerId]));
      preview({ kind: "transform", itemIds: roots, by: { x: dx, y: dy }, expected: containerId ? destinationExpected.get(containerId)! : expected, ...(containerId !== undefined ? { containerId, groupPlacement } : {}) });
    },
    resize(itemId: string, width: number, height: number, anchor: GroupAnchor, aspect = false): void {
      const item = canvas!.items[itemId];
      if (!item) return;
      if (aspect) {
        if (!resizeMinimums.has(itemId)) resizeMinimums.set(itemId, groupResizeMinimum(canvas!, itemId));
        const minimum = resizeMinimums.get(itemId)!;
        const widthScale = width / item.width; const heightScale = height / item.height;
        const requested = Math.abs(widthScale - 1) >= Math.abs(heightScale - 1) ? widthScale : heightScale;
        const scale = Math.max(requested, minimum.width / item.width, minimum.height / item.height);
        width = item.width * scale; height = item.height * scale;
      }
      preview({ kind: "transform", itemId, box: groupResizeBox(item, { width: Math.max(1, width), height: Math.max(1, height) }, anchor), anchor, expected });
    },
    cancel: clear,
    async commit(canvasId: string, actor: Actor): Promise<boolean> {
      if (!active() || !action) { clear(); return false; }
      try {
        const result = await sendEchoedResult(canvasId, actor, { type: "group.change", action }, undefined, project.groupMode);
        if (result.status !== "accepted" && active() && useCanvasStore.getState().canvasId === canvasId) setNotice(result.message || "This group change is queued until the home is reachable.");
        else if (active() && useCanvasStore.getState().canvasId === canvasId && action.containerId !== undefined) {
          const ui = useUiStore.getState();
          ui.setActiveGroup(action.containerId);
          ui.setSelection(roots);
        }
        return result.status === "accepted";
      } catch (error) {
        if (active() && useCanvasStore.getState().canvasId === canvasId) setNotice(error instanceof Error ? error.message : "That group change could not be saved.");
        return false;
      } finally { clear(); }
    },
  };
}
