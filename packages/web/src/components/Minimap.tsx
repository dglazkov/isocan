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

import { useEffect, useMemo, useState } from "react";
import { itemKind, kindFamily, spotlit } from "@isocan/core";
import { useCanvasStore } from "../stores/canvasStore.ts";
import { ItemPeek } from "./ItemThumb.tsx";
import { useUiStore } from "../stores/uiStore.ts";
import { itemsBounds, screenToWorld, type Box } from "../lib/viewport.ts";
import { actorColorIn, useActorColors } from "../lib/colors.ts";
import { quietFor, sessionLocus } from "../lib/presence.ts";
import { RAIL_INSET, railIsOpen, railSpan } from "../lib/stage.ts";
import { MinimapGlyph } from "./Glyphs.tsx";
import { NARROW_MINIMAP_QUERY } from "../lib/minimapfold.ts";


const MAP_W = 168;
const MAP_H = 108;
const PAD = 8;

/**
 * Full-canvas preview: item rects, everyone's presence dot, and the current
 * viewport rectangle. Click or drag to move the view.
 *
 * It folds away into its corner for anyone who would rather have the canvas:
 * the map slides down and out, leaving a small handle anchored where it was,
 * and the handle slides it back. The choice is remembered per browser — on a
 * window wide enough for the map. Below 460px it starts folded, and a tap on
 * the handle there opens it for the visit without writing anything.
 */
export function Minimap() {
  const hasCanvas = useCanvasStore((s) => s.canvas !== null);
  const open = useUiStore((s) => s.minimapOpen);
  const panelWidth = useUiStore((s) => s.panelWidth);
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPlaced(true), 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const narrow = window.matchMedia(NARROW_MINIMAP_QUERY);
    const sync = () => useUiStore.getState().setMinimapNarrow(narrow.matches);
    sync();
    narrow.addEventListener("change", sync);
    return () => narrow.removeEventListener("change", sync);
  }, []);
  const panelOpen = useUiStore(railIsOpen);
  if (!hasCanvas) return null;

  return (
    <div
      className={`minimap-dock${open ? "" : " folded"}${placed ? " placed" : ""}`}
      style={{ left: (panelOpen ? railSpan(panelWidth) : 0) + RAIL_INSET }}
    >
      <button
        className="minimap-handle"
        title="Show the minimap"
        aria-label="Show the minimap"
        aria-expanded={open}
        onClick={() => useUiStore.getState().setMinimapOpen(true)}
      >
        <MinimapGlyph />
      </button>
      {open ? <MinimapPanel /> : null}
    </div>
  );
}

/** Mounted only when the minimap is unfolded so folded state pays zero pan/zoom/presence renders. */
function MinimapPanel() {
  const colors = useActorColors();
  const [lit, setLit] = useState(false);
  const canvasId = useCanvasStore((s) => s.canvasId);
  const [peek, setPeek] = useState<{ itemId: string; x: number; top: number } | null>(null);
  const canvas = useCanvasStore((s) => s.canvas);
  const sessions = useCanvasStore((s) => s.sessions);
  const viewport = useUiStore((s) => s.viewport);
  const followSessionId = useUiStore((s) => s.followSessionId);
  const itemList = useMemo(() => (canvas ? Object.values(canvas.items) : []), [canvas]);
  const itemBox = useMemo(() => (canvas ? itemsBounds(canvas) : null), [canvas]);
  if (!canvas) return null;

  // Everyone with a place to stand — an on-call session has none.
  const standing = sessions.flatMap((session) => {
    const locus = sessionLocus(session, canvas);
    return locus ? [{ session, locus }] : [];
  });

  // Viewport's world-space rectangle.
  const vpTopLeft = screenToWorld(viewport, 0, 0);
  const vpBottomRight = screenToWorld(viewport, window.innerWidth, window.innerHeight);
  const world: Box = itemBox
    ? {
        minX: Math.min(itemBox.minX, vpTopLeft.x),
        minY: Math.min(itemBox.minY, vpTopLeft.y),
        maxX: Math.max(itemBox.maxX, vpBottomRight.x),
        maxY: Math.max(itemBox.maxY, vpBottomRight.y),
      }
    : { minX: vpTopLeft.x, minY: vpTopLeft.y, maxX: vpBottomRight.x, maxY: vpBottomRight.y };
  // An agent working past the edge of everything must still land on the map —
  // that is the whole point of the dot (#39).
  for (const { locus } of standing) {
    world.minX = Math.min(world.minX, locus.x);
    world.minY = Math.min(world.minY, locus.y);
    world.maxX = Math.max(world.maxX, locus.x);
    world.maxY = Math.max(world.maxY, locus.y);
  }

  const scale = Math.min(
    (MAP_W - PAD * 2) / Math.max(world.maxX - world.minX, 1),
    (MAP_H - PAD * 2) / Math.max(world.maxY - world.minY, 1),
  );
  const mapX = (wx: number) => PAD + (wx - world.minX) * scale;
  const mapY = (wy: number) => PAD + (wy - world.minY) * scale;

  function centerViewAt(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = (e.clientX - rect.left - PAD) / scale + world.minX;
    const wy = (e.clientY - rect.top - PAD) / scale + world.minY;
    const ui = useUiStore.getState();
    const vp = ui.viewport;
    ui.setViewport({
      ...vp,
      tx: window.innerWidth / 2 - wx * vp.scale,
      ty: window.innerHeight / 2 - wy * vp.scale,
    });
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    centerViewAt(e);
  }
  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (e.buttons & 1) centerViewAt(e);
  }

  return (
    <>
      <div className="minimap-panel">
        <button
          className="minimap-fold"
          title="Hide the minimap"
          aria-label="Hide the minimap"
          onClick={() => useUiStore.getState().setMinimapOpen(false)}
        >
          ⌄
        </button>
        <svg
          className={`minimap${lit ? " lit" : ""}`}
          width={MAP_W}
          height={MAP_H}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerEnter={() => setLit(true)}
          onPointerLeave={() => {
            setLit(false);
            setPeek(null);
          }}
        >
          {itemList.map((item) => (
        <rect
          key={item.id}
          className={`minimap-item${peek?.itemId === item.id ? " peeked" : ""}${lit && spotlit(item) ? " spot" : ""}`}
          /* The family, not the kind: core owns the split (`kindFamily`), so
             the stylesheet never holds a second copy of the kind list and a
             module's kind is placed without the sheet having met it. */
          data-family={kindFamily(itemKind(item))}
          x={mapX(item.x)}
          y={mapY(item.y)}
          width={Math.max(item.width * scale, 2)}
          height={Math.max(item.height * scale, 2)}
          rx={1}
          onPointerEnter={(e) => {
            // Measured off the MAP, not the node: a card that shifted a few
            // pixels as you slid along a row of screens would flicker, and the
            // map's own top edge is the one line it must clear. The node only
            // decides left-right.
            const box = (e.currentTarget.ownerSVGElement ?? e.currentTarget).getBoundingClientRect();
            const node = e.currentTarget.getBoundingClientRect();
            setPeek({
              itemId: item.id,
              x: node.left + node.width / 2,
              top: box.top,
            });
            // The same gesture the files panel makes: pointing at a row points
            // at the thing itself, which outlines on the canvas behind.
            useUiStore.getState().setPeeked(item.id);
          }}
          onPointerLeave={() => {
            setPeek(null);
            useUiStore.getState().setPeeked(null);
          }}
        />
      ))}
          {standing.map(({ session, locus }) => (
        <circle
          key={session.sessionId}
          // `followed` rather than a stroke colour: the ring was a literal
          // ("#1f3fd0" when followed, "#fff" otherwise), and an SVG
          // presentation attribute takes no var(), so neither could move with
          // the theme — the light accent measured 2.25:1 on the graphite
          // panel, and the white ring was the panel itself in light.
          className={`minimap-dot${session.activity ? " working" : ""}${
            quietFor(session) ? " quiet" : ""
          }${session.sessionId === followSessionId ? " followed" : ""}`}
          cx={mapX(locus.x)}
          cy={mapY(locus.y)}
          r={3}
          fill={actorColorIn(colors, session.actor.id)}
          strokeWidth={1.2}
        >
          <title>{session.label ?? session.actor.name}</title>
        </circle>
      ))}
          <rect
            x={mapX(vpTopLeft.x)}
            y={mapY(vpTopLeft.y)}
            width={(vpBottomRight.x - vpTopLeft.x) * scale}
            height={(vpBottomRight.y - vpTopLeft.y) * scale}
            className="minimap-viewport"
            fill="none"
            strokeWidth={1.5}
            rx={2}
          />
        </svg>
      </div>
      {peek && canvasId && (
        <ItemPeek
          canvasId={canvasId}
          itemId={peek.itemId}
          // ABOVE the map, because the map lives in a bottom corner and a card
          // hanging below it would be off the window. Centred on the node and
          // then clamped, so a screen at the far edge of the map still shows
          // its card on screen rather than half of one.
          style={{
            left: Math.min(Math.max(peek.x, 130), window.innerWidth - 130),
            top: peek.top - 12,
            transform: "translate(-50%, -100%)",
          }}
        />
      )}
    </>
  );
}

