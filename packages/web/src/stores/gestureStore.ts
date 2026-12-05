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

import { useCallback, useSyncExternalStore } from "react";
import { create } from "zustand";
import type { GroupBox } from "@isocan/core";
import type { DragState, ResizeState } from "./uiStore.ts";

export type GroupPreviewState = { id: string; boxes: ReadonlyMap<string, GroupBox>; lift?: readonly string[] };

export interface ItemGestureSlice {
  drag: DragState | null;
  makeRoom: { dx: number; dy: number } | null;
  resize: ResizeState | null;
  groupBox: GroupBox | undefined;
  lifted: boolean;
}

const EMPTY_SLICE: ItemGestureSlice = {
  drag: null,
  makeRoom: null,
  resize: null,
  groupBox: undefined,
  lifted: false,
};

interface GestureStoreState {
  drag: DragState | null;
  groupPreview: GroupPreviewState | null;
  resize: ResizeState | null;
  makeRoomOffsets: ReadonlyMap<string, { dx: number; dy: number }> | null;
}

export const useGestureStore = create<GestureStoreState>()(() => ({
  drag: null,
  groupPreview: null,
  resize: null,
  makeRoomOffsets: null,
}));

// Per-item listener registry + cached snapshot per active item so dragging 1
// item notifies ONLY that 1 item (O(k) where k = moved items) instead of
// running 1,500 Zustand selectors across 250 ItemViews on every pointer frame.
const itemListeners = new Map<string, Set<() => void>>();
const itemSnapshots = new Map<string, ItemGestureSlice>();
let activeIds = new Set<string>();

function computeSlice(st: GestureStoreState, itemId: string): ItemGestureSlice {
  const drag = st.drag?.itemIds.includes(itemId) ? st.drag : null;
  const makeRoom = st.makeRoomOffsets?.get(itemId) ?? null;
  const resize = st.resize?.itemId === itemId ? st.resize : null;
  const groupBox = st.groupPreview?.boxes.get(itemId);
  const lifted = !!(
    st.drag?.lift?.includes(itemId) ||
    st.groupPreview?.lift?.includes(itemId)
  );
  if (!drag && !makeRoom && !resize && !groupBox && !lifted) return EMPTY_SLICE;
  return { drag, makeRoom, resize, groupBox, lifted };
}

function collectIds(st: GestureStoreState): Set<string> {
  const next = new Set<string>();
  if (st.drag) {
    for (const id of st.drag.itemIds) next.add(id);
    if (st.drag.lift) for (const id of st.drag.lift) next.add(id);
  }
  if (st.groupPreview) {
    for (const id of st.groupPreview.boxes.keys()) next.add(id);
    if (st.groupPreview.lift) for (const id of st.groupPreview.lift) next.add(id);
  }
  if (st.resize) next.add(st.resize.itemId);
  if (st.makeRoomOffsets) {
    for (const id of st.makeRoomOffsets.keys()) next.add(id);
  }
  return next;
}

export function publishGesturePatch(patch: Partial<GestureStoreState>): void {
  const prevActive = activeIds;
  useGestureStore.setState(patch);
  const st = useGestureStore.getState();
  const nextActive = collectIds(st);
  activeIds = nextActive;

  // Notify only items that are currently in the gesture OR just left it.
  const touched = new Set<string>(nextActive);
  for (const id of prevActive) touched.add(id);

  for (const id of touched) {
    const slice = computeSlice(st, id);
    if (slice === EMPTY_SLICE) itemSnapshots.delete(id);
    else itemSnapshots.set(id, slice);
    const set = itemListeners.get(id);
    if (set) {
      for (const fn of set) fn();
    }
  }
}

export function useItemGesture(itemId: string): ItemGestureSlice {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      let set = itemListeners.get(itemId);
      if (!set) {
        set = new Set();
        itemListeners.set(itemId, set);
      }
      set.add(onStoreChange);
      return () => {
        set!.delete(onStoreChange);
        if (set!.size === 0) itemListeners.delete(itemId);
      };
    },
    [itemId],
  );
  const getSnapshot = useCallback(
    () => itemSnapshots.get(itemId) ?? EMPTY_SLICE,
    [itemId],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
