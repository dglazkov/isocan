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

import { createPortal } from "react-dom";
import { useTextAnchorStore } from "../stores/textAnchorStore.ts";
import { lazy, memo, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { Actor, CanvasContents, CommentThread, Item, NewComment, PresenceSession } from "@isocan/core";
import {
  collectItemRefCandidates,
  extractItemRefs,
  extractMentions,
  newCommentId,
  itemThread, atCorner, faceMark } from "@isocan/core";

import { sendEchoed, useCanvasStore } from "../stores/canvasStore.ts";
import { useUiStore } from "../stores/uiStore.ts";
import { useGestureStore } from "../stores/gestureStore.ts";
import { useViewportStore } from "../stores/viewportStore.ts";
import { threadWorldPos, worldToScreen } from "../lib/viewport.ts";
import { actorColorIn, useActorColors } from "../lib/colors.ts";
import { mentionRoster } from "../lib/mentions.ts";
import { pastSlop } from "../lib/gesture.ts";
import { useCanEdit } from "../lib/capability.ts";
import { unreadCount, useUnreadStore } from "../stores/unreadStore.ts";
import { actorNameIn, useActorNames } from "../lib/names.ts";
import { liveActorIds } from "../lib/presence.ts";
import { useActorMarks } from "../lib/marks.ts";
/**
 * **The open thread and the composer arrive with the first one opened**
 * (14 Oct 2026) — `CommentPopovers.tsx` says why. Fetched once the canvas
 * has painted (the effect in `CommentLayer`), never before it.
 */
const popovers = () => import("./CommentPopovers.tsx");
const ThreadPopover = lazy(() => popovers().then((m) => ({ default: m.ThreadPopover })));
const ComposePopover = lazy(() => popovers().then((m) => ({ default: m.ComposePopover })));

/** Comment payload with @Name mentions and #Title item references resolved
 * against what's visible on the canvas — actors in the state plus the live
 * presence roster (labels too), and the live items. Resolved at send time
 * from the store, so the rosters are never stale. */
export function makeComment(body: string): NewComment {
  const { canvas, sessions } = useCanvasStore.getState();
  const { actorNames, actorJoins } = useCanvasStore.getState();
  const mentions = extractMentions(
    body,
    mentionRoster(canvas, sessions, undefined, actorNames, actorJoins).candidates,
  );
  const items = canvas ? extractItemRefs(body, collectItemRefCandidates(canvas)) : [];
  return {
    id: newCommentId(),
    body,
    ...(mentions.length > 0 ? { mentions } : {}),
    ...(items.length > 0 ? { items } : {}),
  };
}

/**
 * Pins and popovers render in SCREEN space (constant size at any zoom),
 * positioned from world coordinates via the viewport transform. Anchored
 * threads store an offset from their item's origin, so pins follow drags.
 */
import { usePresentation } from "../lib/canvasPresentation.ts";
import { presentedOffset } from "../lib/presentation.ts";

const liveActorSetCache = new WeakMap<PresenceSession[], Set<string>>();
function cachedLiveActorIds(sessions: PresenceSession[]): Set<string> {
  let set = liveActorSetCache.get(sessions);
  if (!set) {
    set = liveActorIds(sessions);
    liveActorSetCache.set(sessions, set);
  }
  return set;
}

/** Subscribes to `viewport` ONLY while a thread popover is actually open. */
function OpenThreadPopover({
  thread,
  world,
  canvasId,
  actor,
}: {
  thread: CommentThread;
  world: { x: number; y: number };
  canvasId: string;
  actor: Actor;
}) {
  const viewport = useViewportStore((s) => s.viewport);
  return (
    <ThreadPopover
      thread={thread}
      screen={worldToScreen(viewport, world.x, world.y)}
      canvasId={canvasId}
      actor={actor}
    />
  );
}

export function CommentLayer({ canvasId, actor }: { canvasId: string; actor: Actor }) {
  const canvas = useCanvasStore((s) => s.past?.canvas ?? s.canvas);
  const gesture = useGestureStore((s) => s.drag ?? s.groupPreview);
  const openThreadId = useUiStore((s) => s.openThreadId);
  const pendingComment = useUiStore((s) => s.pendingComment);
  const presentation = usePresentation();
  const textViews = useTextAnchorStore(s => s.views);
  const seen = useUnreadStore((s) => s.seen);
  const joined = useCanvasStore((s) => s.actorJoins);
  // A reader cannot comment, by the decision the roles journey records:
  // comments reach agents, and a rung that can start work is not a viewer.
  const canEdit = useCanEdit();
  const pinsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    void popovers().catch(() => {});
  }, []);

  const entries = useMemo(() => {
    if (!canvas) return [];
    // The main thread has no pin — it lives in the docked panel instead.
    const threads = Object.values(canvas.threads).filter(
      (thread) => !thread.main && (!presentation?.isolate || (thread.anchorItemId && presentation.items[thread.anchorItemId])),
    );
    return threads.map((thread) => {
      const view = textViews[thread.id];
      const positioned = thread.textAnchor && view?.x !== undefined && view.y !== undefined ? { ...thread, x: view.x, y: view.y } : thread;
      // While a gesture is live, apply the gesture delta/box to this thread's
      // anchor in O(1) without cloning all 250 items in `canvas.items`.
      const baseAnchor = positioned.anchorItemId ? canvas.items[positioned.anchorItemId] : undefined;
      let anchor = baseAnchor;
      if (baseAnchor && gesture) {
        if ("boxes" in gesture) {
          const box = gesture.boxes.get(baseAnchor.id);
          if (box) anchor = { ...baseAnchor, ...box };
        } else if (gesture.itemIds.includes(baseAnchor.id)) {
          anchor = { ...baseAnchor, x: baseAnchor.x + gesture.dx, y: baseAnchor.y + gesture.dy };
        }
      }
      const world = anchor ? presentedOffset(anchor, presentation, positioned) : threadWorldPos(canvas, positioned);
      return {
        thread,
        world,
        corner: atCorner(canvas, thread) && !(thread.textAnchor && textViews[thread.id]?.x !== undefined),
      };
    });
  }, [canvas, gesture, presentation, textViews]);

  const worldByIdRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  worldByIdRef.current = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const entry of entries) map.set(entry.thread.id, entry.world);
    return map;
  }, [entries]);

  // Position pins imperatively via CSS `translate` (compositor-only, stacks
  // cleanly with `.pin`'s `transform: translate(...)`) on `viewport` changes
  // so panning/zooming triggers zero React renders and zero layout recalcs.
  useEffect(() => {
    const root = pinsRef.current;
    if (!root) return;
    const sync = (vp = useViewportStore.getState().viewport) => {
      const map = worldByIdRef.current;
      for (const el of root.children) {
        const btn = el as HTMLElement;
        const id = btn.dataset.pinId;
        if (!id) continue;
        const w = map.get(id);
        if (!w) continue;
        const sx = w.x * vp.scale + vp.tx;
        const sy = w.y * vp.scale + vp.ty;
        btn.style.translate = `${sx}px ${sy}px`;
      }
    };
    sync();
    return useViewportStore.subscribe((st, prev) => {
      if (st.viewport === prev.viewport) return;
      sync(st.viewport);
    });
  }, [entries]);

  if (!canvas) return null;

  const openedEntry = openThreadId ? entries.find((e) => e.thread.id === openThreadId) : undefined;

  // Two layers: pins sit under panels (z 8); popovers sit above them (z 30).
  // One layer would trap the popover in the pins' stacking context.
  return (
    <>
      <div ref={pinsRef} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 8 }}>
        {entries.map(({ thread, world, corner }) => (
          <ThreadPin
            key={thread.id}
            thread={thread}
            canvasId={canvasId}
            actor={actor}
            worldX={world.x}
            worldY={world.y}
            corner={corner}
            open={openThreadId === thread.id}
            unread={unreadCount(thread, seen, actor.id, joined)}
          />
        ))}
      </div>
      {createPortal(
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: "var(--z-popover)" }}>
        <Suspense fallback={null}>
        {openedEntry && (
          <OpenThreadPopover
            key={`${canvasId}:${openedEntry.thread.id}`}
            thread={openedEntry.thread}
            world={openedEntry.world}
            canvasId={canvasId}
            actor={actor}
          />
        )}
        {pendingComment && canEdit && (
          <ComposePopover key={`${canvasId}:${pendingComment.anchorItemId}:${pendingComment.x}:${pendingComment.y}`} canvasId={canvasId} actor={actor} pending={pendingComment} />
        )}
        </Suspense>
      </div>
      , document.querySelector(".fullscreen") ?? document.body)}
    </>
  );
}


const ThreadPin = memo(function ThreadPin({
  thread,
  canvasId,
  actor,
  worldX,
  worldY,
  corner,
  open,
  unread,
}: {
  thread: CommentThread;
  canvasId: string;
  actor: Actor;
  worldX: number;
  worldY: number;
  /** At its item's top-right corner: step clear of it — see `atCorner`. */
  corner: boolean;
  open: boolean;
  unread: number;
}) {
  const colors = useActorColors();
  const names = useActorNames();
  const marks = useActorMarks();
  const first = thread.comments[0]!;
  /* A critic worn by the lead (proactive-agent phase 8): the pin wears the
     critic's face and colour, read off its card's properties — two strings,
     so the selectors return primitives. The author still signs the note. */
  const persona = first.persona;
  const lensTitle = useCanvasStore((s) => (persona ? lensCard(s.canvas, persona)?.title ?? persona : null));
  const lensColor = useCanvasStore((s) => (persona ? lensCard(s.canvas, persona)?.properties["critique.color"] ?? null : null));
  // Distinct authors in comment order; up to three initials, then a +N chip.
  const authors: Actor[] = [];
  for (const comment of thread.comments) {
    if (!authors.some((author) => author.id === comment.author.id)) {
      authors.push(comment.author);
    }
  }
  const shown = authors.length > 3 ? authors.slice(0, 2) : authors;
  const overflow = authors.length - shown.length;
  const newest = thread.comments[thread.comments.length - 1]!;

  // A ring says somebody is here now. Select a primitive bitmask for this pin's
  // shown authors from the WeakMap-cached live set so presence beats never
  // re-render pins whose authors did not change online status.
  const liveMask = useCanvasStore((s) => {
    const live = cachedLiveActorIds(s.sessions);
    let mask = 0;
    for (let i = 0; i < shown.length; i++) {
      if (live.has(shown[i]!.id)) mask |= 1 << i;
    }
    return mask;
  });

  /**
   * **Dragging a pin that marks a PLACE.**
   *
   * A free pin is somebody pointing at a spot on the canvas, and a spot can
   * turn out to be the wrong one — so it moves, by the plain drag every other
   * object here answers to rather than behind a modifier. The modifier was
   * considered and declined: what it would prevent is four pixels of pointer
   * travel, `thread.setAnchor` carries a real inverse so ⌘Z already puts a
   * slip back, and a gesture you have to be told about is worse than a
   * mistake you can undo.
   *
   * **A pin anchored to an ITEM does not move at all**, and that is the point
   * of it: it sits at that item's corner because it is the conversation about
   * that item, ⇧C and `isocan comment add --item` both put it there, and a
   * fixed address is what lets ⇧C reopen it instead of minting another. It
   * already rides the item when the item is dragged, which is the only moving
   * it should do.
   */
  const movable = !thread.anchorItemId;
  const from = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [nudge, setNudge] = useState<{ dx: number; dy: number } | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    e.stopPropagation(); // the canvas below must not start a selection box
    if (!movable || e.button !== 0) return;
    from.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    const start = from.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragged.current && !pastSlop(dx, dy)) return;
    dragged.current = true;
    setNudge({ dx, dy });
  }

  function onPointerUp(e: React.PointerEvent) {
    const start = from.current;
    from.current = null;
    setNudge(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!start || !dragged.current) return;
    // Screen travel becomes world travel by the zoom — the pin is drawn in
    // screen space, but where it POINTS is a world fact and that is what the
    // op carries. `dragged` stays true until the click handler eats the click
    // this release is about to fire.
    const scale = useUiStore.getState().viewport.scale;
    const dx = (e.clientX - start.x) / scale;
    const dy = (e.clientY - start.y) / scale;
    void sendEchoed(canvasId, actor, {
      type: "thread.setAnchor",
      threadId: thread.id,
      anchorItemId: null,
      x: thread.x + dx,
      y: thread.y + dy,
    });
  }

  const said =
    unread > 0
      ? `${unread} new from ${actorNameIn(names, newest.author)} — ${newest.body.slice(0, 60)}`
      : `${lensTitle ? `${lensTitle} (worn by ${actorNameIn(names, first.author)})` : authors.map((author) => actorNameIn(names, author)).join(", ")} — ${first.body.slice(0, 60)}`;

  const vp = useUiStore.getState().viewport;
  const sx = worldX * vp.scale + vp.tx;
  const sy = worldY * vp.scale + vp.ty;

  return (
    <button
      data-pin-id={thread.id}
      className={`pin${corner ? " corner" : ""}${unread > 0 ? " unread" : ""}`}
      style={{
        left: nudge ? nudge.dx : 0,
        top: nudge ? nudge.dy : 0,
        translate: `${sx}px ${sy}px`,
        pointerEvents: "auto",
      }}
      // Anchored pins say what they are instead of offering a move they will
      // refuse: this one belongs to its item and rides it.
      title={movable ? `${said} · drag to move` : `${said} · pinned to this item`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={(e) => {
        // A press that travelled was a move, not a click on the thing — the
        // same bargain every draggable object here makes (`lib/gesture.ts`).
        if (dragged.current) {
          dragged.current = false;
          e.preventDefault();
          return;
        }
        useUiStore.getState().setOpenThread(open ? null : thread.id);
      }}
    >
      {shown.map((author, idx) =>
        lensTitle && author.id === first.author.id ? (
          <span className="pin-avatar" key={author.id} data-persona={persona} style={{ background: lensColor ?? "var(--accent)" }}>
            {lensTitle.replace(/^(the|a|an)\s+/i, "").charAt(0).toUpperCase()}
          </span>
        ) : (
          <span
            className={`pin-avatar${(liveMask & (1 << idx)) !== 0 ? " live" : ""}`}
            key={author.id}
            style={{ background: actorColorIn(colors, author.id) }}
          >
            {faceMark(marks, author, actorNameIn(names, author))}
          </span>
        ),
      )}
      {overflow > 0 && <span className="pin-avatar pin-more">+{overflow}</span>}
      {unread > 0 && <span className="pin-unread">{unread}</span>}
    </button>
  );
});

/** The critic card a lens note is worn as — `critique.critic` restated, so the entry chunk does not carry the module. */
function lensCard(canvas: CanvasContents | null, persona: string): Item | undefined {
  return canvas ? Object.values(canvas.items).find((i) => i.properties["critique.critic"] === persona) : undefined;
}

/** Re-exported so the surfaces that already import it from here keep
 * working — the RULE now lives in core, where the CLI can read it too. */
export { itemThread };
