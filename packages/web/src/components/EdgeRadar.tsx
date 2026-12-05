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
import { useCanvasStore } from "../stores/canvasStore.ts";
import { useUiStore } from "../stores/uiStore.ts";
import { useViewportStore } from "../stores/viewportStore.ts";
import {
  edgeBeacons,
  formatDistance,
  type Beacon,
  type Insets,
  type RadarItem,
} from "../lib/edgeradar.ts";
import { glideToBox, glideToPoint } from "../lib/zoomactions.ts";
import { ItemThumb } from "./ItemThumb.tsx";

/**
 * Beacons around the rim for items that have panned out of sight: which way
 * they are, how far, and a click to go. An infinite canvas is the one surface
 * where "I know it is over there somewhere" is a real cost, and the minimap
 * answers a different question (where is everything) than this one (what did I
 * just walk away from).
 *
 * **The rim is the WINDOW's rim, not the canvas's.**
 *
 * This used to inset by whatever was docked — the top bar, and a panel when
 * one was open — on the reasoning that a beacon hidden under a panel helps
 * nobody. In practice it put the bars along the *panel's* edge, a third of the
 * way into the screen, where they read as marks floating in the middle of the
 * canvas rather than as a rim. Reported that way: they should be on the top,
 * bottom, left and right edges of the SCREEN.
 *
 * It works because the rim already outranks the docks (`--z-bar` is 30,
 * `--z-dock` is 25), so a bar on the true left edge draws over an open panel
 * instead of behind it. A 7px bar over the shoulder of a panel is a smaller
 * cost than a rim nobody recognises as one.
 *
 * `stageInsets` is untouched and still means what it meant: FRAMING has to
 * avoid parking an item under a panel, because an item you cannot see is not
 * framed. A beacon is the opposite — it is the thing that says where to look,
 * so it belongs at the boundary of what you are looking at.
 */
const RIM: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export function EdgeRadar({ canvasId }: { canvasId: string }) {
  // Throttle both viewport and items updates (~100ms trailing) so panning or
  // receiving remote ops on a 250-item canvas never re-clusters off-screen
  // beacons on every 16ms frame or WebSocket message.
  const [snap, setSnap] = useState(() => ({
    viewport: useViewportStore.getState().viewport,
    items: useCanvasStore.getState().canvas?.items,
  }));
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = 0;
    const flush = () => {
      last = performance.now();
      const viewport = useViewportStore.getState().viewport;
      const items = useCanvasStore.getState().canvas?.items;
      setSnap((prev) => (prev.viewport === viewport && prev.items === items ? prev : { viewport, items }));
    };
    const schedule = () => {
      const now = performance.now();
      const wait = 100 - (now - last);
      if (wait <= 0) {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        flush();
      } else if (timer === null) {
        timer = setTimeout(() => {
          timer = null;
          flush();
        }, wait);
      }
    };
    const unsubUi = useViewportStore.subscribe((s, prev) => {
      if (s.viewport !== prev.viewport) schedule();
    });
    const unsubCanvas = useCanvasStore.subscribe((s, prev) => {
      if (s.canvas?.items !== prev.canvas?.items) schedule();
    });
    return () => {
      unsubUi();
      unsubCanvas();
      if (timer !== null) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const all = useMemo(() => (snap.items ? Object.values(snap.items) : []), [snap.items]);
  const insets: Insets = RIM;
  const beacons = useMemo(
    () => (all.length === 0 ? [] : edgeBeacons(all, snap.viewport, size.width, size.height, insets)),
    [all, snap.viewport, size.width, size.height, insets],
  );
  if (beacons.length === 0) return null;

  return (
    <div className="edge-radar">
      {beacons.map((beacon) => (
        <EdgeBeacon
          key={beacon.primary.id}
          beacon={beacon}
          insets={insets}
          canvasId={canvasId}
          hovered={hovered === beacon.primary.id}
          onHover={setHovered}
        />
      ))}
    </div>
  );
}

/** At most this many rows before the card says "and N more". */
const MAX_ROWS = 6;

/** How thick a bar is, and how far the card floats off the wall. */
const BAR = 7;

function EdgeBeacon({
  beacon,
  insets,
  canvasId,
  hovered,
  onHover,
}: {
  beacon: Beacon;
  insets: Insets;
  canvasId: string;
  hovered: boolean;
  onHover: (id: string | null) => void;
}) {
  const count = beacon.members.length;
  const item = beacon.primary;
  const vertical = beacon.side === "left" || beacon.side === "right";

  /** One item: select it and glide it to the middle of the window. */
  function goTo(target: RadarItem) {
    useUiStore.getState().select(target.id);
    glideToPoint(target.x + target.width / 2, target.y + target.height / 2);
  }

  /** The bar: one item goes to it, a cluster fits everything it stands for —
   * a cluster is a place, not a thing. */
  function goToCluster() {
    if (count === 1) return goTo(item);
    const items = beacon.members.map((member) => member.item);
    useUiStore.getState().setSelection(items.map((one) => one.id));
    glideToBox({
      minX: Math.min(...items.map((one) => one.x)),
      minY: Math.min(...items.map((one) => one.y)),
      maxX: Math.max(...items.map((one) => one.x + one.width)),
      maxY: Math.max(...items.map((one) => one.y + one.height)),
    });
  }

  // The bar lies along its wall and covers the stretch the items out there
  // would occupy — so the rim reads as a shadow of what is off screen, and
  // nothing juts into the canvas.
  //
  // "Its wall" is the INSET wall, not the window's edge: the window's top edge
  // is under the toolbar, its left edge is under whichever panel is docked, and
  // a beacon painted there is a beacon nobody sees. The insets are the same
  // ones the ray was clipped to, so the bar lands exactly where the docking
  // math already put it.
  const length = beacon.span.to - beacon.span.from;
  const wall = insets[beacon.side];
  const place = vertical
    ? { top: beacon.span.from, height: length, [beacon.side]: wall }
    : { left: beacon.span.from, width: length, [beacon.side]: wall };

  // The card opens inward from the wall, centered on the bar.
  const middle = beacon.span.from + length / 2;
  const cardPlace = vertical
    ? { top: middle, [beacon.side === "left" ? "left" : "right"]: wall + BAR + 8 }
    : { left: middle, [beacon.side === "top" ? "top" : "bottom"]: wall + BAR + 8 };

  const shown = beacon.members.slice(0, MAX_ROWS);
  const hidden = count - shown.length;
  const summary = count === 1 ? item.title : `${count} items this way`;

  return (
    <>
      <button
        className={`edge-bar edge-bar-${beacon.side}${hovered ? " hot" : ""}`}
        style={place as React.CSSProperties}
        onClick={goToCluster}
        onPointerEnter={() => onHover(item.id)}
        onPointerLeave={() => onHover(null)}
        aria-label={`${summary}, ${formatDistance(beacon.distance)}`}
        title={summary}
      />
      {hovered && (
        <div
          className={`hover-card beacon-card beacon-card-${vertical ? "v" : "h"} beacon-card-${beacon.side}`}
          style={cardPlace as React.CSSProperties}
          onPointerEnter={() => onHover(item.id)}
          onPointerLeave={() => onHover(null)}
        >
          {count > 1 && <div className="beacon-head">{summary}</div>}
          {shown.map((member) => (
            <button
              key={member.item.id}
              className="beacon-row"
              onClick={() => goTo(member.item)}
              title={`Go to ${member.item.title}`}
            >
              <ItemThumb canvasId={canvasId} itemId={member.item.id} />
              <span className="beacon-card-text">
                <b>{member.item.title}</b>
                <i>{formatDistance(member.distance)}</i>
              </span>
            </button>
          ))}
          {hidden > 0 && <div className="beacon-more">and {hidden} more this way</div>}
        </div>
      )}
    </>
  );
}
