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

import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deckJump, deckTransitionOf, sourceOf, deck, deckStep, isDesignSystem, isTextItem, itemPath, isFramedItem, visualFaceOf, type Item } from "@isocan/core";
import { connectToCanvas, disconnect, useCanvasStore } from "../stores/canvasStore.ts";
import { VersionContent } from "./ItemView.tsx";
import { KindIcon } from "./KindIcon.tsx";
import { MorphStage } from "./MorphStage.tsx";
import { iconKindFor } from "../lib/kinds.ts";
import { isTyping } from "../lib/keys.ts";
import { FLIP_NEXT, FLIP_PREV, REST_AFTER_MS, flipTo, framingOf, useTransitionsOn } from "../lib/deckflip.ts";
import { slideDigitFromKey } from "../lib/presenting.ts";

import { usePhone } from "../lib/phone.ts";
import { useTouchNavigation } from "../lib/touchnavigation.ts";
import "./presentation.css";
import "./mobile-navigation.css";
const PhonePresenting = lazy(() => import("./PhonePresenting.tsx").then((m) => ({ default: m.PhonePresenting })));

/**
 * **The viewer face** (#88): what a view-only admission gets instead of the
 * canvas.
 *
 * A view admission is the presentation gesture — mark the slides (#87), flip
 * the link to "can view", hand out the address — so what it renders is the
 * DECK: the current item filling the screen, arrows to flip, and nothing
 * else. Deliberately not the canvas page with the controls filed off:
 * `identity-desk.md`'s rule about habits versus rules cuts both ways, and a
 * surface built from editing chrome hidden one flag at a time is a surface
 * where the next panel added forgets the flag. This face OFFERS nothing that
 * writes, and the home refuses anything that would anyway.
 *
 * There is no way out to the canvas, per the issue's own design: a viewer
 * shown "← Canvas" would be shown a door that opens onto the same look-only
 * room wearing editing chrome. The canvas address itself lands back here
 * (`CanvasSurface` hands view admissions to this component), so the deck is
 * simply what this canvas IS for a viewer.
 *
 * Identity is not asked for. A viewer casts no cursor, holds no seat in the
 * roster and stamps nothing — the home drops a view socket's presence beats —
 * so a name would be collected for no purpose it could serve. That is the
 * issue's "let people in without asking for a name", arriving as a
 * consequence of having nothing to attach a name to.
 */
export function Viewer({ canvasId, itemId }: { canvasId: string; itemId: string | null }) {
  const navigate = useNavigate();
  const phone = usePhone();
  const transitionsOn = useTransitionsOn();
  const gestures = useTouchNavigation((direction) => {
    const canvas = useCanvasStore.getState().canvas;
    if (!canvas || !itemId) return;
    const next = deckStep(canvas, itemId, direction === "ArrowRight" ? 1 : -1);
    if (next) navigate(itemPath(canvasId, next.id));
  }, undefined, true);

  const canvas = useCanvasStore((s) => s.canvas);
  const title = useCanvasStore((s) => s.record?.title ?? null);
  const connection = useCanvasStore((s) => s.connection);
  // The home's own sentence about a canvas it took down (operator phase 2).
  const takenDown = useCanvasStore((s) => s.takenDown);
  const ended = useCanvasStore((s) => s.ended);
  const refusedHere = useCanvasStore((s) => s.refusedHere);

  // The stranger path connects here (no actor — nobody to announce); the
  // CanvasPage path arrives already connected, and reconnecting would drop a
  // live socket to redial it as the same badge.
  useEffect(() => {
    if (useCanvasStore.getState().canvasId === canvasId) return;
    connectToCanvas(canvasId, null);
    return disconnect;
  }, [canvasId]);

  // A canvas address is the deck's first slide, for a viewer: there is no
  // canvas view to land on, so the address everyone shares lands on the
  // presentation it names. `replace`, so Back leaves rather than bouncing.
  useEffect(() => {
    if (!canvas || itemId) return;
    const first = deck(canvas)[0];
    if (first) navigate(itemPath(canvasId, first.id), { replace: true });
  }, [canvas, itemId, canvasId, navigate]);

  useEffect(() => {
    const turnTo = (next: Item, forward: boolean) => {
      const now = useCanvasStore.getState().canvas;
      if (!now) return;
      const here = itemId ? now.items[itemId] : undefined;
      flipTo(
        navigate,
        itemPath(canvasId, next.id),
        forward ? "next" : "prev",
        framingOf(here !== undefined && isFramedItem(here), isFramedItem(next)),
        deckTransitionOf(useCanvasStore.getState().record ?? {}),
      );
    };
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const digit = slideDigitFromKey(e);
      if (digit !== null) {
        e.preventDefault();
        if (e.repeat) return;
        const now = useCanvasStore.getState().canvas;
        const jump = now ? deckJump(now, itemId, digit) : null;
        if (jump) turnTo(jump.item, jump.forward);
        return;
      }
      if (!FLIP_NEXT.has(e.key) && !FLIP_PREV.has(e.key)) return;
      if (isTyping(e.target)) return;
      e.preventDefault();
      const now = useCanvasStore.getState().canvas;
      if (!now || !itemId) return;
      const forward = FLIP_NEXT.has(e.key);
      const next = deckStep(now, itemId, forward ? 1 : -1);
      if (!next) return; // the deck's edge: stay put rather than wrap
      turnTo(next, forward);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  // FullScreen's resting chrome, same rhythm and same honesty: pointer
  // movement is the signal somebody wants the bar; a key press is the act of
  // presenting and must not blink it back.
  const [resting, setResting] = useState(false);
  useEffect(() => {
    let timer = window.setTimeout(() => setResting(true), REST_AFTER_MS);
    const wake = () => {
      setResting(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => setResting(true), REST_AFTER_MS);
    };
    window.addEventListener("pointermove", wake, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
    };
  }, []);

  if (
    connection === "refused" ||
    connection === "withdrawn" ||
    connection === "gone" ||
    connection === "taken-down" ||
    connection === "ended" ||
    connection === "refused-here" ||
    connection === "upgrade-required" ||
    connection === "absent"
  ) {
    return (
      <div className="page-note">
        {connection === "upgrade-required"
          ? "This canvas needs an updated isocan app. Reload to continue."
          : connection === "gone"
          ? "This canvas was deleted."
          : connection === "withdrawn"
            ? "Your access to this canvas was withdrawn."
            : // The home's own sentence, with the date, the reason and the
              // address to write to (operator phase 2). The viewer is where a
              // stranger with a view link lands, so this is the surface on
              // which *this was removed, and here is who to ask* is most often
              // read by the person who needs it.
              connection === "taken-down"
              ? (takenDown?.sentence ??
                "This canvas was taken down by the operator of this home.")
              : // This badge was ended (operator phase 4): the tombstone's
                // own sentence, off the 401, or the short version.
                connection === "ended"
                ? (ended?.sentence ?? "This surface was ended.")
                : // The operator refuses the address this badge proved
                  // (operator phase 6): the home's sentence, off the 403.
                  connection === "refused-here"
                  ? (refusedHere?.sentence ??
                    "This home will not admit the address this browser proved.")
                  : "This canvas will not have you."}
        {connection === "upgrade-required" && <button className="btn" onClick={() => window.location.reload()}>Reload app</button>}
      </div>
    );
  }
  const item = canvas?.items[itemId ?? ""] ?? null;
  const current = item
    ? (item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions[0])
    : null;
  const slides = canvas ? deck(canvas) : [];
  const at = item ? slides.findIndex((s) => s.id === item.id) : -1;

  return (
    <div
      data-presented-item={itemId ?? undefined}
      data-deck-transitions={transitionsOn ? "" : undefined}
      className={`fullscreen${phone ? " touch-presenting" : ""}${resting ? " resting" : ""}`}
    >
      {phone ? <Suspense><PhonePresenting canvasId={canvasId} itemId={itemId} title={item?.title ?? "Presentation"} onExit={() => navigate("/")} /></Suspense> : <>
      <div className="fs-bar">
        <div className="floats fs-cluster">
          {title && <span className="fullscreen-title"><b>{title}</b></span>}
          {item && (
            <span className="fullscreen-title">
              <KindIcon className="kind-icon" kind={iconKindFor(item)} />
              {item.title}
            </span>
          )}
        </div>
        <span className="spacer" />
        {/* Where you are in the deck — the one navigation fact a viewer has
            no other way to read, since the canvas that would show the other
            slides is not offered. */}
        {at >= 0 && slides.length > 1 && (
          <div className="floats fs-cluster">
            <span className="fullscreen-title">
              {at + 1} / {slides.length}
            </span>
          </div>
        )}
      </div>
      </>}
      {/* The morph's twins (MorphStage), before the stage so they paint
          beneath the live slide until a morph raises them. */}
      {!phone && itemId && <MorphStage canvasId={canvasId} itemId={itemId} />}
      <div className="fullscreen-stage" {...gestures}>
        {!canvas ? (
          <div className="page-note">Finding the presentation…</div>
        ) : !item || !current ? (
          <div className="page-note">
            {itemId ? "That item is not on this canvas any more." : "Nothing here yet."}
          </div>
        ) : (() => {
          const visual = visualFaceOf(current, item.properties.face);
          return (
            <VersionContent
              canvasOf={item.properties.canvas ?? null}
              canvasSource={sourceOf(item)}
              canvasId={canvasId}
              blobHash={visual.blobHash}
              mimeType={visual.mimeType}
              filename={visual.filename ?? current.filename}
              entered={true}
              designSystem={isDesignSystem(item)}
              textNode={isTextItem(item)}
              reloadToken={0}
            />
          );
        })()}
      </div>
    </div>
  );
}
