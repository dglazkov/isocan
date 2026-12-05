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

import type { PresenceDrag, TextAttention } from "@isocan/core";
import { create } from "zustand";
import { shallow } from "zustand/shallow";
import type {
  Actor,
  ActorColors,
  Capability,
  CanvasContents,
  ClientMessage,
  OpEnvelope,
  Operation,
  PresenceSession,
  Canvas,
  CanvasState,
  ServerMessage,
  ActorJoins,
  ActorNames,
  CommandMetadata,
  TakedownNotice,
  BadgeEnd,
  RefusalNotice,
} from "@isocan/core";
import {
  CURSOR_SIGNAL_MS,
  cursorSignal,
  CURRENT_CLIENT_FEATURES,
  CANVAS_GROUPS_REQUIRED,
  CLIENT_FEATURES_PARAM,
  applyOperation,
  newOpId,
  WS_BEHIND,
  WS_NO_BADGE,
  WS_NO_CANVAS,
  WS_NOT_ADMITTED,
  WS_STALE_CLIENT,
  WITHDRAWN,
  TAKEN_DOWN,
  ENDED,
  REFUSED,
} from "@isocan/core";
import {
  ApiError,
  CLIENT_ID,
  OfflineError,
  fetchEnded,
  fetchRefused,
  fetchTakedown,
  getBacking,
  homeAnswered,
  knockOnDoor,
  postOp,
  sendOp,
  stageLocalBlob,
  unstageLocalBlob,
  uploadBlob,
} from "../lib/api.ts";
import {
  flushReplicaWrites,
  forgetReplica,
  loadReplica,
  saveReplica,
  type StagedBlob,
  type StoredReplica,
} from "../lib/replica.ts";
import {
  adopt,
  foldQueue,
  newWrite,
  pendingWrites,
  queueable,
  retire,
  unsyncedCount,
  type QueuedWrite,
  type RefusedWrite,
} from "../lib/writequeue.ts";
import { useUiStore } from "./uiStore.ts";
import { unionBox } from "../lib/snap.ts";
import { markRead, noticeComment, syncCanvas } from "./unreadStore.ts";

/**
 * What the socket is doing — and, from phase 7, two answers that are FINAL.
 *
 * `refused` and `absent` are the door's two "no"s, and they are separate from
 * `reconnecting` because they are not a network condition: retrying cannot fix
 * either one. Before this, a 4402 (not admitted) and a 4404 (no such canvas)
 * both fell into the ordinary 800ms backoff, so a pasted link to a canvas that
 * had been shut off — or a mistyped id — showed "reconnecting" over an empty
 * canvas forever. That is the same silence the missing catch-all route made,
 * one layer down, and a share link's failure has to be legible.
 */
export type Connection =
  | "connecting"
  | "live"
  | "reconnecting"
  /**
   * The home is not reachable and this tab is working anyway (phase 10).
   *
   * Separate from `reconnecting` because it is a different sentence to a
   * person — "keep going, your work is being kept" rather than "hold on" —
   * and because it is the state in which writes go to a queue instead of to
   * a socket. It is not a claim about the network cable: it means every way
   * this tab has of reaching the home has failed, which covers a dead
   * network, a home that is down, and a tunnel.
   */
  | "offline"
  /** The home needs a reducer newer than this tab; retries cannot upgrade it. */
  | "upgrade-required"
  /** The canvas was deleted while this tab was on it. */
  | "gone"
  /** The door said no: a good badge, a canvas that will not have it. */
  | "refused"
  /**
   * The door said no to a badge that had been INSIDE (roles design,
   * "Reaching an open socket"): a sweep put it out, and the socket was
   * closed with `WS_NOT_ADMITTED` and the reason `withdrawn`. Its own state
   * because it is a different sentence — *your access to this canvas was
   * withdrawn* — and the difference is the whole message to somebody who
   * was working a moment ago.
   */
  | "withdrawn"
  /**
   * **The operator of this home took the canvas down** (operator phase 2;
   * journey 4 step 1).
   *
   * Its own state beside `gone` and `withdrawn`, and the two it is not are the
   * whole reason it exists. It is not `gone`: nothing was deleted, this tab's
   * replica is NOT forgotten, and a lift brings the canvas back exactly as it
   * was. It is not `withdrawn`: nobody removed this person, and telling them
   * their access was withdrawn would send them to an owner who did nothing.
   * *It does not say* not found*, and it does not say* your access was
   * withdrawn*, because neither is what happened.*
   *
   * The sentence is the HOME's and arrives with it — see `takenDown` below.
   */
  | "taken-down"
  /**
   * **This badge was ended** (operator phase 4; journey 7 step 3: *Sam's open
   * tab closes with a sentence naming the operator and the address to write
   * to*). Its own state beside `withdrawn`, because nobody removed this
   * person from a canvas — the surface itself was ended, everywhere at once,
   * by its own holder from another surface or by the operator of the home.
   * The sentence is the HOME's and is read off the 401 — see `ended` below.
   */
  | "ended"
  /**
   * **This badge proved an address the operator refuses** (operator phase 6;
   * journey 9 step 2). Its own state beside `refused` (a link that is off) and
   * `ended` (a surface that was ended): the badge is fine and was never
   * inside, but this home will not admit the address it proved. The sentence
   * is the HOME's and is read off the 403 — see `refused` below.
   */
  | "refused-here"
  /** There is no canvas at this address here. */
  | "absent";

interface CanvasStore {
  canvasId: string | null;
  /**
   * What is on screen: the confirmed state with this tab's un-landed work
   * folded over it. Read by every component; written by nothing except the
   * two functions below `render`.
   */
  /** The canvas RECORD — title, properties, group mode. The wire and the
   * replica call it `project` (`CanvasState.project`); the store says what it is. */
  record: Canvas | null;
  canvas: CanvasContents | null;
  /**
   * **The home's own truth, at `lastSeq` and not one op further** (phase 10).
   *
   * The split that makes offline correct. `record`/`canvas` are a VIEW —
   * confirmed plus the queue — and the tail that arrives on reconnect is
   * applied to this, never to the view. Folding a tail onto an optimistic
   * state would embed this tab's guesses into what it then calls the home's
   * history, and the two would silently disagree forever after.
   */
  confirmed: CanvasState | null;
  /**
   * **Where the scrubber is, when it is anywhere** — the canvas as it stood at
   * `seq`, folded by core's `at` from the log.
   *
   * Beside the live replica and never on top of it. The whole point of the
   * split above is that a VIEW and the home's TRUTH are different things; a
   * third thing — a past somebody is looking at — is a third thing, and
   * writing it into `canvas` would mean the tail that lands two seconds later
   * is folded onto a state from last Tuesday.
   *
   * Its presence is also the read-only flag, and that is deliberate rather
   * than incidental: the door below refuses while this is set. A canvas that
   * only LOOKS un-editable while scrubbing — pointer-events off, buttons
   * dimmed — is what this codebase calls a habit rather than a rule, and the
   * first keyboard shortcut or agent write would go straight through it into
   * a past that cannot receive it.
   */
  past: { seq: number; canvas: CanvasContents } | null;
  /** Writes this tab has made that the home's history has not caught up with
   * — offline ones waiting to be sent, and sent ones waiting for the tail. */
  queue: QueuedWrite[];
  /** Writes the home would not take, kept until a person dismisses them.
   * Rolling an optimistic change back in silence is a lie; leaving the queue
   * stuck behind it is worse. See `flushQueue`. */
  refused: RefusedWrite[];
  /** One sentence about something that could not be done — an undo with no
   * home to ask, a file that cannot be added offline. Cleared on dismissal. */
  notice: string | null;
  lastSeq: number;
  connection: Connection;
  /**
   * **The home's own sentence about a canvas it took down** (operator phase
   * 2), fetched when the refusal arrives and null at every other moment.
   *
   * From the home rather than composed here, and that is deliberate: the date,
   * the reason category and the address to write to are facts about an act
   * this tab did not witness, and a bundle from last month rendering its own
   * version of them would be a second sentence to drift. The close frame
   * carries only the word — a WebSocket close reason is capped at 123 bytes
   * and throws rather than truncating — so the sentence is asked for.
   */
  takenDown: TakedownNotice | null;
  /** The tombstone's notice, when this badge was ended (operator phase 4) —
   * the date, and for an end by the operator the reason and the address. */
  ended: BadgeEnd | null;
  /** The refusal's notice, when this badge proved an address this home refuses
   * (operator phase 6) — the home's sentence, off the 403, so the door reads
   * *This home will not admit …* rather than the bare *will not have you*.
   * Named apart from the refused-writes queue above. */
  refusedHere: RefusalNotice | null;
  /** Remote presence sessions (own tab filtered out). Ephemeral plane. */
  sessions: PresenceSession[];
  /** Chosen identity colors (actor id → hex), from the daemon's actor
   * registry. Only the exceptions are here: everyone else wears the color
   * their id implies. See lib/colors.ts. */
  actorColors: ActorColors;
  /** The name each actor goes by NOW (actor id → name), from the same
   * registry. A comment carries the name its author wore when they wrote it;
   * this is what we show instead. See lib/names.ts. */
  actorNames: ActorNames;
  /** Actors folded into others (`actor.join`, multi-identity phase 5), from
   * the same registry. Names, colours and marks arrive already resolved;
   * this is for the comparisons a name cannot answer — is this comment
   * mine, whom does a new "@Dimitri 2" reach. */
  actorJoins: ActorJoins;
  /**
   * **What THIS MACHINE's disk says about the canvas's backed items** —
   * the derived half of `backingOf` (`docs/projects/workbench/files-on-disk.md`).
   *
   * Never replicated and never persisted: bindings are per-machine, so this
   * is one browser's answer about one daemon's disk and would be a lie
   * anywhere else. `bound: false` is the honest resting state — a hosted
   * canvas, or a machine without the checkout — and is why "no directory
   * here" never reads as "somebody deleted your file".
   */
  backing: { bound: boolean; onDisk: Record<string, string> };
  /** The slash-command menu, from the daemon. Null = not asked yet; the
   * built-ins stand in until it lands (lib/commands.ts). */
  commands: CommandMetadata[] | null;
  /**
   * The rung this tab's admission holds here (#88, widened by the roles
   * ladder), read off the socket's hello. `edit` until the home says
   * otherwise — which is what every home from before the field says by
   * omission. The HOME enforces this; what the rung is for is picking the
   * surface — the deck for `view`, the canvas with its writes hidden for
   * `read`, the editor otherwise — instead of offering gestures that would
   * each come back refused. Compared through `atLeast` in core, never here.
   */
  capability: Capability;
}

/**
 * The synced replica. Mutations never write here directly — components POST
 * ops to the daemon and the change arrives over the WebSocket, applied by the
 * SAME reducer the daemon runs. That shared function is the client half of
 * the isomorphism guarantee.
 */
export const useCanvasStore = create<CanvasStore>(() => ({
  canvasId: null,
  record: null,
  canvas: null,
  confirmed: null,
  past: null,
  queue: [],
  refused: [],
  notice: null,
  lastSeq: 0,
  connection: "connecting",
  takenDown: null,
  ended: null,
  refusedHere: null,
  sessions: [],
  actorColors: {},
  actorNames: {},
  actorJoins: {},
  backing: { bound: false, onDisk: {} },
  commands: null,
  capability: "edit",
}));

// ---- the confirmed state, the queue, and the view over both (phase 10) ----

/**
 * Adopt what the home said, retire everything its history now covers, and
 * re-render.
 *
 * The one door through which the confirmed state ever moves — a snapshot, a
 * resumed tail, or a single broadcast op all arrive here — so there is exactly
 * one place where "the truth advanced" and "the view was rebuilt" happen
 * together, and no path that can do one without the other.
 */
function confirm(state: CanvasState, lastSeq: number, observed?: OpEnvelope): void {
  // An ordered echo proves this write landed even if its HTTP receipt has
  // not supplied a seq yet. Never fold its public intent over its own effect.
  const prevQueue = useCanvasStore.getState().queue;
  const queue = retire(prevQueue, lastSeq).filter((write) => write.opId !== observed?.id);
  for (const write of prevQueue) {
    if (write.stagedBlob && !queue.some((kept) => kept.stagedBlob?.blobHash === write.stagedBlob!.blobHash)) {
      unstageLocalBlob(state.project.id, write.stagedBlob.blobHash);
    }
  }
  const view = foldQueue(state, queue);
  useCanvasStore.setState({
    confirmed: state,
    lastSeq,
    queue,
    record: view?.project ?? state.project,
    canvas: view?.canvas ?? state.canvas,
  });
  persist();
  if (observed) settleWrite(state.project.id, observed.id, { status: "accepted", envelope: observed });
}

type WriteOutcome = { status: "accepted" | "refused"; message?: string; code?: string; envelope?: OpEnvelope };
type WriteReceipt = { status: "accepted" | "refused" | "queued"; message?: string; code?: string; envelope?: OpEnvelope; completion?: Promise<WriteOutcome> };
// Only live requests are retained. An exact authoritative receipt resolves the
// waiter and removes it; queue disappearance alone never means acceptance.
const writeWaiters = new Map<string, (outcome: WriteOutcome) => void>();
function settleWrite(canvasId: string, opId: string, outcome: WriteOutcome): void {
  const key = `${canvasId}:${opId}`;
  const resolve = writeWaiters.get(key);
  writeWaiters.delete(key);
  resolve?.(outcome);
}

/** Re-fold the queue over the confirmed state — after a write is queued,
 * refused, or dropped. */
function render(): void {
  const { confirmed, queue } = useCanvasStore.getState();
  if (!confirmed) return;
  const view = foldQueue(confirmed, queue);
  useCanvasStore.setState({
    record: view?.project ?? confirmed.project,
    canvas: view?.canvas ?? confirmed.canvas,
  });
}

/** Write the replica down. Immediate when there is work in the queue: a
 * queued op is the only copy of a person's gesture in the world. */
function persist(immediate = false): void {
  const { canvasId, confirmed, lastSeq, queue, refused, capability } = useCanvasStore.getState();
  if (!canvasId || !confirmed) return;
  const record: StoredReplica = {
    canvasId,
    project: confirmed.project,
    canvas: confirmed.canvas,
    lastSeq,
    capability,
    migrationRefusals: refused.filter((write) => write.code === "migration-boundary" && write.op),
    queue: queue.map(({ opId, actor, op, at, seq, group, accepted, originGroupMode, stagedBlob }) => ({
      opId,
      actor,
      op,
      at,
      ...(seq !== undefined ? { seq } : {}),
      ...(group !== undefined ? { group } : {}),
      ...(accepted ? { accepted } : {}),
      ...(originGroupMode ? { originGroupMode } : {}),
      ...(stagedBlob ? { stagedBlob } : {}),
    })),
    savedAt: new Date().toISOString(),
  };
  saveReplica(record, immediate || queue.length > 0 || Boolean(record.migrationRefusals?.length));
}

/**
 * **A write with nobody to send it to.** Called from `api.sendOp` through the
 * hook it registers below, once a POST has failed for want of a network.
 *
 * Returns false when the op cannot wait in a queue at all (`queueable` says
 * which and why) — the caller then throws, so the person is told rather than
 * watching a gesture evaporate.
 */
export function queueOfflineWrite(
  canvasId: string | null,
  actor: Actor,
  op: Operation,
  opId: string,
  originGroupMode?: "legacy" | "groups",
  upgradeRequired = false,
): boolean {
  const { canvasId: open, confirmed, queue } = useCanvasStore.getState();
  if (!queueable(canvasId, open) || !confirmed) return false;
  useCanvasStore.setState({
    queue: [...queue, newWrite(opId, actor, op, undefined, originGroupMode)],
    // The socket may still think it is alive — a POST discovers the truth
    // first, because it is the thing that actually asked.
    connection: afterQueueFailure(useCanvasStore.getState().connection),
  });
  render();
  persist();
  if (upgradeRequired) requireClientUpgrade(canvasId!);
  return true;
}

function requireClientUpgrade(canvasId: string): void {
  if (useCanvasStore.getState().canvasId !== canvasId) return;
  stopWatchdog();
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  const doomed = socket;
  socket = null;
  doomed?.close();
  useCanvasStore.setState({ connection: "upgrade-required" });
}

/** Direct API sends capture this before awaiting transport, not after a failure. */
export function queuedWriteOrigin(canvasId: string | null): "legacy" | "groups" | undefined {
  const state = useCanvasStore.getState();
  return canvasId && state.canvasId === canvasId && state.confirmed?.project.id === canvasId ? state.confirmed.project.groupMode ?? "legacy" : undefined;
}

/** A delayed POST cannot replace the home's terminal refusal with a network status. */
function afterQueueFailure(connection: Connection): Connection {
  return connection === "connecting" || connection === "live" || connection === "reconnecting" ? "offline" : connection;
}

/**
 * **The crux, in one function: the queue lands in the home's order BEFORE the
 * tail comes down.**
 *
 * Called by `open()` and awaited before the socket is dialled, which is the
 * entire ordering guarantee. Each write goes up carrying the idempotency key
 * it was minted with, so a write that was already sent — and whose answer was
 * lost with the connection — comes back as the entry it already became rather
 * than as a `duplicate-id` refusal (see `PostOpRequest.opId`). That is what
 * makes it safe to retry the whole queue, which is what makes it safe to have
 * a queue at all.
 *
 * Returns false when the home is still unreachable, so the caller waits
 * instead of opening a socket that would only fail as well.
 *
 * **A refusal is not the end of the queue.** The home may take four of five
 * writes; the fifth is moved to `refused`, its optimistic effect drops out of
 * the view on the next render, and the other four go up regardless. A queue
 * that stopped at the first refusal would strand later work behind a decision
 * that had nothing to do with it.
 */
let flushing: Promise<boolean> | null = null;

function flushQueue(): Promise<boolean> {
  // One flush at a time. Two `open()` calls can race — a retry timer and the
  // browser's `online` event, say — and two concurrent flushes would post the
  // same write twice. The idempotency key makes that harmless rather than
  // duplicating anything, which is exactly the safety net it is for; this
  // keeps it from being needed in the first place.
  if (flushing) return flushing;
  flushing = drainQueue().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function drainQueue(): Promise<boolean> {
  for (;;) {
    const { canvasId, queue } = useCanvasStore.getState();
    if (!canvasId) return true;
    const next = pendingWrites(queue)[0];
    if (!next) return true;
    if (!next.originGroupMode && useCanvasStore.getState().confirmed?.project.groupMigration) {
      refuse(next, new ApiError(409, "This queued change has no recorded originating canvas mode. Review it after conversion and make a new change explicitly.", "migration-boundary"));
      continue;
    }
    try {
      if (next.stagedBlob) {
        await uploadBlob(
          canvasId,
          new Blob([next.stagedBlob.text], { type: next.stagedBlob.mimeType }),
          next.stagedBlob.filename,
        );
      }
      const answer = await postOp(canvasId, next.actor, next.op, next.opId, next.group, next.originGroupMode);
      settleWrite(canvasId, next.opId, { status: "accepted", envelope: answer.envelope });
      // Navigation shares this flush promise. Ignore the old canvas's answer
      // and drain the current queue before its caller is allowed to dial.
      if (useCanvasStore.getState().canvasId !== canvasId || useCanvasStore.getState().confirmed?.project.id !== canvasId) continue;
      // Not removed — marked. It retires when the tail reaches its seq, so the
      // view never rewinds between the answer and the history that carries it.
      const prevQueue = useCanvasStore.getState().queue;
      const nextQueue = retire(
        prevQueue.map((write) =>
          write.opId === next.opId ? { ...write, seq: answer.seq, accepted: answer.envelope } : write,
        ),
        useCanvasStore.getState().lastSeq,
      );
      for (const write of prevQueue) {
        if (write.stagedBlob && !nextQueue.some((kept) => kept.stagedBlob?.blobHash === write.stagedBlob!.blobHash)) {
          unstageLocalBlob(canvasId, write.stagedBlob.blobHash);
        }
      }
      useCanvasStore.setState({ queue: nextQueue });
      render();
      persist();
    } catch (err) {
      if (err instanceof ApiError && err.code === CANVAS_GROUPS_REQUIRED) {
        if (useCanvasStore.getState().canvasId !== canvasId) continue;
        requireClientUpgrade(canvasId);
        return false;
      }
      if (err instanceof ApiError && homeAnswered(err)) settleWrite(canvasId, next.opId, { status: "refused", message: err.message, ...(err.code ? { code: err.code } : {}) });
      if (useCanvasStore.getState().canvasId !== canvasId || useCanvasStore.getState().confirmed?.project.id !== canvasId) continue;
      if (!(err instanceof ApiError)) return false; // the home never answered
      refuse(next, err);
    }
  }
}

/** The home said no to something a person already saw happen. */
function refuse(write: QueuedWrite, err: ApiError): void {
  const { canvasId, queue, refused } = useCanvasStore.getState();
  if (canvasId) {
    settleWrite(canvasId, write.opId, { status: "refused", message: err.message, ...(err.code ? { code: err.code } : {}) });
    // Content-addressed bytes can belong to several writes (identical stickers).
    // Refusing one must not make the others unreadable while still offline.
    if (write.stagedBlob && !queue.some((kept) => kept.opId !== write.opId && kept.stagedBlob?.blobHash === write.stagedBlob!.blobHash)) {
      unstageLocalBlob(canvasId, write.stagedBlob.blobHash);
    }
  }
  useCanvasStore.setState({
    queue: queue.filter((other) => other.opId !== write.opId),
    refused: [
      ...refused,
      {
        opId: write.opId,
        opType: write.op.type,
        message: err.message,
        ...(err.code !== undefined ? { code: err.code } : {}),
        at: Date.now(),
        ...(err.code === "migration-boundary" ? { op: write.op, ...(write.originGroupMode ? { originGroupMode: write.originGroupMode } : {}) } : {}),
      },
    ],
  });
  render();
  persist();
}

/** How many of this tab's changes the home has not confirmed. */
export function unsynced(): number {
  return unsyncedCount(useCanvasStore.getState().queue);
}

/** The person has read the refusals. The changes are already gone from the
 * canvas — this only clears the notice. */
export function dismissRefusals(): void {
  useCanvasStore.setState({ refused: [] });
  persist(true);
}

/** Say something that could not be done, once. */
export function setNotice(notice: string | null): void {
  flashTimer = clearFlash(flashTimer);
  useCanvasStore.setState({ notice });
}

let flashTimer: ReturnType<typeof setTimeout> | null = null;
function clearFlash(timer: ReturnType<typeof setTimeout> | null) {
  if (timer) clearTimeout(timer);
  return null;
}

/**
 * A notice that takes itself away.
 *
 * Every other caller of `setNotice` is reporting a PROBLEM — a file that
 * could not be added, text that could not be read — and a problem waits until
 * somebody has seen it. A confirmation is the opposite: "Copied 2 items" is
 * worth a moment and worth nothing after it, and left in the bar it becomes a
 * message about a failure that never happened, with an ✕ to dismiss.
 *
 * Same bar on purpose, though. It is already `role="status"` and
 * `aria-live="polite"`, which is exactly right for a confirmation and is
 * announced to a screen reader — and its own comment says it exists so a
 * small fact does not become an interruption. What was wrong was only that
 * it stayed.
 *
 * The timer never clears a LATER message: whatever arrives next owns the bar,
 * and this only takes back what it put there.
 */
export function flashNotice(notice: string, ms = 2500): void {
  flashTimer = clearFlash(flashTimer);
  useCanvasStore.setState({ notice });
  flashTimer = setTimeout(() => {
    flashTimer = null;
    if (useCanvasStore.getState().notice === notice) useCanvasStore.setState({ notice: null });
  }, ms);
}

/**
 * **What a roster brings, kept where it has not changed** (cleanup RP-1,
 * 27 Sep 2026).
 *
 * The daemon sends a `presence-roster` up to 25 times a second while anybody's
 * cursor moves, and echoes a person's own beats back to them, so a person alone
 * gets them too. Every one carries the whole actor registry, and it almost
 * never changed — but it arrives through `JSON.parse`, so it is always a new
 * object, and every `ItemView` subscribes to the colours and the names. Taken
 * as given, it re-rendered every card on the canvas, past its `memo`, for
 * every roster. The held map stays whenever the new one is equal key for key;
 * a real recolour, rename or join is a new map as it always was. `sessions`
 * the same: the empty list a person alone is sent back keeps the empty list
 * they had.
 */
function held<T>(now: T, next: T): T {
  return shallow(now, next) ? now : next;
}

function heldRegistry(message: { colors: ActorColors; names: ActorNames; joined?: ActorJoins }): Pick<CanvasStore, "actorColors" | "actorNames" | "actorJoins"> {
  const now = useCanvasStore.getState();
  return {
    actorColors: held(now.actorColors, message.colors),
    actorNames: held(now.actorNames, message.names),
    actorJoins: held(now.actorJoins, message.joined ?? {}),
  };
}

// ---- presence publishing (throttled, trailing-edge) ----

let presenceActor: Actor | null = null;
let selectedText: TextAttention | null = null;
let selectedTextOwner: string | null = null;
let lastCursor: { x: number; y: number } | null = null;
let presenceTimer: ReturnType<typeof setTimeout> | null = null;
let lastFlush = 0;
const PRESENCE_INTERVAL_MS = 33;

export function publishCursor(cursor: { x: number; y: number } | null): void {
  lastCursor = cursor;
  schedulePresenceFlush();
}

/**
 * You became someone else (renamed, or switched identities entirely). The
 * socket stays; the next presence beat carries the new actor and the daemon
 * adopts it, so the facepile, cursor label, and "@" menu on every other
 * screen follow within a frame. Read state is per viewer AND per person, so
 * the new identity reads its own watermarks.
 */
export function setPresenceActor(actor: Actor): void {
  presenceActor = actor;
  const { canvasId, canvas } = useCanvasStore.getState();
  if (canvasId && canvas) syncCanvas(canvasId, canvas, actor.id);
  flushPresence();
}

/** Publish saved-document attention without changing the canvas or its undo history. */
export function publishTextSelection(selection: TextAttention | null, owner: string): void {
  // A canvas preview leaving Read must not clear a newer stage selection.
  if (selection === null && selectedTextOwner !== owner) return;
  selectedTextOwner = selection === null ? null : owner;
  selectedText = selection;
  flushPresence();
}

export function publishSelection(): void {
  schedulePresenceFlush();
}

let drag: PresenceDrag | undefined;
/**
 * **The drag the hand is making, for everyone watching** (groups-by-hand
 * phase 3). Called on every move once a press has become a drag, with the
 * roots it holds and the snapped offset this screen draws; called with
 * nothing when the hand lets go, and the next beat carries no drag. It rides
 * the cursor's throttle, so a drag costs no more messages than the cursor
 * already sends. `from` and the over-fifty box are read once, at the first
 * move, off the canvas as it stood — see `PresenceDrag`.
 */
export function publishDrag(roots?: string[], dx = 0, dy = 0, into?: string | null): void {
  const items = useCanvasStore.getState().canvas?.items;
  const first = roots && items?.[roots[0]!];
  // 50 is core's `LIVE_DRAG_MAX_ROOTS`, written out: importing it pulls the
  // daemon's sanitizer into the first paint with it (694 bytes, measured).
  const big = first && roots.length > 50;
  drag = first ? {
    ...(drag ?? { gesture: newOpId(), roots: big ? [first.id] : roots, from: { x: first.x, y: first.y }, ...(big && { box: unionBox(roots.flatMap((id) => items[id] ?? []))! }) }),
    dx, dy, into,
  } : undefined;
  schedulePresenceFlush();
}

let signalTimer: ReturnType<typeof setTimeout> | null = null;
function resetSignalTimer(ms = CURSOR_SIGNAL_MS): void {
  if (signalTimer) clearTimeout(signalTimer);
  signalTimer = setTimeout(() => {
    signalTimer = null;
    useUiStore.getState().setCursorSignalState({ cursorSignalEditing: false, cursorSignal: null });
    flushPresence();
  }, ms);
}

/** Enter "/" edit mode on your cursor chip; reverts to your username after 20s of inactivity. */
export function startCursorSignal(): void {
  const ui = useUiStore.getState();
  if (ui.activeTool !== "select" || ui.commentMode) ui.setActiveTool("select");
  ui.setCursorSignalState({ cursorSignalEditing: true });
  resetSignalTimer();
}

/** Live-update the temporary cursor signal as you type, resetting the 20s countdown on each keystroke. */
export function setCursorSignalText(raw: string): void {
  const next = cursorSignal(raw);
  useUiStore.getState().setCursorSignalState({ cursorSignal: next });
  resetSignalTimer();
  schedulePresenceFlush();
}

/** Finish typing (Enter / blur): keep a non-empty message on your cursor for 20s, or clean up if blank. */
export function commitCursorSignal(raw: string): void {
  const next = cursorSignal(raw);
  if (!next) {
    clearCursorSignal();
    return;
  }
  useUiStore.getState().setCursorSignalState({ cursorSignalEditing: false, cursorSignal: next });
  resetSignalTimer();
  flushPresence();
}

/** Immediately clean up the cursor signal (Esc) and restore your username. */
export function clearCursorSignal(): void {
  if (signalTimer) {
    clearTimeout(signalTimer);
    signalTimer = null;
  }
  useUiStore.getState().setCursorSignalState({ cursorSignalEditing: false, cursorSignal: null });
  flushPresence();
}

function schedulePresenceFlush(): void {
  if (presenceTimer) return;
  const wait = Math.max(0, PRESENCE_INTERVAL_MS - (Date.now() - lastFlush));
  presenceTimer = setTimeout(flushPresence, wait);
}

function flushPresence(): void {
  presenceTimer = null;
  lastFlush = Date.now();
  if (!presenceActor || !socket || socket.readyState !== WebSocket.OPEN) return;
  const ui = useUiStore.getState();
  const message: ClientMessage = {
    type: "presence",
    sessionId: CLIENT_ID,
    actor: presenceActor,
    cursor: lastCursor,
    selection: ui.selectedItemIds,
    textSelection: selectedText,
    signal: cursorSignal(ui.cursorSignal),
    drag,
  };
  socket.send(JSON.stringify(message));
}

/**
 * **A gesture commit: shown at once, and it stays shown.**
 *
 * Dropping a drag, letting go of a resize, wearing a mark — the op is posted
 * the instant the gesture ends, and the person must see the result now rather
 * than after a round trip. This puts it in the QUEUE as an in-flight write and
 * posts it, which is the only arrangement that keeps it on screen.
 *
 * **The version before this wrote the view directly and did not use the
 * queue.** Its comment argued the case and named the cost — "if somebody
 * ELSE's op lands in the same few milliseconds, `confirm` re-folds the view
 * from the confirmed state and this echo is gone for one frame" — and the
 * argument was right about the mechanism and wrong about the size. The view is
 * recomputed from `confirmed + queue` on EVERY landing, the echo is in
 * neither, and the gap is not a frame: it runs until this op's own entry comes
 * down the socket. So a canvas with a second person on it, or an agent
 * working, rewound the item you had just dropped back to where it came from
 * and then snapped it forward again — the visible flinch that `writequeue.ts`
 * rule 3 exists to prevent, arriving through the one door that was not using
 * the queue.
 *
 * The objection that kept it out of the queue is answered rather than
 * ignored: a write posted a millisecond ago is not "unsynced", and marking it
 * so would be a lie in the other direction. `inflight` is what makes both true
 * at once — folded like every other write, invisible to the unsynced count,
 * never re-posted by a flush, retired by `seq` like the rest.
 */
export async function sendEchoed(
  canvasId: string,
  actor: Actor,
  op: Operation,
  group?: string,
  originGroupMode?: "legacy" | "groups",
  stagedBlob?: StagedBlob,
): Promise<void> {
  await sendEchoedResult(canvasId, actor, op, group, originGroupMode, stagedBlob);
}

/** Forms need the home’s receipt before announcing completion; ordinary gestures keep their existing void contract. */
export async function sendEchoedResult(
  canvasId: string,
  actor: Actor,
  op: Operation,
  /** One gesture, one undo — carried so a flush re-sends the same grouping. */
  group?: string,
  /** Uploads capture this before preparing bytes; a cutover cannot refresh their meaning. */
  capturedOrigin?: "legacy" | "groups",
  /** Offline text blob staged alongside this operation until the queue drains. */
  stagedBlob?: StagedBlob,
): Promise<WriteReceipt> {
  /**
   * **The past does not take writes.** The scrubber is a way of looking, not a
   * branch: there is no operation that means "and from here it went
   * differently", and inventing one is a different and much larger feature
   * than seeing what happened. Refusing at the door rather than in the UI is
   * the difference between a rule and a habit — every path that changes this
   * canvas comes through here, including the ones that have no button.
   */
  const current = useCanvasStore.getState();
  const viewedCanvasId = current.canvasId ?? current.confirmed?.project.id;
  if (current.past && (!viewedCanvasId || viewedCanvasId === canvasId)) {
    flashNotice("this is the canvas as it was — return to now to change it");
    return { status: "refused", message: "Return to now before changing this canvas." };
  }
  const { confirmed } = current;
  const ownsCanvas = () => useCanvasStore.getState().canvasId === canvasId && useCanvasStore.getState().confirmed?.project.id === canvasId;
  // An upload may finish after navigation. Its original canvas still owns
  // the operation; another canvas's queue and optimistic view cannot hold it.
  if (!confirmed || !ownsCanvas()) {
    if (stagedBlob) {
      throw new OfflineError("This drawing could not be saved because its canvas is no longer open while offline.");
    }
    const answer = await sendOp(canvasId, actor, op, group, capturedOrigin);
    return answer ? { status: "accepted", envelope: answer.envelope } : { status: "queued" };
  }
  const opId = newOpId();
  const originGroupMode = capturedOrigin ?? confirmed.project.groupMode ?? "legacy";
  let outcome: WriteOutcome | undefined;
  const completion = new Promise<WriteOutcome>((resolve) => {
    writeWaiters.set(`${canvasId}:${opId}`, (answer) => { outcome = answer; resolve(answer); });
  });
  if (stagedBlob) stageLocalBlob(canvasId, stagedBlob);
  const write: QueuedWrite = {
    ...newWrite(opId, actor, op, group, originGroupMode, stagedBlob),
    inflight: !stagedBlob,
  };
  useCanvasStore.setState({
    queue: [...useCanvasStore.getState().queue, write],
    ...(stagedBlob ? { connection: afterQueueFailure(useCanvasStore.getState().connection) } : {}),
  });
  render();
  persist();
  if (stagedBlob) {
    return { status: "queued", completion };
  }
  try {
    const answer = await postOp(canvasId, actor, op, opId, group, originGroupMode);
    settleWrite(canvasId, opId, { status: "accepted", envelope: answer.envelope });
    if (!ownsCanvas()) return { status: "accepted", envelope: answer.envelope };
    // Marked, not removed — it retires when the tail reaches its seq, so the
    // view never rewinds between the answer and the history that carries it.
    useCanvasStore.setState({
      queue: retire(useCanvasStore
        .getState()
        .queue.map((other) => (other.opId === opId ? { ...other, seq: answer.seq, accepted: answer.envelope } : other)), useCanvasStore.getState().lastSeq),
    });
    render();
    persist();
    return { status: "accepted", envelope: answer.envelope };
  } catch (err) {
    // An ordered echo can beat a failed HTTP response. It already proves
    // acceptance, including the writer's canonical operation.
    if (outcome) return outcome;
    if (err instanceof ApiError && err.code === CANVAS_GROUPS_REQUIRED) {
      if (ownsCanvas()) {
        useCanvasStore.setState({ queue: useCanvasStore.getState().queue.map((other) => other.opId === opId ? { ...other, inflight: false } : other) });
        requireClientUpgrade(canvasId);
        persist();
      }
      return { status: "queued", completion };
    }
    if (err instanceof ApiError && homeAnswered(err)) settleWrite(canvasId, opId, { status: "refused", message: err.message, ...(err.code ? { code: err.code } : {}) });
    if (!ownsCanvas()) {
      if (err instanceof ApiError && homeAnswered(err)) return { status: "refused", message: err.message, ...(err.code ? { code: err.code } : {}) };
      // The original queue was persisted before navigation. Its stable opId
      // can retry there; never mark the newly opened canvas offline for it.
      return { status: "queued", completion };
    }
    if (err instanceof ApiError && homeAnswered(err)) {
      // The home said no to something the person already saw happen.
      refuse(write, err);
      render();
      persist();
      return { status: "refused", message: err.message, ...(err.code ? { code: err.code } : {}) };
    }
    // The home never answered. It stops being in-flight and starts being
    // work this tab is holding — which is the moment "not synced" is true.
    useCanvasStore.setState({
      queue: useCanvasStore
        .getState()
        .queue.map((other) => (other.opId === opId ? { ...other, inflight: false } : other)),
      connection: afterQueueFailure(useCanvasStore.getState().connection),
    });
    render();
    persist();
    return { status: "queued", completion };
  }
}

/**
 * Fold an op into the VIEW only, sending nothing.
 *
 * The one caller is the arrow-key nudge, and it is the one gesture that
 * cannot use `sendEchoed`: it re-echoes an absolute position on every
 * keypress and posts once when the keys stop, so that a held arrow is one op
 * and one undo step rather than thirty. Its exposure to the rewind above is
 * bounded by that flush (a third of a second) and self-corrects on the next
 * press; the commit it finally makes goes through `sendEchoed` like every
 * other.
 */
/**
 * Ask this machine's daemon what its disk says about the canvas's backed
 * items — `getBacking` has the route, and why nothing polls for it.
 */
export async function loadBacking(canvasId: string): Promise<void> {
  try {
    const backing = await getBacking(canvasId);
    // Only if this is still the canvas we are on: a fast flip between two
    // canvases would otherwise leave one machine's answer on the other.
    if (useCanvasStore.getState().canvasId === canvasId) useCanvasStore.setState({ backing });
  } catch {
    // Staying silent is right for every refusal this route makes: a hosted
    // canvas, a machine with no checkout, a daemon that did not answer are
    // all `bound: false`, which is already the resting state.
    //
    // One refusal was NOT that, and this is where it was swallowed. A 401 —
    // one cleared cookie — landed on the resting state and stayed there, so a
    // canvas opened with a checkout right underneath it showed every backed
    // item as `unbound` — and `unbound` is the one state where the Save
    // button does not render at all, so the failure removed the very control
    // that would have shown it. `getBacking` goes to the door and comes back
    // before it gets here.
  }
}

export function applyLocalEcho(op: Operation, actor: Actor): void {
  const { record: project, canvas } = useCanvasStore.getState();
  if (!project || !canvas) return;
  try {
    const next = applyOperation(
      { project, canvas },
      { id: "op_local", canvasId: project.id, actor, ts: new Date().toISOString(), op },
    );
    if (next) useCanvasStore.setState({ record: next.project, canvas: next.canvas });
  } catch {
    // Validation failed locally (state raced ahead) — let the server decide.
  }
}

/** Someone else's comment landing is the one op worth interrupting for. */
function announceComment(envelope: OpEnvelope): void {
  const { op, actor } = envelope;
  if (op.type !== "thread.create" && op.type !== "thread.reply") return;
  if (actor.id === presenceActor?.id) return;
  // Landing in the main thread while its panel is open: you're looking right
  // at it — no toast, the watermark moves instead (same rule as open popovers).
  const thread = useCanvasStore.getState().canvas?.threads[op.threadId];
  if (thread?.main && useUiStore.getState().mainPanelOpen) {
    markRead(op.threadId);
    return;
  }
  noticeComment({
    id: op.comment.id,
    threadId: op.threadId,
    author: actor,
    body: op.comment.body,
    at: Date.now(),
  });
}

let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let currentProjectId: string | null = null;

/**
 * `actor: null` is the VIEWER's connection (#88): the socket opens and the
 * canvas streams, but there is nobody to announce — `flushPresence` already
 * declines to beat without an actor, so a viewer casts no cursor and takes no
 * seat in the roster. The home drops a view socket's beats anyway; null here
 * is the client not asserting what its admission cannot carry.
 */
export function connectToCanvas(canvasId: string, actor: Actor | null): void {
  disconnect();
  currentProjectId = canvasId;
  presenceActor = actor;
  useCanvasStore.setState({
    canvasId,
    record: null,
    canvas: null,
    confirmed: null,
    // A past belongs to the canvas it is a past OF. Carrying one across would
    // render last Tuesday's items over a canvas that never had them.
    past: null,
    queue: [],
    refused: [],
    notice: null,
    lastSeq: 0,
    connection: "connecting",
    // A takedown belongs to the canvas it happened to (operator phase 2);
    // carrying one across would tell a person a canvas they just opened had
    // been taken down.
    takenDown: null,
    ended: null,
    refusedHere: null,
    sessions: [],
    // Edit until THIS canvas's hello says otherwise: the flag is per
    // admission, and carrying a previous canvas's "view" across would dress
    // an editor in the viewer face until the socket answered.
    capability: "edit",
  });
  void restoreThenOpen(canvasId);
}

/**
 * **What this browser already holds, before it asks for anything** (phase 10).
 *
 * The disk read goes first and the socket waits for it — a handful of
 * milliseconds on a hit, less on a miss — and that ordering is the whole
 * feature. A tab that dialled first would present `since=0`, be handed a
 * snapshot it did not need, and (offline) show a blank canvas over a perfectly
 * good replica sitting in IndexedDB. Presenting the cursor is only possible
 * once the state that cursor is a claim about has been loaded, which is
 * exactly `HomeLink.localSeq`'s reasoning from the daemon's end: *"a cursor
 * has to be a fact."*
 */
async function restoreThenOpen(canvasId: string): Promise<void> {
  const stored = await loadReplica(canvasId);
  if (currentProjectId !== canvasId) return; // navigated away mid-read
  if (stored && useCanvasStore.getState().confirmed === null) {
    const confirmed = { project: stored.project, canvas: stored.canvas };
    // `adopt`: a stored write cannot still be this tab's in-flight post — the
    // tab that posted it is gone. They become ordinary pending work and go up
    // again, which the idempotency key makes free if they already landed.
    const queue = adopt(stored.queue as QueuedWrite[]).map((write) => write.originGroupMode || stored.project.groupMigration ? write : { ...write, originGroupMode: stored.project.groupMode ?? "legacy" as const });
    for (const write of queue) {
      if (write.stagedBlob) stageLocalBlob(canvasId, write.stagedBlob);
    }
    const view = foldQueue(confirmed, queue);
    useCanvasStore.setState({
      confirmed,
      queue,
      refused: (stored.migrationRefusals ?? []).filter((write) => write.code === "migration-boundary" && write.op),
      lastSeq: stored.lastSeq,
      record: view?.project ?? confirmed.project,
      canvas: view?.canvas ?? confirmed.canvas,
      ...(stored.capability ? { capability: stored.capability } : {}),
    });
    syncCanvas(canvasId, view?.canvas ?? confirmed.canvas, presenceActor?.id);
  }
  void open(canvasId);
}

/**
 * **Stand at a moment.** The fold is core's `at`, run by the caller — this
 * only holds the answer, because the store is not where a reduce belongs and
 * because the CLI's `isocan at` calls the identical function with the
 * identical log.
 */
export function enterPast(seq: number, canvas: CanvasContents): void {
  useCanvasStore.setState({ past: { seq, canvas } });
}

/** Back to now. The live replica was never touched, so there is nothing to
 * restore — the view simply stops preferring the past. */
export function leavePast(): void {
  useCanvasStore.setState({ past: null });
}

export function disconnect(): void {
  selectedText = null;
  selectedTextOwner = null;
  currentProjectId = null;
  stopWatchdog();
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  backoffMs = RECONNECT_MIN_MS;
  failedDials = 0;
  // Whatever is sitting on the replica's debounce goes down now: leaving a
  // canvas is exactly the moment the last few ops would otherwise be lost.
  flushReplicaWrites();
  // Null the module ref BEFORE closing: the doomed socket's async onclose
  // must see itself as stale and stay silent.
  const doomed = socket;
  socket = null;
  doomed?.close();
}

function wsUrl(canvasId: string, since: number): string {
  // In dev the page is served by Vite but the daemon owns /ws — connect
  // straight to the daemon. Proxying WebSockets through Vite added a flaky
  // hop that spammed "ws proxy error: write EPIPE" whenever either end tore
  // down mid-write (tsx watch restarts, tab closes, socket replacement).
  //
  // `location.hostname`, not a literal `127.0.0.1`: cookies are scoped by
  // HOST and ignore port, so a badge cookie stored for `localhost` (where
  // Vite serves the page) is happily sent to `localhost:4441` — and not at
  // all to `127.0.0.1`, which is a different host. Hardcoding the literal
  // meant the dev handshake arrived badge-less the moment the upgrade
  // started asking for one.
  const devPort = import.meta.env.DEV ? (import.meta.env.VITE_ISOCAN_PORT ?? "4441") : null;
  const host = devPort ? `${location.hostname}:${devPort}` : location.host;
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  // `since=0` is "no cursor" on the wire and the daemon reads it as such, so
  // a fresh connect says the same thing whether it says it or stays silent.
  return `${protocol}//${host}/ws?canvasId=${canvasId}&since=${since}&${CLIENT_FEATURES_PARAM}=${CURRENT_CLIENT_FEATURES}`;
}

/**
 * The cursor to reconnect with: the last seq this tab actually holds, or 0
 * when it holds nothing for this canvas.
 *
 * Both halves of the guard matter. `canvasId` must match, because a store
 * still carrying the last canvas's `lastSeq` would ask a DIFFERENT canvas for
 * a tail from a seq that means nothing there — the home would happily serve
 * one, and the tab would apply another canvas's ops to this one's state.
 * `record`/`canvas` must both be present, because a cursor is a claim to hold
 * the state that seq describes; without the state the seq is a number about
 * nothing, and only a snapshot is an answer.
 *
 * **Phase 10 moved the second half from the view to the CONFIRMED state**, and
 * the distinction is the phase in miniature: `lastSeq` describes what the home
 * said, so the state it is a claim about is the state the home said it. The
 * view has this tab's un-landed guesses folded in and is a claim about
 * nothing anybody else can check.
 */
function resumeCursor(canvasId: string): number {
  const { canvasId: held, confirmed, lastSeq } = useCanvasStore.getState();
  return held === canvasId && confirmed ? lastSeq : 0;
}

/** Between reconnect attempts, growing while the home stays away. The daemon's
 * `HomeLink` reconnects on exactly this shape (`RECONNECT_MIN_MS` /
 * `RECONNECT_MAX_MS`) for exactly this reason — fast enough that a dropped
 * socket is invisible to a person, backing off far enough that a home that is
 * down is not hammered by every replica on the internet at once. Before phase
 * 10 this was a flat 800ms, which was fine for a blip and wrong for a laptop
 * that has been shut for an hour. */
/**
 * **How long silence is allowed to mean nothing.**
 *
 * The home beats every 25s (`server/ws.ts`). Two missed beats plus a little
 * slack is the point at which silence stops being quiet and starts being
 * suspicious — long enough that an ordinary hiccup or a throttled background
 * tab does not cause a reconnect, short enough that a person does not sit in
 * front of a stale canvas wondering why nobody is answering.
 */
const SILENCE_MS = 70_000;
/** Checked often enough that the worst case is `SILENCE_MS` plus this. */
const WATCHDOG_EVERY_MS = 15_000;
let lastHeard = 0;
let watchdog: ReturnType<typeof setInterval> | null = null;

/**
 * **The bug this exists for: every recovery here is reactive, and a socket
 * that dies silently delivers no events at all.**
 *
 * `onclose` reconnects — but a half-open connection never closes. The seq-gap
 * check resyncs — but it only runs when a message arrives. The `online` event
 * dials — but it fires for the network, not for this socket. So a lid closing,
 * a wifi-to-cellular hop or a proxy reaping an idle connection left the tab
 * reporting `live`, showing a canvas that had stopped updating, with a reload
 * as the only way out. Reported exactly that way.
 *
 * Detection is the only missing piece: the recovery path underneath is
 * already correct and already resumes from a cursor. So this watches the one
 * thing a dead socket cannot fake — messages arriving — and when they stop,
 * closes the socket, which hands the existing reconnect everything it needs.
 *
 * `terminate` is not available to a browser, and `close()` on a half-open
 * socket can hang waiting for a handshake reply that will never come, so the
 * ref is dropped FIRST: `stale()` then makes the doomed socket's late events
 * no-ops, and `retryLater` is called directly rather than waiting for an
 * `onclose` that may not arrive.
 */
function heard(): void {
  lastHeard = Date.now();
}

function startWatchdog(canvasId: string): void {
  stopWatchdog();
  heard();
  watchdog = setInterval(() => {
    if (currentProjectId !== canvasId || !socket) return;
    if (Date.now() - lastHeard < SILENCE_MS) return;
    const doomed = socket;
    socket = null;
    try {
      doomed.close();
    } catch {
      // A socket too far gone to close is exactly the case this is for.
    }
    useCanvasStore.setState({ connection: "reconnecting" });
    retryLater(canvasId);
  }, WATCHDOG_EVERY_MS);
  watchdog.unref?.();
}

function stopWatchdog(): void {
  if (watchdog) clearInterval(watchdog);
  watchdog = null;
}

/**
 * **Come back to the tab and find out immediately**, rather than waiting out
 * a silence window.
 *
 * Waking from sleep is the single most likely way to arrive at a dead socket,
 * and it is also the moment somebody is looking. A browser throttles timers in
 * a hidden tab, so the watchdog above may not have run for the whole nap; this
 * asks the question the instant the tab is visible again.
 *
 * It does NOT assume the socket is dead — a tab switched away for ten seconds
 * usually comes back to a perfectly good connection. It only re-arms the
 * clock, so a connection that is fine proves it with the next beat and one
 * that is not is closed a beat later instead of never.
 */
function wokeUp(): void {
  if (!currentProjectId) return;
  if (!socket) {
    // Nothing is holding the connection: dial now instead of serving out a
    // backoff that may have been ticking since before the lid closed.
    backoffMs = RECONNECT_MIN_MS;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = null;
    void open(currentProjectId);
    return;
  }
  // Give the connection one beat to prove itself, then let the watchdog rule.
  lastHeard = Date.now() - (SILENCE_MS - 30_000);
}

const RECONNECT_MIN_MS = 800;
const RECONNECT_MAX_MS = 10_000;
let backoffMs = RECONNECT_MIN_MS;

/**
 * Which build of the home this tab last heard from — the hello and the beat
 * both carry it (#85). Kept so a change can be SAID: a rollout moves a tab
 * from one instance to another, and when a freeze is reported the one fact
 * that settles whether it was that shape is which revision the tab was on
 * and when it changed. Absent from a home too old to say.
 */
let homeRevision: string | null = null;
function noteRevision(revision: string | undefined): void {
  if (revision === undefined || revision === homeRevision) return;
  if (homeRevision !== null) {
    console.info(`isocan: the home now answers from build ${revision} (was ${homeRevision})`);
  }
  homeRevision = revision;
}
/** For the debugging hand that asks: `isocan`'s tab-side counterpart to
 * `/healthz`'s commit. */
export function currentHomeRevision(): string | null {
  return homeRevision;
}

/**
 * Dials that closed without the home ever saying hello.
 *
 * The difference between "hold on" and "keep going, your work is being kept",
 * and there is no other way to tell: a socket that never connected and a
 * socket that dropped both arrive as `onclose` with 1006. A dial that got a
 * `snapshot` or a `resumed` resets this; two in a row that got nothing means
 * the home is not there. Two rather than one so an ordinary blip — which
 * reconnects on the next try — never flashes the word offline at anybody.
 *
 * Measured, not reasoned: with the daemon stopped and nothing queued, a tab
 * restored from its own replica sat on "reconnecting" indefinitely. Truthful
 * about the socket, and the wrong thing to tell a person looking at a
 * perfectly good canvas they are about to write to.
 */
let failedDials = 0;
const OFFLINE_AFTER_FAILED_DIALS = 2;

/**
 * **Flush, then dial.** The one ordering the phase is about.
 *
 * Queued ops go up first and are ordered by the home; only then is the socket
 * opened with the cursor this tab confirmedly holds, so the tail it streams is
 * computed AFTER those ops landed and carries them in the home's order.
 * Opening first and flushing after would apply a tail computed before this
 * tab's work existed, and then fold that work on top of it — which looks
 * right, converges wrong, and is exactly what the second browser profile in
 * the Proof is there to catch.
 *
 * If the flush cannot reach the home there is no point dialling: stay offline
 * and try the whole gesture again after the backoff.
 */
async function open(canvasId: string): Promise<void> {
  if (currentProjectId !== canvasId || socket || useCanvasStore.getState().connection === "upgrade-required") return;
  if (!(await flushQueue())) {
    if (currentProjectId !== canvasId) return;
    if (useCanvasStore.getState().connection === "upgrade-required") return;
    useCanvasStore.setState({ connection: "offline" });
    return retryLater(canvasId);
  }
  if (currentProjectId !== canvasId || socket) return;
  openSocket(canvasId);
}

function retryLater(canvasId: string): void {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  const wait = backoffMs;
  backoffMs = Math.min(backoffMs * 2, RECONNECT_MAX_MS);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (currentProjectId === canvasId && socket === null) void open(canvasId);
  }, wait);
}

function openSocket(canvasId: string): void {
  const ws = new WebSocket(wsUrl(canvasId, resumeCursor(canvasId)));
  startWatchdog(canvasId);
  socket = ws;
  /**
   * While a resumed tail is streaming, this is the seq it ends at.
   *
   * The tail is delivery, not arrival — Scene 4's lid-close beat is explicit
   * that reopening at 9pm shows unread badges and a dimmed face-with-a-count,
   * and that "no toast queue replays". Unread badges are computed from the
   * canvas state against local watermarks, so they survive this suppression
   * untouched; toasts are for arrival-while-here, and every comment in this
   * tail arrived while this tab was away. Without the flag, switching the
   * reconnect from a snapshot to a resume would have turned a two-minute
   * network blip into a burst of toasts for comments the tab had never shown.
   */
  let replayThrough = 0;
  /** Did this socket ever get a hello? A dial that did not is a home that is
   * not answering, not a connection that dropped — see `failedDials`. */
  let greeted = false;
  // Events from any socket that is no longer THE socket are ignored. Without
  // this, StrictMode's double-mount let a superseded socket's late onclose
  // schedule a reconnect and leave TWO live sockets — every broadcast then
  // processed twice, tripping the seq-gap check and flapping "reconnecting".
  const stale = () => socket !== ws || currentProjectId !== canvasId;
  /** The cursor this socket was on when a beat last said it was behind, or
   *  null when it was level. Two beats at the same cursor is a stall; one is
   *  an op in flight. See the heartbeat branch below. */
  let behindAt: number | null = null;

  ws.onmessage = (event) => {
    if (stale()) return;
    // ANY message is proof of life, heartbeat or not — the beat exists for
    // quiet canvases, and a busy one proves itself with its own traffic.
    heard();
    const message = JSON.parse(event.data as string) as ServerMessage;
    if (message.type === "heartbeat") {
      noteRevision(message.revision);
      /**
       * **The beat proves the socket; the TIP proves the subscription** (#85).
       *
       * Reported: two agents working, the tab saying "live", the canvas not
       * moving, and a reload showing everything already there. The silence
       * watchdog could not see it because `heard()` above fires on any
       * message — so a connection still delivering beats while its op
       * broadcasts had stopped reset the watchdog on every beat, forever. The
       * one shape it was blind to is the one that happened.
       *
       * So the beat now says how far the canvas has got, and a tab that finds
       * itself behind hands the problem to the recovery it already has:
       * `close()`, which reconnects and resumes from the cursor. No new
       * repair path, and it is indifferent to WHY the broadcasts stopped —
       * which matters, because that is still unknown.
       *
       * **Two beats, not one**, and that is not timidity: an op broadcast in
       * flight when a beat is produced makes the tab momentarily and
       * correctly behind, and closing on that would churn the socket on every
       * busy canvas. Waiting for a second beat where the cursor has not moved
       * tells "catching up" apart from "stopped" exactly. Costs up to 50s to
       * heal a freeze that used to need a reload and never healed at all.
       */
      if (message.canvasId === canvasId && typeof message.tip === "number") {
        const here = useCanvasStore.getState().lastSeq;
        const behind = message.tip > here;
        if (behind && behindAt === here) {
          behindAt = null;
          ws.close();
          return;
        }
        behindAt = behind ? here : null;
      }
      return;
    }
    if (message.type === "snapshot") {
      noteRevision(message.revision);
      backoffMs = RECONNECT_MIN_MS;
      failedDials = 0;
      greeted = true;
      useCanvasStore.setState({
        connection: "live",
        ...heldRegistry(message),
        capability: message.capability ?? "edit",
      });
      // Through `confirm`, like every other move of the truth: the snapshot IS
      // the home's state at `lastSeq`, and anything this tab has queued past it
      // is re-folded on top rather than thrown away. A tab that came back to a
      // home that could not serve its tail must not lose the four things it
      // drew on a plane.
      confirm({ project: message.project, canvas: message.canvas }, message.lastSeq);
      const view = useCanvasStore.getState().canvas!;
      syncCanvas(canvasId, view, presenceActor?.id);
      // Announce this tab's presence immediately so it shows up in rosters
      // (and `isocan who`) even before the mouse moves.
      schedulePresenceFlush();
    } else if (message.type === "resumed") {
      // The other answer to the same question, and deliberately NOT a place
      // that touches `record`/`canvas`: the whole point of resuming is that
      // this tab keeps the state it already has and the tail is applied ON
      // TOP of it. Clearing them here — the way a fresh connect does — would
      // unmount the canvas for as long as the tail took to arrive.
      replayThrough = message.lastSeq;
      noteRevision(message.revision);
      backoffMs = RECONNECT_MIN_MS;
      failedDials = 0;
      greeted = true;
      useCanvasStore.setState({
        connection: "live",
        ...heldRegistry(message),
        capability: message.capability ?? "edit",
      });
      schedulePresenceFlush();
    } else if (message.type === "presence-roster") {
      const others = message.sessions.filter((session) => session.sessionId !== CLIENT_ID);
      const prev = useCanvasStore.getState();
      const nextSessions = held(prev.sessions, others);
      const reg = heldRegistry(message);
      if (
        nextSessions !== prev.sessions ||
        reg.actorColors !== prev.actorColors ||
        reg.actorNames !== prev.actorNames ||
        reg.actorJoins !== prev.actorJoins
      ) {
        useCanvasStore.setState({
          sessions: nextSessions,
          ...reg,
        });
      }
      // Somebody is dragging: the viewer that draws it, fetched the first time.
      if (others.some((session) => session.drag)) void import("../lib/livedrag.ts");
    } else if (message.type === "op-applied") {
      // **The tail is applied to the CONFIRMED state, never to the view.**
      // Phase 10's one-line change with the whole phase in it: the view has
      // this tab's un-landed work folded into it, and applying the home's
      // history on top of a guess is how two replicas end up disagreeing about
      // a canvas neither of them can tell is wrong. `confirm` re-folds the
      // queue afterwards, so what a person sees is still their work over the
      // home's order — which is the only arrangement that converges.
      const { confirmed, lastSeq } = useCanvasStore.getState();
      if (!confirmed) return;
      if (message.entry.seq !== lastSeq + 1) {
        // Gap — simplest correct policy: resync via a fresh snapshot.
        ws.close();
        return;
      }
      let next: CanvasState | null;
      try {
        next = applyOperation(confirmed, message.entry.envelope);
      } catch {
        // An op this build cannot apply — a tab left open across a daemon
        // upgrade. Same policy as a gap: resync from a server snapshot.
        ws.close();
        return;
      }
      if (next === null) return; // project.delete arrives as canvas-deleted too
      confirm(next, message.entry.seq, message.entry.envelope);
      if (message.entry.seq > replayThrough) announceComment(message.entry.envelope);
    } else if (message.type === "standing") {
      // This connection's rung moved under it (roles journey 2 step 1): the
      // page re-picks its surface off `capability`, and nothing reloads —
      // the socket is the same one, and what changed is what it may do.
      useCanvasStore.setState({ capability: message.capability });
    } else if (message.type === "canvas-deleted") {
      useCanvasStore.setState({ connection: "gone" });
      // A replica of a canvas that no longer exists is how a tab shows a
      // person work nobody else can see.
      void forgetReplica(canvasId);
      disconnect();
    }
  };

  ws.onclose = (event) => {
    if (stale()) return; // superseded or deliberately disconnected
    socket = null;
    if (event.code === WS_STALE_CLIENT) {
      requireClientUpgrade(canvasId);
      return;
    }
    // "Reconnecting" is what a blip is; "offline" is what a tab that has work
    // to keep is. The queue decides, not `navigator.onLine` — which is true
    // behind a captive portal and true when the home itself is down, and this
    // phase's Proof is actuated by stopping the home.
    if (!greeted) failedDials += 1;
    useCanvasStore.setState({
      connection:
        unsynced() > 0 ||
        failedDials >= OFFLINE_AFTER_FAILED_DIALS ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
          ? "offline"
          : "reconnecting",
    });
    // The home refused the handshake for want of a badge. A browser cannot
    // set headers on a WS handshake, so the cookie is the only carrier here:
    // go to the door and come straight back rather than waiting out the
    // ordinary backoff.
    // The door's two final answers. Neither is retried: a badge that is not
    // admitted would be refused identically forever, and a canvas that is not
    // here does not appear because somebody asked twice.
    if (event.code === WS_NOT_ADMITTED || event.code === WS_NO_CANVAS) {
      useCanvasStore.setState({
        connection:
          event.code === WS_NO_CANVAS
            ? "absent"
            : // The reason is the one word that says this badge was inside
              // and was put out, and it earns the other sentence.
              event.reason === WITHDRAWN
                ? "withdrawn"
                : // **And the one that says the HOME stopped serving it**
                  // (operator phase 2). Note what is NOT done here: the
                  // replica is not forgotten. `canvas-deleted` above calls
                  // `forgetReplica`, because a delete means *forget your
                  // copy*; a takedown means *this home has stopped serving
                  // it*, and erasing the tab's replica on one would be the
                  // operator reaching into somebody's browser.
                  event.reason === TAKEN_DOWN
                  ? "taken-down"
                  : // **And the one that says THIS BADGE was ended** (operator
                    // phase 4). Not `withdrawn`: nobody removed this person
                    // from a canvas. The sentence is asked for below.
                    event.reason === ENDED
                    ? "ended"
                    : // **And the one that says the OPERATOR refuses the address
                      // this badge proved** (operator phase 6). Its own state,
                      // not `refused` (a link that is off): the badge was never
                      // inside, and the home's sentence names the address and
                      // who to write to. Asked for below.
                      event.reason === REFUSED
                      ? "refused-here"
                      : "refused",
      });
      /**
       * **The tombstone's sentence, off the 401** (operator phase 4). Asked
       * for FIRST, before `disconnect()` and before anything else on this page
       * can make a request through `request` — which would knock on the door
       * on that 401 and replace the cookie, after which the home has nothing
       * to say about the badge that was ended. The same store-canvas guard
       * as the takedown's, for the same measured reason.
       */
      if (event.reason === ENDED) {
        void fetchEnded().then((ended) => {
          if (ended && useCanvasStore.getState().canvasId === canvasId) {
            useCanvasStore.setState({ ended });
          }
        });
      }
      // The sentence, from the home. Fire-and-forget: a home that cannot
      // answer leaves the page saying the short version, which is still true.
      if (event.reason === TAKEN_DOWN) {
        /**
         * **The guard is the STORE's canvas, not `currentProjectId`** — and
         * the difference is a bug this had, found by opening the page rather
         * than by reading it.
         *
         * `disconnect()` two lines below nulls `currentProjectId`
         * synchronously, so a guard on it was false by the time the fetch
         * came back: the request was made, answered 200, and the sentence was
         * dropped on the floor. The page rendered its fallback and looked
         * perfectly reasonable, which is exactly the kind of wrong that a
         * source-reading test cannot see. The store's `canvasId` is what the
         * page is actually rendering, and it is what must still match.
         */
        void fetchTakedown(canvasId).then((takenDown) => {
          if (takenDown && useCanvasStore.getState().canvasId === canvasId) {
            useCanvasStore.setState({ takenDown });
          }
        });
      }
      // The refusal's sentence, off the 403 (operator phase 6). Fire-and-forget
      // with the store-canvas guard, exactly as the takedown's — a home that
      // will not answer leaves the door saying the short version.
      if (event.reason === REFUSED) {
        void fetchRefused(canvasId).then((refusedHere) => {
          if (refusedHere && useCanvasStore.getState().canvasId === canvasId) {
            useCanvasStore.setState({ refusedHere });
          }
        });
      }
      disconnect();
      return;
    }
    if (event.code === WS_NO_BADGE) {
      void knockOnDoor().then(() => {
        if (currentProjectId === canvasId && socket === null) void open(canvasId);
      });
      return;
    }
    // The home's instance found itself behind its store and hung up so this
    // tab redials — through the load balancer, to the instance that is
    // current (#85). Nothing failed on this side, so no backoff: dial now,
    // and resume from the cursor as any reconnect does.
    if (event.code === WS_BEHIND) {
      backoffMs = RECONNECT_MIN_MS;
      failedDials = 0;
      useCanvasStore.setState({ connection: "reconnecting" });
      void open(canvasId);
      return;
    }
    retryLater(canvasId);
  };
}

/**
 * The browser saying the network came back — worth acting on immediately.
 *
 * A hint rather than a truth (it is true behind a captive portal, and it says
 * nothing about whether the HOME is up), so it only shortens the wait: it
 * cancels the backoff and dials now, and the ordinary retry loop is still what
 * gets there in the end. Registered once, at module load, because a tab can be
 * anywhere in the app when the wifi comes back.
 */
if (typeof window !== "undefined") {
  /**
   * It used to return early when `socket` was truthy, and that was the bug in
   * miniature: **the network coming back is the strongest hint available that
   * the socket you are holding is the one that died while it was away.** A
   * dead socket object is still an object, so the guard skipped exactly the
   * case worth acting on. `wokeUp` handles both — dial if nothing is holding
   * the connection, otherwise make the one we have prove itself.
   */
  window.addEventListener("online", () => {
    backoffMs = RECONNECT_MIN_MS;
    wokeUp();
  });
  // The last reliable moment a tab gets. `unload` is not one, and a laptop
  // lid closing on four queued ops is precisely the scene.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") return flushReplicaWrites();
    // And the FIRST reliable moment it gets back, which had no handler at all.
    // Coming back to the tab is when somebody is looking, and waking from
    // sleep is the likeliest way to arrive holding a socket that has died.
    wokeUp();
  });
  // A laptop waking does not always change visibility — the tab can be the
  // one that was in front the whole time — and it does not always fire
  // `online` either. `pageshow` covers the restore, including bfcache.
  window.addEventListener("pageshow", () => wokeUp());
}
