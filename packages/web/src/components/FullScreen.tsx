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

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FrameAnchor } from "../lib/frameanchor.ts";
import type { Actor, Item } from "@isocan/core";
import { deckJump, deckTransitionOf, sourceOf, canvasPath, deckStep, itemPath, workbenchItemPath, nodeCapabilitiesFor, isFramedItem, noteFor, visualFaceOf, isDesignSystem, isTextItem } from "@isocan/core";
import { useCanvasStore } from "../stores/canvasStore.ts";
import { useUiStore } from "../stores/uiStore.ts";
import { useFocusStore } from "../stores/focusStore.ts";
import { readBlobText } from "../lib/api.ts";
import { Markdown } from "../lib/markdown.tsx";
import { VersionContent } from "./ItemView.tsx";
import { ArtifactStage } from "./ArtifactStage.tsx";
import { MorphStage } from "./MorphStage.tsx";
import { FocusHeader } from "./FocusHeader.tsx";
import { useCanEdit } from "../lib/capability.ts";
import { findNextItem, type Direction } from "../lib/spatialnav.ts";
import { DECK_TRANSITION_MS, FLIP_NEXT, FLIP_PREV, REST_AFTER_MS, flipTo, framingOf, useTransitionsOn } from "../lib/deckflip.ts";
import { revealItem } from "../lib/zoomactions.ts";
import { isTyping } from "../lib/keys.ts";
import { nextInLoop, reclaimKeyboard, slideDigitFromKey, spaceTogglesChrome } from "../lib/presenting.ts";

const DIRECTIONS = new Set<string>(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

import { usePhone } from "../lib/phone.ts";
import { useTouchNavigation } from "../lib/touchnavigation.ts";
import "./presentation.css";
import "./mobile-navigation.css";
const PhonePresenting = lazy(() => import("./PhonePresenting.tsx").then((m) => ({ default: m.PhonePresenting })));

/**
 * One item, filling the screen, live.
 *
 * **Why this is a route and not a mode.** What you are looking at is not a
 * mutation: your zoom is not my zoom, and an op for it would drag every open
 * tab to the same screen because one person pressed Enter. But local state
 * alone would make it unreachable by anyone else, and this is a canvas people
 * and agents share. A route is the third thing — private to your tab, and an
 * ADDRESS: Back leaves it for free, the bar holds what you are looking at, and
 * `isocan open <item>` can hand somebody the exact view it means.
 *
 * **The canvas stays mounted underneath.** This renders inside `CanvasPage`
 * rather than as a sibling route, so the socket, the presence session and the
 * viewport all survive: coming back is not a reload, and it lands you exactly
 * where you left, at the zoom you left. A separate route element would have
 * torn all of that down and rebuilt it, and "back to the canvas" would have
 * meant "back to the top of the canvas".
 *
 * **The content is entered, always.** Inside here there is no drag to protect
 * and no double-click to teach — the whole screen is the item, so its links
 * work, its scroll is its own, and its scripts run. That is the point of
 * asking for it.
 */
export function FullScreen({
  canvasId,
  itemId,
  actor,
  onIdentity,
}: {
  canvasId: string;
  itemId: string;
  actor: Actor;
  onIdentity: (actor: Actor | null) => void;
}) {
  const navigate = useNavigate();
  // `?at=` on the route is the frame's fragment: `at=screen%3D…` opens a prototype at that screen
  // (lib/frameanchor.ts). A query, not the route's own `#`: a fragment on a canvas address is a pass
  // (lib/arrival.ts), and a reload would try to spend this one.
  const anchor = new URLSearchParams(useLocation().search).get("at") ?? "";
  const phone = usePhone();
  const gestures = useTouchNavigation((direction) => {
    const canvas = useCanvasStore.getState().canvas;
    if (!canvas || !itemId) return;
    const next = deckStep(canvas, itemId, direction === "ArrowRight" ? 1 : -1);
    if (next) navigate(itemPath(canvasId, next.id));
  }, undefined, true);

  const item = useCanvasStore((s) => s.canvas?.items[itemId] ?? null);
  const canEdit = useCanEdit();
  const transitionsOn = useTransitionsOn();
  // Defer updating the hidden canvas underneath until a slide transition has
  // settled, and snap (0ms) instead of running a 500ms rAF viewport glide:
  // re-rendering and panning the invisible canvas during every flip stole
  // frames right off the transition. Flushed immediately on Esc so leaving
  // mid-flip still lands on the slide you ended on.
  const pendingReveal = useRef<{ id: string; timer: number } | null>(null);
  const flushReveal = () => {
    const pending = pendingReveal.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    pendingReveal.current = null;
    useUiStore.getState().select(pending.id);
    revealItem(pending.id, 0);
  };
  useEffect(() => () => flushReveal(), []);

  useEffect(() => {
    useFocusStore.getState().syncItem(itemId);
  }, [itemId]);

  const back = () => {
    flushReveal();
    navigate(canvasPath(canvasId));
  };

  /**
   * Turn the deck to `next` the way an arrow does: the selection and the camera
   * underneath follow, and the deck's own transition plays. Which motion is the
   * canvas's choice (`deckTransitionOf`). A screen or a site is an iframe, which
   * photographs blank, so two frames are animated live and a frame beside
   * anything else cuts. See `flipTo`.
   */
  const turnTo = (next: Item, forward: boolean) => {
    const canvas = useCanvasStore.getState().canvas;
    if (!canvas) return;
    const here = canvas.items[itemId];
    const transition = deckTransitionOf(useCanvasStore.getState().record ?? {});
    if (pendingReveal.current) clearTimeout(pendingReveal.current.timer);
    const delay = transitionsOn ? DECK_TRANSITION_MS[transition] + 80 : 220;
    pendingReveal.current = {
      id: next.id,
      timer: window.setTimeout(flushReveal, delay),
    };
    flipTo(
      navigate,
      itemPath(canvasId, next.id),
      forward ? "next" : "prev",
      framingOf(here !== undefined && isFramedItem(here), isFramedItem(next)),
      transition,
    );
  };

  // Esc is the way out, and it is bound HERE rather than in the page's key
  // handler on purpose: full screen is the outermost layer, so it must answer
  // Esc before anything the canvas would have done with it. Capture, because
  // the item's own content may be focused and may stop the event on its way
  // up — a page in a frame is somebody else's code and it does not know about
  // our way home.
  //
  // ⌘-arrows are the cover's too: the same walk the canvas answers with ⌘←→↑↓
  // — findNextItem, one home — but the destination stays full screen, so a row
  // of screens becomes a slideshow you steer. Each press is a NAVIGATION like
  // the Enter that got you here: the address bar holds the screen you are on,
  // and Back retraces your steps. The selection and the camera underneath
  // follow along, so Esc drops you at the screen you ended on, not the one you
  // started from.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // An open menu in the bar (the Transition picker) keeps its own keys:
      // its arrows walk its rows and its Esc closes it, rather than flipping
      // the deck or leaving full screen underneath it.
      if ((e.target as Element | null)?.closest?.('[role="menu"]')) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        back();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && DIRECTIONS.has(e.key)) {
        // ⌘← in a text field is "start of line" — that field's business.
        if (isTyping(e.target)) return;
        e.preventDefault();
        e.stopPropagation(); // the canvas page would only have to drop it anyway
        const canvas = useCanvasStore.getState().canvas;
        const current = canvas?.items[itemId];
        if (!canvas || !current) return;
        const next = findNextItem(current, Object.values(canvas.items), e.key as Direction);
        if (!next) return; // the edge of the canvas: stay put rather than wrap
        useUiStore.getState().select(next.id);
        revealItem(next.id);
        navigate(itemPath(canvasId, next.id));
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "j") {
        if (isTyping(e.target)) return;
        const current = useCanvasStore.getState().canvas?.items[itemId];
        if (!current || !canEdit || !nodeCapabilitiesFor(current).edit) return;
        e.preventDefault();
        e.stopPropagation();
        useFocusStore.getState().setChatOpen(true);
        navigate(workbenchItemPath(canvasId, itemId));
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "e" || e.key === "E")) {
        if (isTyping(e.target)) return;
        const current = useCanvasStore.getState().canvas?.items[itemId];
        if (!current || !canEdit || !nodeCapabilitiesFor(current).edit) return;
        e.preventDefault();
        e.stopPropagation();
        navigate(workbenchItemPath(canvasId, itemId));
        return;
      }
      // N: the speaker notes, under the slide, for the presenter (core/slides.ts).
      // A mode you flip and the browser remembers, so the second slide of a
      // talk does not ask again.
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "n" || e.key === "N")) {
        if (isTyping(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        // A phone's notes are a sheet its presenting bar owns, and that bar
        // answers N itself (PhonePresenting).
        const ui = useUiStore.getState();
        if (!phone) ui.setPresenterNotes(!ui.presenterNotes);
        return;
      }
      // A: the deck turns itself (▶ Auto in the bar), or stops. A key so a
      // presenter can set a talk running without reaching for the bar. Not
      // on a phone, which has no timer (see the auto-advance effect).
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "a" || e.key === "A")) {
        if (isTyping(e.target) || phone) return;
        e.preventDefault();
        e.stopPropagation();
        const ui = useUiStore.getState();
        ui.setAutoAdvance(!ui.autoAdvance);
        return;
      }
      const digit = slideDigitFromKey(e);
      if (digit !== null) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        const canvas = useCanvasStore.getState().canvas;
        const jump = canvas ? deckJump(canvas, itemId, digit) : null;
        if (jump) turnTo(jump.item, jump.forward);
        return;
      }
      // Bare arrows flip the deck (#87): the items marked as slides, in
      // reading order — or every item, with none marked, because a canvas of
      // screens is already a deck and marking narrows it rather than turning
      // it on. Linear where ⌘-arrows are spatial: a presenter at the end of a
      // row pressing → must land on the next row's first slide, not on the
      // edge. Which items and in what order is core's call (`deckStep`), so
      // the CLI's `isocan slides` and this walk cannot disagree about the
      // same deck.
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && (FLIP_NEXT.has(e.key) || FLIP_PREV.has(e.key))) {
        // Arrows in a text field move the caret — that field's business.
        if (isTyping(e.target)) return;
        e.preventDefault();
        e.stopPropagation(); // the canvas underneath would nudge its selection
        const canvas = useCanvasStore.getState().canvas;
        if (!canvas) return;
        const forward = FLIP_NEXT.has(e.key);
        // Forward past the last slide comes round to the first — the same
        // loop auto-advance makes. Back from the first stays put: a presenter
        // stepping back to the title should not land on the closing slide.
        const next = forward ? nextInLoop(canvas, itemId) : deckStep(canvas, itemId, -1);
        if (!next) return;
        // The deck's transition, not a cut — the motion belongs to the deck
        // flip alone; ⌘-arrows above are a spatial walk and stay instant.
        turnTo(next, forward);
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  /**
   * **The keyboard stays with the presenter.** Every key above is heard on
   * this window, and a slide is a cross-origin frame: once focus is inside
   * it, its key presses go to that page and never reach here. One click on
   * the slide did that — and coming back to the tab is usually a click on the
   * slide — after which the arrows and Esc did nothing (Dion, 10 Nov 2026).
   * So when focus lands in the slide's frame, take it back once the click has
   * gone through (see `reclaimKeyboard`). The window's `blur` is how this
   * page hears focus leave for a frame; `focus` and `visibilitychange` cover
   * a tab returned to with the frame already holding it.
   */
  useEffect(() => {
    let frame = 0;
    const reclaim = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.visibilityState === "visible") reclaimKeyboard(document);
      });
    };
    // A frame later, not inside `blur`: a blur taken back from within the
    // handler does not stick (measured). A key pressed within that one frame
    // of the click is the slide's; a person's next key is not that quick.
    window.addEventListener("blur", reclaim);
    window.addEventListener("focus", reclaim);
    document.addEventListener("visibilitychange", reclaim);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", reclaim);
      window.removeEventListener("focus", reclaim);
      document.removeEventListener("visibilitychange", reclaim);
    };
  }, []);

  /**
   * **The deck turning itself.** Each slide starts its own clock, so a slide
   * turned by hand gets the whole interval again rather than the remainder
   * of the last one; from the last slide it loops to the first
   * (`nextInLoop`). A deck of one has nowhere to go and nothing runs.
   * Leaving full screen stops it with everything else here.
   */
  const autoAdvance = useUiStore((s) => s.autoAdvance);
  const autoAdvanceSeconds = useUiStore((s) => s.autoAdvanceSeconds);
  useEffect(() => {
    if (!autoAdvance || phone) return;
    const timer = window.setTimeout(() => {
      const canvas = useCanvasStore.getState().canvas;
      const next = canvas ? nextInLoop(canvas, itemId) : null;
      if (next) turnTo(next, true);
    }, autoAdvanceSeconds * 1000);
    return () => clearTimeout(timer);
    // turnTo reads everything else from the stores when it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAdvance, autoAdvanceSeconds, itemId, phone]);
  // Stop when full screen is left — not when it merely turns to the next
  // slide, which may mount this anew: so look a beat later for any full screen
  // still on the page.
  useEffect(
    () => () => {
      window.setTimeout(() => {
        if (!document.querySelector(".fullscreen")) useUiStore.getState().setAutoAdvance(false);
      }, 0);
    },
    [],
  );

  /**
   * **The speaker notes, when the presenter asked for them.** The note is a
   * text item pointing at this slide (`noteFor`); its words are read from
   * the blob when the slide or the note's version changes, and drawn under
   * the stage as markdown. Nothing here writes; the note is edited where
   * every text node is.
   */
  const keptNotes = useUiStore((s) => s.presenterNotes);
  const presenterNotes = !phone && keptNotes;
  const note = useCanvasStore((s) => (s.canvas ? noteFor(s.canvas, itemId) : null));
  const noteHash = note ? (note.versions.find((v) => v.id === note.currentVersionId) ?? note.versions[0])?.blobHash ?? null : null;
  const [noteText, setNoteText] = useState<string | null>(null);
  useEffect(() => {
    if (!presenterNotes || !noteHash) {
      setNoteText(null);
      return;
    }
    let live = true;
    readBlobText(canvasId, noteHash)
      .then((text) => {
        if (live) setNoteText(text);
      })
      .catch(() => {
        if (live) setNoteText(null);
      });
    return () => {
      live = false;
    };
  }, [presenterNotes, noteHash, canvasId]);

  /**
   * **The chrome gets out of the way while you are presenting.**
   *
   * This view is used as a slideshow — ⌘← and ⌘→ walk the canvas — and a
   * permanent bar across the top of every slide is the one thing a slideshow
   * must not have. So it fades after a few still seconds and comes back the
   * moment the pointer moves.
   *
   * **A key press deliberately does NOT bring it back.** Flipping slides is
   * the act of presenting; if ⌘→ revealed the chrome, it would blink into
   * view on every slide, which is worse than leaving it up. Moving the mouse
   * is the honest signal that somebody wants a control.
   *
   * **Space is the one key that does**, because it asks for exactly that:
   * show me the bar, or put it away. Shown by Space it stays up (no fade)
   * until Space again or the pointer takes over, so a presenter can reach for
   * a control without racing a timer.
   *
   * Focus brings it back regardless of the pointer: somebody arriving at
   * "← Canvas" by keyboard must be able to see where they are, and a focus
   * ring on an invisible button is the worst of both.
   */
  const [resting, setResting] = useState(false);
  useEffect(() => {
    let restingNow = false;
    let timer = 0;
    const rest = () => {
      clearTimeout(timer);
      // Not while a menu in the bar is open (the Transition picker): somebody
      // holding still to watch its preview is using the chrome, not done
      // with it. Ask again on the next beat.
      if (document.querySelector('.fs-bar [role="menu"]')) {
        timer = window.setTimeout(rest, REST_AFTER_MS);
        return;
      }
      restingNow = true;
      setResting(true);
    };
    const wake = () => {
      restingNow = false;
      setResting(false);
      clearTimeout(timer);
      timer = window.setTimeout(rest, REST_AFTER_MS);
    };
    timer = window.setTimeout(rest, REST_AFTER_MS);
    /**
     * **Typing into a FIELD wakes it; typing to flip a slide does not.**
     *
     * The rule above — a key press must not reveal the chrome — is about
     * presenting, where ⌘→ on every slide would blink the bar in and out. It
     * is wrong for the one person who is writing: `focusin` fires when they
     * click into the editor and then never again, so the chrome would fade
     * out over their own text while they typed under it. `isTyping` is the
     * same helper every other global handler asks before it acts.
     */
    const typingWake = (event: KeyboardEvent) => {
      if (isTyping(event.target)) wake();
    };
    const toggleChrome = (event: KeyboardEvent) => {
      if (!spaceTogglesChrome(event)) return;
      event.preventDefault(); // a slide that scrolls would scroll
      event.stopPropagation(); // the canvas underneath borrows the Hand on Space
      if (event.repeat) return;
      if (restingNow) {
        // Shown by Space, it stays: no fade until the pointer takes over.
        wake();
        clearTimeout(timer);
      } else rest();
    };
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("focusin", wake);
    window.addEventListener("keydown", typingWake);
    window.addEventListener("keydown", toggleChrome, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("focusin", wake);
      window.removeEventListener("keydown", typingWake);
      window.removeEventListener("keydown", toggleChrome, true);
    };
  }, []);

  // The stage answers for the item — found, missing, or still loading — so
  // full screen and the workbench cannot drift apart about what an item looks
  // like (see ArtifactStage). The bar renders either way: the way back must
  // not depend on the item existing.
  return (
    <div
      data-presented-item={itemId ?? undefined}
      data-deck-transitions={transitionsOn ? "" : undefined}
      className={`fullscreen${phone ? " touch-presenting" : ""}${resting ? " resting" : ""}`}
    >
      {phone ? <Suspense><PhonePresenting canvasId={canvasId} itemId={itemId} title={item?.title ?? "Presentation"} onExit={back} /></Suspense> : (
        <FocusHeader
          canvasId={canvasId}
          item={item}
          mode="view"
          actor={actor}
          onIdentity={onIdentity}
          onBack={back}
          presenterNotes={presenterNotes}
          onToggleNotes={() => useUiStore.getState().setPresenterNotes(!presenterNotes)}
          autoAdvance={{
            on: autoAdvance,
            seconds: autoAdvanceSeconds,
            onToggle: () => useUiStore.getState().setAutoAdvance(!autoAdvance),
            onSeconds: (seconds) => useUiStore.getState().setAutoAdvanceSeconds(seconds),
          }}
        />
      )}
      {/* The morph's twins, when the deck is set to morph (MorphStage) —
          BEFORE the stage, so they paint beneath the live slide until a
          morph raises them. */}
      {!phone && <MorphStage canvasId={canvasId} itemId={itemId} />}
      <div className={`fullscreen-stage${presenterNotes ? " with-notes" : ""}`} {...gestures}>
        <FrameAnchor.Provider value={anchor}>
        {phone && item ? (() => {
          const current = item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions[0];
          if (!current) return <p>This item has no preview.</p>;
          const visual = visualFaceOf(current, item.properties.face);
          return <VersionContent canvasOf={item.properties.canvas ?? null} canvasSource={sourceOf(item)} canvasId={canvasId} blobHash={visual.blobHash} mimeType={visual.mimeType} filename={visual.filename ?? current.filename} entered designSystem={isDesignSystem(item)} textNode={isTextItem(item)} reloadToken={0} />;
        })() : <ArtifactStage canvasId={canvasId} itemId={itemId} actor={actor} surface="fullscreen" />}
        </FrameAnchor.Provider>
      </div>
      {/* Under the stage, never over it: the audience's picture keeps its
          frame and the presenter reads below it. A slide with no note says
          so rather than showing an empty strip. */}
      {presenterNotes && (
        <aside className="fs-notes" aria-label="Speaker notes">
          {noteText !== null ? (
            <Markdown>{noteText}</Markdown>
          ) : (
            <p className="fs-notes-empty">
              {note ? "Loading the notes…" : "No speaker notes for this slide — right-click it on the canvas: Add speaker notes, or isocan slides note."}
            </p>
          )}
        </aside>
      )}
    </div>
  );
}
