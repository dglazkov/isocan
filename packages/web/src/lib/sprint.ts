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

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Actor, Canvas, CanvasContents, Item, Paper, SprintState } from "@isocan/core";
import {
  PAPER_SIZE,
  isGroupItem,
  groupContentBox,
  copyProperties,
  deskOf,
  freeSpotIn,
  handInPatch,
  handedInFor,
  hidesVotes,
  inArea,
  newGroupId,
  newItemId,
  newVersionId,
  roundRunning,
  roundsOn,
  sprintState,
  wallFor,
} from "@isocan/core";
import { changeGroupItem } from "./canvasgroups.ts";
import { getSnapshot, readBlob, sendOp, uploadBlob } from "./api.ts";
import { flashNotice, sendEchoed, useCanvasStore } from "../stores/canvasStore.ts";
import { useUiStore } from "../stores/uiStore.ts";
import { useShallow } from "zustand/react/shallow";
import { screenToWorld } from "./viewport.ts";
import { glideToBox } from "./zoomactions.ts";
import { everyWhileVisible } from "./whilevisible.ts";

/**
 * **The sprint, as the app reads it** — one derivation (core's
 * `sprintState`) and one clock, shared by every component that asks.
 *
 * The clock is the only thing here that is not a fold over the canvas. A
 * phase ends at a moment, not at an op: nothing arrives on the wire when the
 * bell rings, so a component that wants to reveal the votes at the bell has
 * to be told the time moved. This is that — one interval for the whole page,
 * running only while somebody is subscribed, ticking once a second because
 * the chip shows seconds. Components read `now` from it rather than calling
 * `Date.now()` in render, so a reveal happens in every chip on the same tick.
 */

let subscribers = 0;
let stopClock: (() => void) | null = null;
let nowSecond = Math.floor(Date.now() / 1000);
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (subscribers++ === 0) {
    nowSecond = Math.floor(Date.now() / 1000);
    // A countdown nobody can see does not need to tick, and the tick is a
    // re-render of every subscriber. Coming back re-reads the clock first, so
    // the number is right the instant you look at it rather than up to a
    // second — or, in a throttled background tab, up to a minute — behind.
    stopClock = everyWhileVisible(() => {
      nowSecond = Math.floor(Date.now() / 1000);
      for (const l of listeners) l();
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (--subscribers === 0 && stopClock) {
      stopClock();
      stopClock = null;
    }
  };
}

const idleSubscribe = () => () => {};

/**
 * **The current second, shared** — one interval for every subscriber, and it
 * stops while the tab is hidden (`everyWhileVisible`, above).
 *
 * Exported because it is not really about sprints: anything whose display is a
 * function of the CLOCK needs a re-render nothing else will cause. `OnIt` is
 * the second caller — how long a summons has gone unanswered is exactly that
 * shape. It lives here rather than in its own file because this is where the
 * single shared tick already is, and two ticking intervals would be two.
 */
export function useClockSecond(enabled = true): number {
  return useSyncExternalStore(enabled ? subscribe : idleSubscribe, () => nowSecond, () => nowSecond);
}

const sprintMemo = new WeakMap<CanvasContents, SprintState | null>();
/** All item selectors share one sprint derivation for each immutable canvas revision. */
export function sprintForCanvas(canvas: CanvasContents | null): SprintState | null {
  if (!canvas) return null;
  if (!sprintMemo.has(canvas)) sprintMemo.set(canvas, sprintState(canvas));
  return sprintMemo.get(canvas)!;
}

/** The running sprint (or null) and the shared clock, in ms. */
export function useSprint(): { state: SprintState | null; nowMs: number } {
  const state = useCanvasStore((s) => sprintForCanvas(s.canvas));
  const ticking = state?.endsAt != null && Date.parse(state.endsAt) > Date.now();
  const second = useClockSecond(ticking);
  // An absent, untimed or completed sprint must not tick every item tree.
  // OnIt still subscribes independently through useClockSecond's default.
  return useMemo(() => ({ state, nowMs: ticking ? second * 1000 : Date.now() }), [state, second, ticking]);
}

/**
 * **The walk** (sprint phase 2, `docs/projects/sprint/journey.md` Scene 1):
 * the three things a phase asks the room to do, as one function each, so
 * the clock chip's buttons and the item menu's entries are the same act.
 * Every one is ops the canvas already has; none is a sprint-only op.
 */

/** Glide the camera to the phase's sheet. A no-op with no board. */
export function goToArea(state: SprintState): void {
  if (!state.area) return;
  const { x, y, width, height } = state.area;
  glideToBox({ minX: x, minY: y, maxX: x + width, maxY: y + height });
}

/**
 * The paper a phase's notes are written on: yellow for the silent boxes and
 * the HMW wall, pink for the critique's scribe — the two the skill names,
 * so a note from the chip and a note from `isocan text --paper` match.
 */
export function phasePaper(phase: string): Paper {
  return phase === "critique" ? "pink" : "yellow";
}

/** Whether the chip should offer a note for this phase: anything written
 *  on a sheet during the phase — never a vote or a decision, which are
 *  marks on things already there. */
export function phaseTakesNotes(state: SprintState): boolean {
  return state.phase.kind === "silent" || state.phase.kind === "group";
}

/**
 * **New note**: open the Text tool on the phase's paper, IN the phase's
 * sheet at the first clear spot — or, with no board, in the middle of the
 * view. The composer is the same one a click opens; only where and on
 * what paper are decided here, so somebody who has never used the Text
 * tool writes a How-Might-We with one click on the chip.
 */
export function newNoteIn(state: SprintState): void {
  const ui = useUiStore.getState();
  const canvas = useCanvasStore.getState().canvas;
  const at =
    state.area && canvas
      ? (isGroupItem(state.area) ? groupContentBox(state.area) : freeSpotIn(canvas, state.area, PAPER_SIZE, PAPER_SIZE))
      : (() => {
          const centre = screenToWorld(ui.viewport, window.innerWidth / 2, window.innerHeight / 2);
          return { x: Math.round(centre.x - PAPER_SIZE / 2), y: Math.round(centre.y - PAPER_SIZE / 2) };
        })();
  ui.setPendingText({
    x: at.x,
    y: at.y,
    itemId: null,
    ...(state.area && isGroupItem(state.area) ? { containerId: state.area.id } : {}),
    body: "",
    style: ui.lastTextStyle,
    face: ui.lastTextFace,
    paper: phasePaper(state.phase.name),
    colour: ui.lastTextColour,
    font: ui.lastTextFont,
  });
}

/** The items in a selection that could be handed in for this phase. */
export function handable(items: readonly Item[], state: SprintState): Item[] {
  return items.filter((item) => handedInFor(item) !== state.phase.name);
}

/**
 * **Hand in**: stamp the items for the phase and, when there is a board,
 * put each one ON the phase's sheet if it is not already there — a hand-in
 * is a thing landing on the wall, and a wall is a sheet now. One group, so
 * one ⌘Z takes the whole hand-in back, stamps and moves together.
 */
export async function handIn(canvasId: string, actor: Actor, items: readonly Item[], state: SprintState): Promise<void> {
  const pending = handable(items, state);
  if (pending.length === 0) return;
  const group = newGroupId();
  let canvas = useCanvasStore.getState().canvas;
  for (const item of pending) {
    if (state.area && isGroupItem(state.area)) {
      await changeGroupItem(canvasId, actor, { type: "item.update", itemId: item.id, patch: handInPatch(state.phase.name), containerId: state.area.id, groupPlacement: "auto" });
      continue;
    }
    if (state.area && canvas && !inArea(state.area, item)) {
      const spot = freeSpotIn(canvas, state.area, item.width, item.height);
      if (spot.resizedArea) {
        await sendEchoed(canvasId, actor, { type: "item.resize", itemId: state.area.id, width: spot.resizedArea.width, height: spot.resizedArea.height }, group);
      }
      await sendEchoed(canvasId, actor, { type: "item.move", itemId: item.id, x: spot.x, y: spot.y }, group);
      // The next spot has to see this one land.
      canvas = useCanvasStore.getState().canvas;
    }
    await sendEchoed(canvasId, actor, { type: "item.update", itemId: item.id, patch: handInPatch(state.phase.name) }, group);
  }
  flashNotice(
    pending.length === 1
      ? `Handed in for ${state.phase.label}`
      : `Handed ${pending.length} in for ${state.phase.label}`,
  );
}

/**
 * **The desk** (sprint phase 3): this canvas is somebody's desk for a sprint
 * running on ANOTHER canvas, and its chip has to show that sprint's clock.
 * The store holds one canvas, so the sprint's is asked for — a snapshot
 * every fifteen seconds while a desk is open, which is a clock that can be
 * fifteen seconds stale and a phase change that arrives within one. Enough
 * for a bell, and nothing to keep in sync: every pull is the whole truth.
 */
const DESK_PULL_MS = 15_000;

/** The sprint this canvas is a desk for, read off the canvas record. */
export function deskSprintOf(project: Canvas | null): string | null {
  return project ? deskOf(project) : null;
}

export function useRemoteSprint(canvasId: string | null): {
  state: SprintState | null;
  canvas: CanvasContents | null;
  nowMs: number;
  originGroupMode: "legacy" | "groups" | null;
} {
  const [remote, setRemote] = useState<{ id: string; canvas: CanvasContents; originGroupMode: "legacy" | "groups" } | null>(null);
  const second = useClockSecond();
  useEffect(() => {
    if (!canvasId) {
      setRemote(null);
      return;
    }
    let live = true;
    const pull = () =>
      getSnapshot(canvasId)
        .then((snapshot) => {
          if (live) setRemote({ id: canvasId, canvas: snapshot.canvas, originGroupMode: snapshot.project.groupMode ?? "legacy" });
        })
        .catch(() => {
          // A pull that failed leaves the last one standing: a stale clock is
          // better than a chip that blinks out on every blip.
        });
    const stop = everyWhileVisible(pull, DESK_PULL_MS);
    return () => {
      live = false;
      stop();
    };
  }, [canvasId]);
  const canvas = remote && remote.id === canvasId ? remote.canvas : null;
  return { state: canvas ? sprintState(canvas) : null, canvas, nowMs: second * 1000, originGroupMode: canvas ? remote!.originGroupMode : null };
}

/**
 * **Hand in, from a desk**: copy the selection onto the sprint's sheet for
 * the running phase and stamp each copy, in one group on the receiving
 * canvas. The bytes are read from the desk and put where the sprint will
 * look for them, the way a cross-canvas paste does; the spot is the first
 * clear one on the sheet, each copy's search seeing the one before land.
 * The originals stay on the desk — a hand-in is a copy, so the sketch is
 * still the sketcher's.
 */
export async function handInFromDesk(
  deskId: string,
  sprintId: string,
  sprintCanvas: CanvasContents,
  actor: Actor,
  items: readonly Item[],
  state: SprintState,
  originGroupMode: "legacy" | "groups",
): Promise<number> {
  const group = newGroupId();
  let occupied = sprintCanvas;
  let made = 0;
  for (const item of items) {
    const version = item.versions.find((v) => v.id === item.currentVersionId);
    if (!version) continue;
    const bytes = await readBlob(deskId, version.blobHash).catch(() => null);
    if (bytes === null) continue;
    const up = await uploadBlob(sprintId, bytes, version.filename);
    const destination = state.area && isGroupItem(state.area) ? state.area : null;
    const spot = destination ? groupContentBox(destination) : state.area ? freeSpotIn(occupied, state.area, item.width, item.height) : { x: item.x, y: item.y };
    const itemId = newItemId();
    await sendOp(
      sprintId,
      actor,
      {
        type: "item.add",
        ...(destination ? { containerId: destination.id, groupPlacement: "auto" as const } : {}),
        itemId,
        version: {
          id: newVersionId(),
          blobHash: up.blobHash,
          mimeType: version.mimeType,
          filename: version.filename,
          size: version.size,
        },
        width: item.width,
        height: item.height,
        placement: { ...spot, ...(state.area ? { chosen: true } : {}) },
        title: item.title,
        ...(item.description ? { description: item.description } : {}),
        properties: {
          ...copyProperties(item, { sameCanvas: false }),
          ...handInPatch(state.phase.name).properties,
        },
      },
      group,
      originGroupMode,
    );
    occupied = { ...occupied, items: { ...occupied.items, [itemId]: { ...item, id: itemId, ...spot } } };
    made++;
  }
  flashNotice(
    made === 0
      ? "Nothing could be handed in — the desk's bytes could not be read"
      : made === 1
        ? `Handed in for ${state.phase.label}${state.area ? ` — on ${state.area.title}` : ""}`
        : `Handed ${made} in for ${state.phase.label}${state.area ? ` — on ${state.area.title}` : ""}`,
  );
  return made;
}

/**
 * **The curtain, on the wall only** (sprint phase 4). With a board laid the
 * wall is the Vote sheet's contents (`wallFor`), so a note on the Brief
 * keeps its byline and its counts while the sketches on the wall hide
 * theirs — the 1 Sep departure closed. Computed once per canvas and phase,
 * not once per item: a wall is a set, and every item asks the same set.
 */
let wallMemo: { canvas: CanvasContents; commentId: string; ids: Set<string> } | null = null;

function wallIdsFor(canvas: CanvasContents, state: SprintState): Set<string> {
  // Keyed on the canvas OBJECT and the phase: the store hands out a new
  // canvas on every change, so a stale key is exactly a stale wall, and
  // forty items asking in one render share one fold.
  if (wallMemo && wallMemo.canvas === canvas && wallMemo.commentId === state.commentId) return wallMemo.ids;
  const ids = new Set(wallFor(canvas, state).map((one) => one.id));
  wallMemo = { canvas, commentId: state.commentId, ids };
  return ids;
}

/** Whether this item is on the running sprint's wall. */
export function useOnWall(item: Item): boolean {
  const { state } = useSprint();
  return useCanvasStore((s) => state !== null && s.canvas !== null && wallIdsFor(s.canvas, state).has(item.id));
}

/**
 * **Answered inside the selector, so an item re-renders when the answer does.**
 *
 * This read the whole canvas (`useCanvasStore((s) => s.canvas)`) and worked
 * the answer out in render — and every `ItemView` calls it, so every
 * operation anybody made re-rendered every item on the screen. Measured 26 Sep
 * 2026 on 250 notes at 4x CPU: one collaborator dragging one item cost 15,455
 * item renders for 60 moves and frames of half a second. The answer is a
 * boolean; asking for the boolean is the whole fix.
 */
export function useVotesHiddenOn(item: Item): boolean {
  const { state, nowMs } = useSprint();
  return useCanvasStore((s) => {
    const canvas = s.canvas;
    // A module's vote round (proposed: `rounds`, 11 Sep 2026) curtains its own
    // area by the same lens — the sprint is the curtain's first caller now,
    // not its only case. Same shared clock, so a round's curtain lifts on the
    // same tick as every chip.
    if (canvas && roundsOn(canvas, item).some((round) => roundRunning(round, nowMs))) return true;
    if (!hidesVotes(state, nowMs) || !state || !canvas) return false;
    return wallIdsFor(canvas, state).has(item.id);
  });
}

/**
 * The marks that are votes on this item beyond the sprint's own: every mark
 * of every module round it sits in, running or finished — so a heat map of
 * dots draws on a competition's entries the way it does on a sprint's wall,
 * hidden but your own while the round runs and all of them at the bell.
 */
export function useRoundMarks(item: Item): readonly string[] {
  // Compared element by element, so the same marks are the same array: a
  // fresh array from a selector re-renders on every store change, which is
  // the canvas-wide re-render `useVotesHiddenOn` above describes.
  return useCanvasStore(
    useShallow((s) => {
      if (!s.canvas) return EMPTY_MARKS;
      const rounds = roundsOn(s.canvas, item);
      if (rounds.length === 0) return EMPTY_MARKS;
      const marks = [...new Set(rounds.flatMap((round) => round.marks))];
      return marks.length ? marks : EMPTY_MARKS;
    }),
  );
}
const EMPTY_MARKS: readonly string[] = [];

export interface ItemSprintInfo {
  votesHidden: boolean;
  onWall: boolean;
  mark: string | null;
  roundMarks: readonly string[];
}

const EMPTY_ITEM_SPRINT: ItemSprintInfo = {
  votesHidden: false,
  onWall: false,
  mark: null,
  roundMarks: EMPTY_MARKS,
};

/**
 * Combined sprint/vote state for one item — replaces 4 separate hooks
 * (`useVotesHiddenOn`, `useSprint`, `useOnWall`, `useRoundMarks`) with 1
 * `useSprint()` + 1 `useCanvasStore` selector that returns a frozen sentinel
 * when neither a sprint nor any module vote round is active.
 */
export function useItemSprint(item: Item): ItemSprintInfo {
  const { state, nowMs } = useSprint();
  const mark = voteMark(state);
  return useCanvasStore(
    useShallow((s) => {
      const canvas = s.canvas;
      if (!canvas) return EMPTY_ITEM_SPRINT;
      const rounds = roundsOn(canvas, item);
      if (state === null && rounds.length === 0) return EMPTY_ITEM_SPRINT;
      const onWall = state !== null && mark !== null && wallIdsFor(canvas, state).has(item.id);
      const hiddenByRound = rounds.some((round) => roundRunning(round, nowMs));
      const votesHidden =
        hiddenByRound ||
        (state !== null && hidesVotes(state, nowMs) && wallIdsFor(canvas, state).has(item.id));
      const roundMarks =
        rounds.length === 0
          ? EMPTY_MARKS
          : [...new Set(rounds.flatMap((round) => round.marks))];
      return {
        votesHidden,
        onWall,
        mark,
        roundMarks: roundMarks.length ? roundMarks : EMPTY_MARKS,
      };
    }),
  );
}

/** The mark a running vote phase counts, or null outside one. */
export function voteMark(state: SprintState | null): string | null {
  return state && state.phase.kind === "vote" ? state.phase.mark : null;
}

/**
 * The bell: two short tones, generated rather than shipped, because a 2KB
 * sample is a file and this is a beep. Browsers refuse audio that no gesture
 * unlocked; the refusal is swallowed, because a silent bell with a flashing
 * chip is the acceptable failure and an error toast is not.
 */
export function ringBell(): void {
  try {
    const Ctor = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const tone = (freq: number, at: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.55);
    };
    tone(880, 0);
    tone(1320, 0.18);
    setTimeout(() => void ctx.close().catch(() => undefined), 1200);
  } catch {
    // no audio here — the chip's flash is the bell
  }
}
