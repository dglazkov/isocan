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

import type { CanvasContents, Item } from "./model.ts";
import type { Operation } from "./ops.ts";
import { DRAWING_MIME } from "./drawing.ts";
import { ANNOTATES_PROP } from "./annotation.ts";
import { TEXT_KIND } from "./textnode.ts";
import type { Box } from "./annotation.ts";
import type { Placement } from "./ops.ts";
import { OpValidationError } from "./errors.ts";
import { extendedRectForKind, labelRoomForKind, SNAP_DEFAULT_GAP } from "./snap-v2.ts";

/** Gap between a new item and its anchor, and the step the search moves in. */
export const PLACEMENT_GAP = 40;

/**
 * How close two items may sit before they count as on top of each other.
 * Not zero: items a pixel apart are technically not overlapping and read as a
 * mistake anyway.
 */
export const PLACEMENT_CLEARANCE = 12;

/** How far the search will look before giving up and going round the side. */
const MAX_RINGS = 14;

/**
 * **Where a thread anchored to an item lands** — just off its TOP-RIGHT
 * corner, as an offset from the item's origin.
 *
 * In core because both surfaces must agree, and until this existed they did
 * not: `⇧C` in the app anchored at `{0, 0}` under a comment claiming "where a
 * thread anchored by the CLI lands too, so both surfaces agree", while
 * `isocan comment add --item` had always used `{width + 12, 0}` — the same
 * corner, but a nudge past it in WORLD units, which is a different number of
 * screen pixels at every zoom. One function now, called by both, and the
 * corner ITSELF: a corner is the same place at every zoom, and the pin's own
 * clearance is screen-measured where it belongs (`PIN_NUDGE` in the app).
 *
 * Not the top-left, which is the NAME's end of that edge — a pin's body sits
 * above its point, so a thread anchored at the origin covered the item's own
 * title with the conversation about it. Not the bottom-left either, which was
 * the first move away from the title and looked wrong for a reason worth
 * writing down: the bottom-left is where the item's MARKS live, and a pin
 * hanging under them turned one corner into a stack of two unlike things —
 * a mark is a reaction worn on the item, a thread is a conversation about it.
 * They read as one pile.
 *
 * So the ends divide by kind rather than by ownership: the item's own facts
 * live on the top edge (name at the left, version count at the right), what
 * people *wore* on it sits under the bottom-left, and what people *said*
 * about it hangs off the top-right corner, outside the item, where it covers
 * neither the title nor the content nor the marks.
 */
export function anchorOffset(item: { width: number; height: number }): {
  x: number;
  y: number;
} {
  return { x: item.width, y: 0 };
}

/**
 * **A thread anchored at a point ON an item**, from fractions of its size —
 * `{0.62, 0.81}` is 62% across and 81% down. The model stores an offset from
 * the item's origin (`CommentThread`), and this is the one conversion: a
 * critic's note (`isocan critique note --at`) and `isocan comment add --item
 * --at` both call it, so a pin placed at a point means the same place from
 * both. Fractions rather than pixels because an agent reads HTML, not a
 * rendering, and "the bottom third" is what it can honestly say. Outside
 * 0–1 is refused: a point off the item is not a point on it.
 */
export function anchorAtFraction(
  item: { width: number; height: number },
  at: { x: number; y: number },
): { x: number; y: number } {
  for (const v of [at.x, at.y]) {
    if (!Number.isFinite(v) || v < 0 || v > 1) {
      throw new RangeError(`--at takes fractions of the item's size, each 0 to 1 (0,0 is its top-left, 1,1 its bottom-right) — not ${at.x},${at.y}`);
    }
  }
  return { x: Math.round(at.x * item.width), y: Math.round(at.y * item.height) };
}

/** And back: where an anchored thread sits on its item, as fractions of the
 *  item's size, rounded to two places — what a note is read back as. */
export function fractionOfAnchor(
  item: { width: number; height: number },
  offset: { x: number; y: number },
): { x: number; y: number } {
  const of = (v: number, size: number) => (size > 0 ? Math.round((v / size) * 100) / 100 : 0);
  return { x: of(offset.x, item.width), y: of(offset.y, item.height) };
}

/** Anything already taking up room — an item, or one just placed this pass. */
export type Placed = Box;

export const overlaps = (a: Box, b: Box, pad: number): boolean =>
  a.x < b.x + b.width + pad &&
  b.x < a.x + a.width + pad &&
  a.y < b.y + b.height + pad &&
  b.y < a.y + a.height + pad;

/**
 * Where a new item can sit without landing on anything.
 *
 * Deliberately a REQUEST, not an instruction: the spot asked for is honoured
 * exactly whenever it is free, and only a collision moves it. So `--at 0,0`
 * onto empty canvas still lands at 0,0, and dropping six files no longer
 * builds a pile.
 *
 * The search walks outward on a lattice of the item's own size plus the gap,
 * so displaced items line up with each other instead of scattering, and takes
 * the nearest free cell — with ties broken in reading order, right before
 * down before left before up, because a canvas is read like a page.
 *
 * Deterministic given canvas state, which is what lets it run inside the
 * reducer. It is also what makes a batch work: each `item.add` is applied in
 * turn, so the second file's search already sees the first one land.
 */
export function nearestFreeSpot(
  want: Box,
  occupied: Placed[],
  /**
   * Confine the search to this box — an area's inner region
   * (`core/area.ts`). A cell that would poke outside it is not a spot, and
   * a region too full to hold the item answers with its own top-left rather
   * than with somewhere outside it, because "inside the area" is the whole
   * request and a spot beyond its edge would quietly break it.
   */
  within?: Box,
): { x: number; y: number } {
  const inside = (box: Box) =>
    within === undefined ||
    (box.x >= within.x &&
      box.y >= within.y &&
      box.x + box.width <= within.x + within.width &&
      box.y + box.height <= within.y + within.height);
  const clear = (box: Box) =>
    inside(box) && !occupied.some((item) => overlaps(box, item, PLACEMENT_CLEARANCE));
  if (clear(want)) return { x: want.x, y: want.y };

  const stepX = want.width + PLACEMENT_GAP;
  const stepY = want.height + PLACEMENT_GAP;
  // Reading order, so a tie goes to the right of the thing it collided with.
  const order = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const;

  for (let ring = 1; ring <= MAX_RINGS; ring++) {
    const cells: { dx: number; dy: number }[] = [];
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === ring) cells.push({ dx, dy });
      }
    }
    cells.sort((a, b) => {
      const da = a.dx * a.dx + a.dy * a.dy;
      const db = b.dx * b.dx + b.dy * b.dy;
      if (da !== db) return da - db;
      const rank = (c: { dx: number; dy: number }) =>
        order.findIndex(([ox, oy]) => Math.sign(c.dx) === ox && Math.sign(c.dy) === oy);
      return rank(a) - rank(b);
    });
    for (const { dx, dy } of cells) {
      const box = { ...want, x: want.x + dx * stepX, y: want.y + dy * stepY };
      if (clear(box)) return { x: box.x, y: box.y };
    }
  }

  // Confined and full: the region's own corner, which is at least inside it.
  if (within !== undefined) return { x: want.x, y: want.y };
  // A canvas dense enough to defeat the search still gets a real answer:
  // past the right edge of everything, level with where it was asked for.
  const right = Math.max(...occupied.map((i) => i.x + i.width));
  return { x: right + PLACEMENT_GAP, y: want.y };
}

/**
 * Resolve a placement to concrete world coordinates. Anchored placement puts
 * the new item neatly to the LEFT of the anchor, top-aligned; either form is
 * then nudged clear of anything already there.
 *
 * `exact` is the escape hatch for a position that MEANS something — ink lands
 * where the pen drew it, and an annotation sits over what it annotates, so
 * neither may be tidied away from the thing that gives it its meaning.
 */
export function resolvePlacement(
  canvas: CanvasContents,
  placement: Placement,
  width: number,
  height = 0,
  exact = false,
): { x: number; y: number } {
  let want: { x: number; y: number };
  if ("anchorItemId" in placement) {
    const anchor = canvas.items[placement.anchorItemId];
    if (!anchor) {
      throw new OpValidationError(
        "unknown-anchor",
        `anchor item not found: ${placement.anchorItemId}`,
      );
    }
    want = { x: anchor.x - PLACEMENT_GAP - width, y: anchor.y };
  } else {
    want = { x: placement.x, y: placement.y };
  }

  const occupied = Object.values(canvas.items);
  if (exact || height <= 0 || width <= 0 || occupied.length === 0) return want;
  return nearestFreeSpot({ ...want, width, height }, occupied);
}

/**
 * Whether this item's position MEANS something, and must not be tidied.
 *
 * Two ways a position can mean something. By what the item IS: ink is where
 * the pen drew it, and an annotation sits over the thing it is about — both
 * inherent, so they hold for every op ever logged. And by how it was PLACED:
 * `placement.chosen` says a person pointed at this spot — a click, a drop at
 * the pointer, `--at` — and "commit this here" has to mean here. That rule
 * was first written for text nodes by kind, after words typed touching a
 * note landed somewhere else; it is the gesture that carries the meaning,
 * not the kind, so a dropped file or a paste at the pointer stays put the
 * same way, and a text node placed by anchor (the CLI's default) is still
 * tidied because nobody chose those coordinates. The kind rule for text
 * stays for logs written between the two, which replay the same either way.
 *
 * Lives here, beside the rule it exempts, because two callers need the
 * same answer: the daemon, which resolves the final position before logging,
 * and the reducer, which must reach the same place when the log is replayed.
 * Two implementations of this predicate is two canvases.
 */
export function positionIsMeaningful(op: Extract<Operation, { type: "item.add" }>): boolean {
  if (op.version.mimeType === DRAWING_MIME) return true;
  if (op.properties?.[ANNOTATES_PROP] !== undefined) return true;
  if (!("x" in op.placement)) return false;
  return op.placement.chosen === true || op.properties?.kind === TEXT_KIND;
}

/** The four sides a thing can be put on, in the words a person says. */
export type BesideSide = "left" | "right" | "above" | "below";

/**
 * **"Next to", as arithmetic** — where a box goes so that it sits beside
 * another one, clear of it by the gap, with the other axis centred.
 *
 * In core because BOTH clients have to reach the same spot. The browser's
 * voice dialog resolves a tool call against the canvas it is showing
 * (`runTool` in the talk module) and the standing harness resolves the same
 * call against a listing (`resolveLivePlans` in the voice harness); two
 * implementations of "next to" is two canvases, which is the house rule this
 * function exists to obey.
 * It is also what lets a spoken *"put the note next to the checkout screen"*
 * and any future typed form land on the same pixel.
 *
 * `PLACEMENT_GAP` is the default and is the gap everything else already
 * leaves — a second, differently sized "next to" would look like a bug to
 * anybody who arranged two items by hand.
 *
 * **The cross axis is CENTRED, not aligned to the near edge.** Side by side,
 * two items of different heights read as a pair when their middles line up
 * and as a mistake when their tops do — which is why `isocan align` offers
 * `hcenter`/`vcenter` at all. Top-alignment is what `resolvePlacement` does for a
 * brand-new item, and that is a different question — nothing is being related
 * to anything there, the anchor is just where the person came from.
 *
 * Returns raw coordinates and does NOT dodge whatever is already there:
 * "next to that one" names a place, and quietly landing somewhere else
 * because the spot was busy is how a voice command stops being trustworthy.
 * A caller that wants tidying has `nearestFreeSpot` and can say so.
 */
export function besideBox(
  moving: { width: number; height: number },
  anchor: Box,
  side: BesideSide,
  gap: number = PLACEMENT_GAP,
  opts?: { movingKind?: string; anchorKind?: string },
): { x: number; y: number } {
  const middleY = anchor.y + anchor.height / 2 - moving.height / 2;
  const middleX = anchor.x + anchor.width / 2 - moving.width / 2;
  const movingAbove = opts?.movingKind !== undefined ? labelRoomForKind(opts.movingKind) : 0;
  const anchorAbove = opts?.anchorKind !== undefined ? labelRoomForKind(opts.anchorKind) : 0;
  switch (side) {
    case "left":
      return { x: anchor.x - gap - moving.width, y: middleY };
    case "right":
      return { x: anchor.x + anchor.width + gap, y: middleY };
    case "above":
      return { x: middleX, y: anchor.y - anchorAbove - gap - moving.height };
    case "below":
      return { x: middleX, y: anchor.y + anchor.height + gap + movingAbove };
  }
}

/** Is this one of the four sides, said out loud? The guard a tool call's
 *  free-text argument has to pass before it means anything. */
export function isBesideSide(value: unknown): value is BesideSide {
  return value === "left" || value === "right" || value === "above" || value === "below";
}

const REMOVE_ROW_BAND_TOLERANCE = 24;

interface RemovedClusterMember {
  id: string;
  dx: number;
  dy: number;
  width: number;
  height: number;
  above: number;
}

interface RemovedCluster {
  members: RemovedClusterMember[];
  width: number;
  height: number;
  above: number;
}

function itemKindOf(item: Pick<Item, "properties">): string {
  return item.properties?.kind ?? "document";
}

function buildRemovedCluster(items: readonly Item[], gap: number): RemovedCluster {
  if (items.length === 1) {
    const only = items[0]!;
    const above = labelRoomForKind(itemKindOf(only));
    return {
      members: [{ id: only.id, dx: 0, dy: 0, width: only.width, height: only.height, above }],
      width: only.width,
      height: only.height,
      above,
    };
  }

  const entries = items.map((item, index) => {
    const above = labelRoomForKind(itemKindOf(item));
    const rect: Box = { x: item.x, y: item.y, width: item.width, height: item.height };
    const ext: Box = above > 0 ? { x: rect.x, y: rect.y - above, width: rect.width, height: rect.height + above } : rect;
    return { id: item.id, index, rect, above, ext };
  });

  let hasInternalOverlap = false;
  for (let i = 0; i < entries.length && !hasInternalOverlap; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (overlaps(entries[i]!.ext, entries[j]!.ext, 0)) {
        hasInternalOverlap = true;
        break;
      }
    }
  }

  if (!hasInternalOverlap) {
    const minX = Math.min(...entries.map((e) => e.rect.x));
    const minY = Math.min(...entries.map((e) => e.rect.y));
    const maxRight = Math.max(...entries.map((e) => e.rect.x + e.rect.width));
    const maxBottom = Math.max(...entries.map((e) => e.rect.y + e.rect.height));
    const clusterAbove = Math.max(0, ...entries.map((e) => minY - e.ext.y));
    return {
      members: entries.map((e) => ({
        id: e.id,
        dx: e.rect.x - minX,
        dy: e.rect.y - minY,
        width: e.rect.width,
        height: e.rect.height,
        above: e.above,
      })),
      width: maxRight - minX,
      height: maxBottom - minY,
      above: clusterAbove,
    };
  }

  // Spread overlapping/stacked members in reading order so freed cards never pile up.
  const ordered = [...entries].sort(
    (a, b) =>
      Math.round(a.rect.y / REMOVE_ROW_BAND_TOLERANCE) - Math.round(b.rect.y / REMOVE_ROW_BAND_TOLERANCE) ||
      a.rect.x - b.rect.x ||
      a.index - b.index,
  );
  let cursorX = 0;
  let maxHeight = 0;
  let clusterAbove = 0;
  const members: RemovedClusterMember[] = [];
  for (const e of ordered) {
    members.push({ id: e.id, dx: cursorX, dy: 0, width: e.rect.width, height: e.rect.height, above: e.above });
    cursorX += e.rect.width + gap;
    if (e.rect.height > maxHeight) maxHeight = e.rect.height;
    if (e.above > clusterAbove) clusterAbove = e.above;
  }
  return {
    members,
    width: Math.max(0, cursorX - gap),
    height: maxHeight,
    above: clusterAbove,
  };
}

/** Result of planning collision-aware positions for members removed from surviving groups. */
interface RemovedMemberPlacementPlan {
  positions: Map<string, { x: number; y: number }>;
  movedOutsideIds: string[];
  keptPlaceIds: string[];
}

/**
 * Collision-aware placement for members removed from **surviving** donor groups
 * (OS1 `0f3c842e`): donor groups that still have remaining children have already
 * been refitted, and freed member clusters are placed just outside their donor
 * (preferring right, then below, then left, then above, honoring gap + label room,
 * with `nearestFreeSpot` fallback). Members whose donor group dissolved or emptied
 * stay in place.
 */
export function planRemovedMemberPlacement(
  canvas: CanvasContents,
  donorByRoot: ReadonlyMap<string, string>,
  freedIds: readonly string[],
  opts: { gap?: number } = {},
): RemovedMemberPlacementPlan {
  const gap = opts.gap ?? SNAP_DEFAULT_GAP;
  const positions = new Map<string, { x: number; y: number }>();
  const movedOutsideIds: string[] = [];
  const keptPlaceIds: string[] = [];

  const remainingByGroup = new Map<string, number>();
  for (const item of Object.values(canvas.items)) {
    if (item.containerId) {
      remainingByGroup.set(item.containerId, (remainingByGroup.get(item.containerId) ?? 0) + 1);
    }
  }

  const clustersByDonor = new Map<string, Item[]>();
  for (const id of freedIds) {
    const item = canvas.items[id];
    if (!item) continue;
    const donorId = donorByRoot.get(id);
    const donor = donorId ? canvas.items[donorId] : undefined;
    const donorSurvives = Boolean(donor && (remainingByGroup.get(donor.id) ?? 0) > 0);
    if (!donorSurvives || !donor) {
      keptPlaceIds.push(id);
      continue;
    }
    const list = clustersByDonor.get(donor.id) ?? [];
    list.push(item);
    clustersByDonor.set(donor.id, list);
  }

  const placedObstacles = new Map<string, Box>();

  for (const [donorId, clusterItems] of clustersByDonor) {
    const donor = canvas.items[donorId]!;
    const cluster = buildRemovedCluster(clusterItems, gap);
    const clusterIds = new Set(clusterItems.map((it) => it.id));
    const targetParent = clusterItems[0]!.containerId ?? null;

    const obstacles: Box[] = [];
    for (const item of Object.values(canvas.items)) {
      if (clusterIds.has(item.id)) continue;
      if ((item.containerId ?? null) !== targetParent) continue;
      const placed = placedObstacles.get(item.id);
      if (placed) {
        obstacles.push(placed);
      } else {
        obstacles.push(
          extendedRectForKind({ x: item.x, y: item.y, width: item.width, height: item.height }, itemKindOf(item)),
        );
      }
    }

    const donorBox: Box = { x: donor.x, y: donor.y, width: donor.width, height: donor.height };
    const donorAbove = labelRoomForKind(itemKindOf(donor));
    const candidates: Array<{ x: number; y: number }> = [
      { x: donorBox.x + donorBox.width + gap, y: donorBox.y },
      { x: donorBox.x, y: donorBox.y + donorBox.height + gap + cluster.above },
      { x: donorBox.x - gap - cluster.width, y: donorBox.y },
      { x: donorBox.x, y: donorBox.y - donorAbove - gap - cluster.height },
    ];

    const isClear = (origin: { x: number; y: number }): boolean => {
      const extBox: Box = {
        x: origin.x,
        y: origin.y - cluster.above,
        width: cluster.width,
        height: cluster.height + cluster.above,
      };
      return !obstacles.some((obs) => overlaps(extBox, obs, Math.max(0, gap - 1)));
    };

    let chosen = candidates.find(isClear);
    if (!chosen) {
      const fallback = nearestFreeSpot(
        {
          x: donorBox.x + donorBox.width + gap,
          y: donorBox.y - cluster.above,
          width: cluster.width,
          height: cluster.height + cluster.above,
        },
        obstacles,
      );
      chosen = { x: fallback.x, y: fallback.y + cluster.above };
    }

    for (const m of cluster.members) {
      const pos = { x: Math.round(chosen.x + m.dx), y: Math.round(chosen.y + m.dy) };
      positions.set(m.id, pos);
      movedOutsideIds.push(m.id);
      placedObstacles.set(m.id, {
        x: pos.x,
        y: pos.y - m.above,
        width: m.width,
        height: m.height + m.above,
      });
    }
  }

  return { positions, movedOutsideIds, keptPlaceIds };
}

/** Plain-English summary matching whether freed members moved outside surviving donors (OS1 `7292a0e6`). */
export function formatRemovePlacementNote(movedOutsideCount: number, keptPlaceCount: number): string {
  const plural = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;
  if (movedOutsideCount === 0) {
    return `${plural(keptPlaceCount)} left their group and kept their place.`;
  }
  if (keptPlaceCount === 0) {
    return `${plural(movedOutsideCount)} left their group and moved just outside it.`;
  }
  return `${plural(movedOutsideCount)} left their group and moved just outside it; ${plural(keptPlaceCount)} kept their place.`;
}
