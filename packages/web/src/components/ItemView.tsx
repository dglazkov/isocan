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

import { localToolDoor } from "../lib/localTool.ts";
import { groupContentBox, groupCellBox, groupGridNeedsRoom, groupChildren, groupAncestors, groupScopedRoot, groupDropTarget, groupDropPolicy, groupTransformClosure, groupStackBox, isGroupItem, reachHeld } from "@isocan/core";
import { frameGap, groupsEnabled, enterCanvasGroup, scopedHit } from "../lib/canvasgroups.ts";
import { Suspense, lazy, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CanvasActivation } from "../lib/canvasActivation.ts";
import { pressSelection } from "../lib/press.ts";
import { Markdown } from "../lib/markdown.tsx";
import type { Actor, Item, ItemVersion, Neighbour, PresenceSession } from "@isocan/core";
import {
  backingOf,
  isDesignSystem,
  BROWSER_MIME,
  DOC_MIME,
  googleDocId,
  googleDocPreviewUrl,
  memoryOf,
  memoryPatch,
  annotationsOf,
  isAnnotation,
  isArea,
  isCanvasItem,
  canvasIdOf,
  automaticCanvasTarget,
  sourceOf,
  areaGrid,
  areaInner,
  areaTint,
  itemsIn,
  AREA_TITLE_HEIGHT,
  isDrawingItem,
  isSlide,
  moduleMarks,
  noteTarget,
  isTextItem,
  reactionPointsOf,
  SLIDE_EMOJI,
  textFaceOf,
  textDrawSize,
  textStyleOf,
  textStackOf,
  textInkOf,
  textFontOf,
  textColourOf,
  parseUriList,
  renamedFilename,
  titleRoom,
  paperOf,
  FACE_PROP,
  NAMED_FACE_IDS,
  activeFaceIdOf,
  faceLabel,
  newGroupId,
  visualFaceOf,
  warmFacesOf,
  clickFromMessage,
  type ItemFaceId,
  type NamedFaceId,
} from "@isocan/core";
import { blobUrl, readBlobText } from "../lib/api.ts";
import { loadTextFont } from "../lib/textfont.ts";
import { useOnScreen } from "../lib/onscreen.ts";
import { useLookahead } from "../lib/lookahead.ts";
import { useContentOrigin } from "../lib/contentBase.ts";
import { itemFrame, useFrameSrc } from "../lib/frame.ts";
import { readabilityBand, showsLiveFrame, useHtmlSnapshot } from "../lib/htmlsnapshot.ts";
import { sendPrototypeClick } from "../lib/prototypeclick.ts";
import { takeLiveFlip } from "../lib/deckflip.ts";
import { FrameAnchor, anchored, anchorFromMessage, nextSpot, type FrameSpot } from "../lib/frameanchor.ts";
import { fetchBlobText, peekBlobText, type TextLoad } from "../lib/blobtext.ts";
const DesignSystemView = lazy(() => import("./DesignSystemView.tsx").then((module) => ({ default: module.DesignSystemView })));
import { useUiStore } from "../stores/uiStore.ts";
import { useSettledScaleStore } from "../stores/viewportStore.ts";
import { useGistStore } from "../stores/gistStore.ts";
import { publishDrag, sendEchoed, setNotice, useCanvasStore } from "../stores/canvasStore.ts";
import { actorColorIn, useActorColors } from "../lib/colors.ts";
import { prepareSnapTargets, snapBox, unionBox } from "../lib/snap.ts";
import { COUNTER_SCALED_CSS, nameRoomCss, TEXT_MARK_CSS, UNDER_ROW_CSS, underSlotFor, Z_GIST, Z_ICON, Z_LEGIBLE, Z_MARK, Z_NAME, Z_ROOMY, Z_SPELL, zoomDecisions, type ZoomHeld } from "../lib/chrome.ts";
import { useNavigate } from "react-router-dom";
import { itemPath, nodeCapabilitiesFor, workbenchItemPath } from "@isocan/core";
/**
 * **A canvas placed on a canvas is rare, so it is not in every first visit.**
 * The card pulls the other canvas's snapshot, lays out its items as blocks and
 * refreshes on a timer — a real component for a gesture most canvases never
 * use. It arrives when one is actually on screen.
 */
const CanvasPreviewBoundary = lazy(() => import("./CanvasPreviewBoundary.tsx").then((m) => ({ default: m.CanvasPreviewBoundary })));
const CanvasCard = lazy(() => import("./CanvasCard.tsx").then((m) => ({ default: m.CanvasCard })));
// A group band's Stack button, or a stacked group's whole pile (phase 4).
const GroupBand = lazy(() => import("./GroupBand.tsx"));
import { iconKindFor, kindNoun } from "../lib/kinds.ts";
import { moduleRendererFor } from "../modules.ts";
import { fileMarkTip } from "../lib/backing.ts";
import { ItemBoundary } from "./ItemBoundary.tsx";
import { KindIcon } from "./KindIcon.tsx";
import { Reactions } from "./Reactions.tsx";
import { actorNameIn, sessionName, useActorNames } from "../lib/names.ts";
import { useOnWall, useRoundMarks, useSprint, useVotesHiddenOn, voteMark } from "../lib/sprint.ts";
import { useDismissOnOutside } from "../lib/dismiss.ts";
import { beginGroupGesture } from "../lib/groupgestures.ts";
import { DRAG_SLOP } from "../lib/gesture.ts";
import { createMakeRoomDragSession } from "../gestures/makeRoomDrag.ts";
import { NODE_HOLD_LIFT_MS } from "../gestures/nodePress.ts";
import { createResizeModifierSession } from "../gestures/resizeModifiers.ts";
import { useCanEdit } from "../lib/capability.ts";
import { glideToBox } from "../lib/zoomactions.ts";

/** Two presses this close together are one double-press. */
const DOUBLE_PRESS_MS = 450;
/** An item made within this long, by somebody else, arrives with motion. */
const ARRIVAL_MS = 1500;
// How close an edge has to come before it snaps, in SCREEN pixels — the same
// pull at every zoom. Holding Shift mid-drag widens it: the same gesture, more
// magnetic, for when you are aiming at a line rather than a place.
/** A control inside an item keeps its press and its click to itself. One function, ten callers. */
const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
const SNAP_PX = 6;
const SNAP_PX_MAGNETIC = 18;
const MIN_W = 80;
const MIN_H = 60;

/** Four corners pushing outward — the mark every video player and window
 * manager uses for this, so it needs no legend. */
const EXPAND = (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden fill="none"
       stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2H2v4M10 2h4v4M6 14H2v-4M10 14h4v-4" />
  </svg>
);

const EDIT_ICON = (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden fill="none"
       stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.5 2.5l2 2L5 13H3v-2L11.5 2.5z" />
  </svg>
);

const ENTER_ICON = (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden fill="none"
       stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 3l7 7M10 5v5H5M13 3v10H3" />
  </svg>
);

const LEAVE_ICON = (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden fill="none"
       stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 10L3 3M3 8V3h5M13 3v10H3" />
  </svg>
);

const FIT_ICON = (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden fill="none"
       stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3" />
    <circle cx="8" cy="8" r="1.5" />
  </svg>
);

/** The title row's height on screen: 11px type at 1.4 line height, as the
 *  stylesheet sets it. Used to work out the world band a name occupies. */
const TITLE_STRIP_PX = 16;
/** Clear space left before whatever the name stopped for, so a reaching name
 *  does not touch the thing it yielded to. */
const TITLE_GAP_PX = 8;
/**
 * **The canvas ON SCREEN**, which while the scrubber stands in the past is the
 * past (cleanup RP-5, 27 Sep 2026). A selector describing what an item DRAWS
 * asks this one, never `s.canvas`: the live replica keeps streaming under the
 * past, so it disagrees about anything changed since — and for anything
 * deleted since, core's `groupAncestors` throws `unknown-item`, which is how
 * scrubbing back past a deletion drew a blank page.
 */
const shown = (s: ReturnType<typeof useCanvasStore.getState>) => s.past?.canvas ?? s.canvas;

import { usePresentation, currentPresentation } from "../lib/canvasPresentation.ts";
import { presentedItem, presentedCanvas, presentedOffset } from "../lib/presentation.ts";

const DesignRecordFace = lazy(() => import("./DesignRecordFace.tsx").then((module) => ({ default: module.DesignRecordFace })));



function ItemViewInner({
  item,
  canvasId,
  actor,
  settling = false,
}: {
  item: Item;
  canvasId: string;
  actor: Actor;
  /**
   * A change to this item has been waiting on the home longer than it should.
   *
   * A prop rather than a hook here on purpose: lateness is a function of the
   * clock, so it needs a ticking timer, and one per item on a canvas of two
   * hundred would be two hundred timers to say one thing. The viewport keeps
   * the single timer and hands down the answer.
   */
  settling?: boolean;
}) {
  const navigate = useNavigate();
  const activateItem = useContext(CanvasActivation);
  const presentation = usePresentation();
  const detail = presentation?.items[item.id]?.detail;
  const display = presentedItem(item, presentation);
  /**
   * **A live item is only live while it is somewhere near the window** (the
   * 6 September freeze, second half).
   *
   * The Chat panel's thumbnails were gated first, and that was the smaller
   * half: `CanvasViewport` maps EVERY item to one of these unconditionally,
   * so a canvas of six HTML screens holds six real documents from the moment
   * it loads, on screen or not, focused or not. On the canvas that froze
   * that came to 4.6MB of HTML — one item a 3.3MB photo gallery — and images
   * decode to a great deal more than they download as.
   *
   * The margin is a screen's worth rather than the thumbnail's 200px: on a
   * canvas you arrive somewhere by panning, and content should be there when
   * you get there rather than appearing after you stop.
   */
  const { ref: liveRef, onScreen: observedNearWindow } = useOnScreen<HTMLDivElement>("800px");
  const inLookahead = useLookahead(item.id);
  const nearWindow = observedNearWindow || inLookahead;
  const colors = useActorColors();
  const names = useActorNames();
  // The curtain applies to the WALL — the Vote sheet's contents — and only
  // there; a note on the Brief keeps its byline while a sketch hides its own.
  const votesHidden = useVotesHiddenOn(item);
  const { state: sprint } = useSprint();
  const mark = voteMark(sprint);
  // On the wall during a vote: where a dot may be placed.
  const wall = useOnWall(item);
  const onWall = mark !== null && wall;
  // Every mark that draws as a dot here: the sprint's, and a module round's.
  const roundMarks = useRoundMarks(item);
  const dotMarks = useMemo(
    () => (mark === null ? roundMarks : [mark, ...roundMarks.filter((m) => m !== mark)]),
    [mark, roundMarks],
  );
  // Pack all per-item UI flags into ONE primitive bitmask selector so each
  // ItemView registers 1 Zustand listener instead of 14.
  const uiFlags = useUiStore((s) => {
    const selLen = s.selectedItemIds.length;
    const isSelected = selLen > 0 && s.selectedItemIds.includes(item.id);
    const isSole = selLen === 1 && s.selectedItemIds[0] === item.id;
    const isParentSel = Boolean(item.containerId && selLen === 1 && s.selectedItemIds[0] === item.containerId);
    const isLifted = !!(s.drag?.lift?.includes(item.id) || s.groupPreview?.lift?.includes(item.id) || s.holdLiftedId === item.id);
    const aimCode =
      s.aim?.itemId === item.id ? 1 :
      s.aim?.inside === item.id ? 2 :
      item.containerId && s.aim?.among === item.containerId ? 3 : 0;
    return (
      (isSelected ? 1 : 0) |
      (isSole ? 2 : 0) |
      (isParentSel ? 4 : 0) |
      (isLifted ? 8 : 0) |
      (s.groupDropTargetId === item.id ? 16 : 0) |
      (s.groupDropOutId === item.id ? 32 : 0) |
      (s.enteredItemId === item.id ? 64 : 0) |
      (s.renamingItemId === item.id ? 128 : 0) |
      (s.peekedItemId === item.id ? 256 : 0) |
      (s.commentMode ? 512 : 0) |
      (s.hoveredItemId === item.id ? 1024 : 0) |
      (s.selectedItemIds.length > 1 ? 2048 : 0) |
      (aimCode << 12)
    );
  });
  const selected = (uiFlags & 1) !== 0;
  const soleSelection = (uiFlags & 2) !== 0;
  const parentSelected = (uiFlags & 4) !== 0;
  const lifted = (uiFlags & 8) !== 0;
  const dropTarget = (uiFlags & 16) !== 0;
  const dropOut = (uiFlags & 32) !== 0;
  const entered = (uiFlags & 64) !== 0;
  const renaming = (uiFlags & 128) !== 0;
  const peeked = (uiFlags & 256) !== 0;
  const commentMode = (uiFlags & 512) !== 0;
  const hovered = (uiFlags & 1024) !== 0;
  const manySelected = (uiFlags & 2048) !== 0;
  const aimCode = (uiFlags >> 12) & 3;
  // What a press here would take (core `groupAim`), never CSS `:hover`.
  const aimed = aimCode === 1 ? " hover-target" : aimCode === 2 ? " reach-inside" : aimCode === 3 ? " reach-among" : "";

  const drag = useUiStore((s) => (s.drag?.itemIds.includes(item.id) ? s.drag : null));
  const makeRoom = useUiStore((s) => s.makeRoomOffsets?.get(item.id) ?? null);
  const resize = useUiStore((s) => (s.resize?.itemId === item.id ? s.resize : null));
  const groupBox = useUiStore((s) => s.groupPreview?.boxes.get(item.id));
  const canEdit = useCanEdit();
  /**
   * **Arrival motion** (motion note, recommendation 2): an item that
   * appears from somebody else comes in over a few frames rather than
   * popping fully formed between one frame and the next — kind 1,
   * skippable, guarded by reduced motion in the stylesheet. Decided once,
   * at mount: an item is new if it was made in the last moment and not by
   * you; yours arrive where you put them and need no announcement.
   */
  const arrived = useRef(Date.now() - Date.parse(item.createdAt) < ARRIVAL_MS && item.createdBy.id !== actor.id);
  // A remote session holding this item shows as an outline in their color.
  // O(1) WeakMap index per sessions array so 250 items don't linear-scan on every 30Hz cursor move.
  const remoteHolder = useCanvasStore((s) => selectionHolderByItem(s.sessions).get(item.id) ?? null);
  const worker = useWorkingSession(item.id);
  const seenVersion = useRef(item.currentVersionId);
  const [contentChanged, setContentChanged] = useState(false);
  useEffect(() => {
    const changed = seenVersion.current !== item.currentVersionId;
    seenVersion.current = item.currentVersionId;
    if (changed && item.updatedBy.id !== actor.id) setContentChanged(true);
  }, [item.currentVersionId, item.updatedBy.id, actor.id]);
  useEffect(() => {
    if (!contentChanged) return;
    const timer = setTimeout(() => setContentChanged(false), 2400);
    return () => clearTimeout(timer);
  }, [contentChanged, item.currentVersionId]);
  // When the label was last pressed, for spotting a double-press on it.
  const labelPress = useRef(0);

  const x = (groupBox?.x ?? display.x + (drag?.dx ?? 0) + (resize?.dx ?? 0)) + (makeRoom?.dx ?? 0);
  const y = (groupBox?.y ?? display.y + (drag?.dy ?? 0) + (resize?.dy ?? 0)) + (makeRoom?.dy ?? 0);
  // A stacked group is drawn as one card at its own origin; its frame is kept.
  const stackBox = groupStackBox(item);
  const width = stackBox?.width ?? groupBox?.width ?? resize?.width ?? display.width;
  const height = stackBox?.height ?? groupBox?.height ?? resize?.height ?? display.height;
  const current = item.versions.find((v) => v.id === item.currentVersionId) ?? item.versions[0]!;
  const inheritedFace = useCanvasStore((s) => {
    if (item.properties[FACE_PROP]) return item.properties[FACE_PROP];
    const c = shown(s);
    if (!c || !item.containerId) return null;
    for (const ancestor of groupAncestors(c, item.id)) {
      if (ancestor.properties[FACE_PROP]) return ancestor.properties[FACE_PROP];
    }
    return null;
  });
  const activeFaceId = (inheritedFace as ItemFaceId | null) ?? activeFaceIdOf(item, current);
  const visual = visualFaceOf(current, activeFaceId);
  const stackDepth = Math.min(item.versions.length - 1, 2);
  // An item's chrome — its name and its version count — is UI, not content:
  // it should stay the size of a label however far out you zoom, the way the
  // comment pins do. Inside the scaled world that means counter-scaling.
  // Counter-scaled by CSS from the world's `--scale`, so zooming moves it
  // without a render — see `zoomDecisions`.
  const chrome = COUNTER_SCALED_CSS;
  // What each zoom rule answered last render, for core's hysteresis
  // (`holdsAtZoom`): an item resting on a threshold keeps what it has rather
  // than blinking it on every sub-pixel wobble. Per item, never global.
  const held = useRef<ZoomHeld>({}).current;
  // The zoom, as the decisions it drives here and nothing finer — so this item
  // re-renders when one of them flips, not on every step of a zoom.
  // Semantic Zoom's summary of this item, when the experiment's chunk put one
  // here: a text node's mark, or a group's or an area's card with its
  // members' type size, which the zoom turns into `Z_GIST`.
  const gistEntry = useGistStore((s) => s[item.id]);
  const zoom = useSettledScaleStore((s) => zoomDecisions(item, width, height, s.scale, held, gistEntry?.px));
  const roomy = (held.r = (zoom & Z_ROOMY) !== 0);
  // The members cannot be read: the summary card shows inside the frame, and
  // the frame rises over them (`.gisted`). Never for a stacked group's card.
  const gisted = !stackBox && !(held.g = (zoom & Z_GIST) === 0);
  // Which of the icon and the name the title row keeps. The rule lives in
  // lib/chrome.ts (`titleRow`) so a test can reach it without a browser — there
  // is no floor, and chrome.test.ts is where that is held. The ROOM the name
  // gets is CSS, from `--w` and `--scale` (`nameRoomCss`).
  const row = { icon: (zoom & Z_ICON) !== 0, name: (zoom & Z_NAME) !== 0 };

  /**
   * **A hovered name reaches into the empty space beside it.**
   *
   * The label is clipped to the card, so anything longer reads as
   * "White Lot…" and a canvas of screens becomes a canvas of things whose
   * names you have to click to learn. The room to the right is usually empty
   * — this uses it, and stops where something is actually in the way.
   *
   * **Hover only.** One thing is hovered at a time, so at most one name is
   * reaching. Selection is the opposite: a marquee over nine items would have
   * nine names reaching over each other, and the arrangement that reads as
   * "these nine" would become unreadable exactly when you asked to see it.
   *
   * Computed only while hovered, so the scan costs nothing on a still canvas
   * — and `titleRoom` is in core, because it is geometry that is wrong in one
   * direction at one zoom level and a browser is a poor place to learn that.
   */
  const mayReach = !renaming && !manySelected && (hovered || selected);
  // The one or two items that may reach follow the settled scale; the rest do not.
  const reachScale = useSettledScaleStore((st) => (mayReach ? st.scale : 1));
  const reach = useCanvasStore((st) => {
    if (!mayReach) return null;
    // The neighbours DRAWN beside it, which in the past are the past's.
    const all = shown(st)?.items;
    if (!all) return null;
    const chosen = useUiStore.getState().selectedItemIds;
    // The title row's height in world units. The row is counter-scaled, so
    // its SCREEN height is fixed (11px type at 1.4 line height) and the world
    // band it covers grows as you zoom out — which is exactly when labels
    // start reaching across neighbours, so the conversion matters.
    const strip = TITLE_STRIP_PX / reachScale;
    const others: Neighbour[] = [];
    for (const other of Object.values(all)) {
      if (other.id === item.id) continue;
      others.push({
        x: other.x,
        y: other.y,
        width: other.width,
        height: other.height,
        /* A selected neighbour is showing its own name in the band this one
           wants. Read from the ui store rather than subscribed to: every item
           subscribing to the selection array would re-render the whole canvas
           on every click, and this only has to be right at the moment a hover
           begins — which re-renders this item and re-runs the selector. */
        titled: chosen.includes(other.id),
      });
    }
    return titleRoom(item, others, strip, TITLE_GAP_PX / reachScale);
  });
  const kind = iconKindFor(item);
  /**
   * **The mark that says what this is, once the chrome has gone** (7 Sep 2026).
   *
   * `.item-titlebar` is `display: none` below `hasRoomForChrome`, and the kind
   * icon lives in it — so at exactly the zoom where a wall of cards is hardest
   * to read, every signal of what each one IS disappears at once. Dion asked
   * for "clear differences based on the type of node"; this is where the
   * difference actually went.
   *
   * Not the border, which was the obvious answer and the wrong one. Border
   * carries what a thing IS and outline carries what is HAPPENING to it, and
   * `--accent` means "this one, wherever you are pointing at it from" — the
   * files panel row and the minimap peek use it too. Colouring hover by type
   * would spend that invariant, and it would be a fourth colour language on
   * pixels that already carry three.
   *
   * **Pictures are exempt.** An image, a video and a drawing already say what
   * they are at any size — their small form IS the signal. It is the pale
   * rectangles that become indistinguishable: a document, a screen, a site, a
   * canvas card. So the mark stands in for content that has stopped saying
   * what it is, which is the same rule `textIsLegible` already applies to
   * words.
   */
  const picture = kind === "image" || kind === "video" || kind === "drawing";
  // Where this item belongs on disk, and what this machine's disk says —
  // the canvas fact and the per-machine one, kept apart by `backingOf`.
  const disk = useCanvasStore((s) => s.backing);
  const backing = backingOf(item, disk.bound, (path) => disk.onDisk[path] ?? null);
  // A canvas placed here carries a site's blob (an address) and is told
  // apart by kind: it is a picture of a place, not a live frame, and it
  // opens in a tab rather than being entered (`core/canvasitem.ts`).
  const isCanvas = isCanvasItem(item);
  // Whether that canvas's context is read here (memory phase 3), asked once.
  const memory = memoryOf(item);
  const isBrowser = current.mimeType === BROWSER_MIME && !isCanvas;
  const source = sourceOf(item);
  // A doorway: this item points somewhere else — a canvas card, a live site, a
  // Google Doc — and wears a dashed border in its own colour so a wall of
  // cards says which ones lead away (`.item.away`).
  const away = source !== null || kind === "site";
  // A Google Doc on the canvas (research note, stage 4): the item's words
  // are the record, and LIVE is a mode this browser flips — the `/preview`
  // frame in place of the words, in the same item, never a second one.
  const docId = source && current.mimeType === DOC_MIME ? googleDocId(source) : null;
  const liveDoc = useUiStore((s) => docId !== null && s.liveDocs.includes(item.id));
  const setDocLive = useUiStore.getState().setDocLive;
  // An HTML screen renders its own small WebP snapshot (`useHtmlSnapshot`)
  // when zoomed out — its small form IS the signal, like `picture` above, so
  // it keeps its preview while near the window and needs no `.kind-mark`.
  const htmlScreen =
    visual.mimeType === "text/html" &&
    !item.properties.canvas &&
    !current.designRecord &&
    !liveDoc &&
    !moduleRendererFor(visual.mimeType);
  const caps = useMemo(() => nodeCapabilitiesFor(item, current), [item, current]);
  // What the strip under the item says right now. The rule lives in
  // lib/chrome.ts, where it is argued and tested.
  const underSlot = underSlotFor({
    entered,
    resizing: resize !== null,
    soleSelection,
    interactive: current.mimeType === "text/html" || isBrowser || liveDoc,
  });
  // Ink wears no chrome: a drawing IS its strokes, so the card, the border,
  // and the titlebar step aside until you point at it.
  const isInk = isDrawingItem(item);
  // Words wear no chrome either, and for the same reason ink doesn't: a text
  // node IS its words, so a card around them would be a card around a
  // sentence somebody typed onto a canvas.
  const isText = isTextItem(item);
  // A speaker note names its slide on the canvas (core/slides.ts).
  const noteTargetId = noteTarget(item);
  const noteSlideTitle = useCanvasStore((s) => (noteTargetId ? (shown(s)?.items[noteTargetId]?.title ?? "a slide") : null));
  // Paper turns a caption into an object: see `core/textnode.ts`.
  const paper = isText ? paperOf(item) : null;
  // An area is a sheet things are placed ON: drawn behind everything, and
  // transparent to the pointer except for its title strip and handles, so a
  // tool used inside it still reaches the canvas. See `core/area.ts`.
  const isCanvasGroup = isGroupItem(item);
  const isAreaItem = isArea(item) || isCanvasGroup;
  const displayedGroup = isCanvasGroup ? { ...item, x, y, width, height } : item;
  const groupContent = isCanvasGroup ? groupContentBox(displayedGroup) : null;
  // Both of the canvas on screen — see `shown`. Only a sheet has members or
  // a depth worth asking for, and nothing else reads them.
  const memberCount = useCanvasStore((s) => { const c = shown(s); return c && isCanvasGroup ? groupChildren(c, item.id).length : 0; });
  const groupDepth = useCanvasStore((s) => { const c = shown(s); return isCanvasGroup && c?.items[item.id] ? groupAncestors(c, item.id).length : 0; });
  // The scope you stand in, and every frame around it, is floor: its open
  // space takes a selection box. Any other frame's open space is the group.
  const floor = useUiStore((s) => {
    const c = isCanvasGroup && s.activeGroupId ? useCanvasStore.getState().canvas : null;
    return !!c?.items[s.activeGroupId!] && (s.activeGroupId === item.id || groupAncestors(c, s.activeGroupId!).some((up) => up.id === item.id));
  });
  /** See `picture` above: the mark appears once the chrome has gone, and only
   *  for the kinds whose small form no longer says what they are. A sheet is
   *  excluded because it is a place rather than a thing, and it keeps its own
   *  title. */
  /**
   * **And big enough to read**, which the first cut got wrong.
   *
   * `hasRoomForChrome` hides the chrome below 56x40 on screen, so the mark
   * takes over from there — with no floor of its own it went on drawing all
   * the way down. Seen at 5% zoom on a real canvas: a 16x10 item carrying an
   * 8-pixel glyph, which is not an answer to "what is this", it is a smudge.
   * And two hundred smudges are precisely what the text mark's own comment
   * warns about: "forty oversized glyphs are the same smear in a different
   * hat."
   *
   * Nine pixels is where a stroked 24-viewBox glyph stops being a shape. Below
   * it the honest thing to draw is nothing — the minimap is the view that
   * answers "what is where" at that scale, and it answers it better.
   */
  const kindMark = !roomy && !isText && !picture && !htmlScreen && !isAreaItem && (zoom & Z_MARK) !== 0;
  const tint = isAreaItem ? areaTint(item) : null;
  const grid = isAreaItem ? areaGrid(item) : null;
  const inner = isAreaItem ? areaInner(item) : null!;
  // The words' world size, and whether they are still words at this zoom.
  // Below the cut a node draws ONE mark instead of forty shapes of grey
  // smear — see `textIsLegible` in core for why 5px and not a fade.
  // The DRAWN size, which is the ladder step adjusted for the face — `hand`
  // has a small x-height and is drawn larger so a step still means the zoom
  // the control promised. The composer measures with the same number, so the
  // node lands the shape it looked while being typed.
  const textSize = isText ? textDrawSize(item) : 0;
  // A named font's file is asked for once, and only because a node on this canvas
  // names it (`lib/textfont.ts`). Idempotent, so safe in render.
  if (isText) loadTextFont(textFontOf(item));
  const textLegible = !isText || (held.t = (zoom & Z_LEGIBLE) !== 0);
  // Semantic Zoom's summary, drawn in the opening words' place — only where
  // the words cannot be read, and only when the experiment's chunk put one here.
  const gist = textLegible ? null : gistEntry?.node;
  // Ink about something paints over it — a mark under the thing it marks is
  // not a mark.
  const isMark = isAnnotation(item);
  // Bumping this remounts a browser item's iframe — the reload button. Vite
  // sites refresh themselves over HMR; this is for everything that doesn't.
  const [reloadToken, setReloadToken] = useState(0);
  // Pointer-over on the item itself, so the react `+` can be offered without
  // making somebody select first. Kept local: it is not shared state and has
  // no business on the wire.
  const wearing = Object.keys(item.reactions ?? {}).length > 0;
  /**
   * Is the reaction row TAKING UP ROOM under the item — which is the question
   * the strip below it has to ask, and is not the same as "wearing marks".
   *
   * The row also appears with no marks on it at all, because selecting an item
   * shows the `+`. Clearing only for `wearing` meant a selected, unmarked item
   * drew the `+` straight through "Full screen": the two most likely controls
   * to want on a screen you just clicked, overlapping, on every unmarked item
   * on the canvas.
   *
   * Kept as one named value used by both strips so they cannot disagree — the
   * size strip and the hint strip are two rules that must clear the same row.
   */
  const reactionRow = wearing || selected;
  // Does the under-item line have room to spell the button out beside the
  // icon? Marks count against the room — they share the line — so a marked
  // item drops to the icon sooner instead of running the row off its edge.
  const spellItOut = (held.s = (zoom & Z_SPELL) !== 0);
  // Computed and shown only when this item is the sole selection and at close
  // zoom (`spellItOut`), so unselected cards pay nothing for group face scans
  // and never clutter the canvas when zoomed out.
  const groupFacesKey = useCanvasStore((s) => {
    if (!isCanvasGroup || !soleSelection || !spellItOut) return "";
    const c = shown(s);
    if (!c) return "";
    const found = new Set<string>();
    for (const child of groupChildren(c, item.id)) {
      const ver = child.versions.find((v) => v.id === child.currentVersionId) ?? child.versions[0];
      if (!ver?.faces) continue;
      for (const faceId of NAMED_FACE_IDS) {
        if (ver.faces[faceId]) found.add(faceId);
      }
    }
    return NAMED_FACE_IDS.filter((f) => found.has(f)).join(",");
  });
  const toggleableFaces: NamedFaceId[] =
    !soleSelection || !spellItOut
      ? []
      : isCanvasGroup
        ? groupFacesKey
          ? (groupFacesKey.split(",") as NamedFaceId[])
          : []
        : NAMED_FACE_IDS.filter((f) => current?.faces?.[f] !== undefined);
  const currentToggleFace: ItemFaceId = isCanvasGroup
    ? ((item.properties[FACE_PROP] as ItemFaceId | undefined) ?? (inheritedFace as ItemFaceId | null) ?? toggleableFaces[0] ?? "visual")
    : activeFaceId;
  // Warm alternate faces only for the selected item (or children of a selected group)
  // at close zoom, so non-selected items keep `warm=0` and can swap to static SVG
  // snapshots when zoomed out or panning.
  const warmFaces = useMemo(
    () => ((soleSelection || parentSelected) && spellItOut ? warmFacesOf(current, visual.blobHash) : []),
    [soleSelection, parentSelected, spellItOut, current, visual.blobHash],
  );

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(".resize-handle") ||
      target.closest(".version-badge") ||
      target.closest(".browser-reload") ||
      target.closest(".item-focus-strip") ||
      target.closest(".item-face-toggle")
    )
      return;
    if (entered) return; // entered content owns the pointer

    const ui = useUiStore.getState();
    // Hand, Zoom, and Pen yield the pointer (no stopPropagation) so the gesture
    // bubbles to the viewport — Hand pans, Zoom fits this item, the Pen draws
    // over it — even though it started here.
    if (ui.activeTool === "hand" || ui.activeTool === "zoom" || ui.activeTool === "pen") return;
    // ⌘ (Ctrl off a Mac) reaches the ONE item under the pointer, at any depth
    // (groups-by-hand phase 2). Over a frame's open space it is a selection
    // box among the members instead — and only Select takes a frame by its
    // open space at all — so those presses go on to the canvas.
    const reachOne = reachHeld(e) && groupsEnabled();
    if (isCanvasGroup && !stackBox && frameGap(target) && (reachOne || ui.activeTool !== "select" || commentMode || ui.stamp)) return;
    /**
     * **Placing a dot** (sprint phase 4). While a mark is being placed, a
     * press on a sketch ON THE WALL puts the mark where the press landed, as
     * fractions of the box, so it sits on the same part of the sketch at
     * every zoom. One op — `item.react` with `at` — and the same op the
     * terminal writes with `--at`. A second press moves your dot; the set
     * semantics of a reaction make it one vote either way. A press off the
     * wall is an ordinary press: the wall is where the votes are.
     */
    if (ui.stamp && onWall) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const at = {
        x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
      };
      e.stopPropagation();
      e.preventDefault();
      void sendEchoed(canvasId, actor, { type: "item.react", itemId: item.id, emoji: ui.stamp, on: true, at });
      return;
    }
    if (commentMode) {
      // Anchored comment: store the click as an offset from the item origin.
      const world = screenToWorldPoint(e.clientX, e.clientY);
      ui.setPendingComment({ ...presentedOffset(item, currentPresentation(), world, true), anchorItemId: item.id });
      ui.setCommentMode(false);
      return;
    }

    e.stopPropagation();

    // A second press on the label row starts a rename — the row, not just the
    // text: a short title leaves most of the strip bare, and aiming at five
    // characters is not an affordance. It is caught HERE rather
    // than with an onDoubleClick on the label, because the drag below captures
    // the pointer, and a captured pointer retargets the click and dblclick
    // that follow to the frame — the label would never hear its own event.
    // The count is kept by hand: a pointerdown carries no click count (detail
    // is 0 on pointer events), so the pair has to be recognized by the clock.
    if (canEdit && target.closest(".item-titlebar")) {
      const labelCanvas = useCanvasStore.getState().canvas;
      if (!labelCanvas || groupScopedRoot(labelCanvas, item.id, ui.activeGroupId) === item.id) {
      const now = Date.now();
      if (now - labelPress.current < DOUBLE_PRESS_MS) {
        labelPress.current = 0;
        // Without this the browser's own focus-on-press lands AFTER the field
        // mounts, moving focus off it — the editor would open and blur itself
        // shut inside a frame.
        e.preventDefault();
        ui.setRenaming(item.id);
        return;
      }
      labelPress.current = now;
      }
    }

    const stackCanvas = useCanvasStore.getState().canvas;
    const stackScope = ui.activeGroupId;
    const stack = e.altKey && stackCanvas ? [...new Set(itemsUnder(e.clientX, e.clientY).map((id) => groupScopedRoot(stackCanvas, id, stackScope)).filter((id): id is string => id !== null))] : [];
    if (e.altKey && stackCanvas && stack.length === 0) return;
    const selectionId = e.altKey ? (stack[0] ?? item.id) : reachOne ? item.id : scopedHit(item.id);
    // ⌘ stands in the reached item's group, as if you had stepped in; Esc
    // steps out the way it always has.
    if (reachOne && !e.altKey && (item.containerId ?? null) !== ui.activeGroupId) ui.setActiveGroup(item.containerId ?? null);
    const was = useUiStore.getState().selectedItemIds;
    const from = stack.findIndex((id) => was.includes(id));
    const targetId = stack.length > 1 ? stack[(from + 1) % stack.length]! : selectionId;
    if (!canEdit) {
      // A reader selects; nothing moves under their hand.
      // So Shift can toggle at the press. Selection stays available for
      // context, navigation and group inspection.
      e.shiftKey ? ui.toggleSelect(targetId) : ui.select(targetId);
      return;
    }

    // Dragging a selected item moves the whole selection, Shift or not;
    // a Shift-press adds an unselected one and drags the lot; a plain press
    // selects it alone. Taking a selected item OUT waits for a release that
    // never moved — `lib/press.ts` has the rule and the bug it fixes.
    const chosen = reachOne && !e.shiftKey ? [targetId] : pressSelection(was, targetId, e.shiftKey);
    // What is drawn on a thing travels with it. Otherwise dragging a screen
    // leaves the X you drew on it behind, which is the moment the mark stops
    // meaning anything.
    const canvasNow = useCanvasStore.getState().canvas;
    // An area carries what is on it, the way it carries its annotations: the
    // sheet is the handle for everything placed there, and membership is
    // read off geometry at the moment of the grab (`core/area.ts`).
    const semantic = groupsEnabled() ? beginGroupGesture(chosen) : null;
    // What a chosen area is carrying: its contents ride along flat.
    const carried = (id: string) => {
      const one = canvasNow?.items[id];
      return one && isArea(one) ? itemsIn(canvasNow!, one).map((held) => held.id) : [];
    };
    const dragIds = semantic ? groupTransformClosure(semantic.start.canvas, semantic.roots) : canvasNow
      ? [...new Set(chosen.flatMap((id) => [id, ...annotationsOf(canvasNow, id).map((mark) => mark.id), ...carried(id)]))]
      : chosen;
    if (chosen !== was) ui.setSelection(chosen);
    // What the hand holds — the chosen items, less anything a chosen area is
    // carrying (its contents ride along flat, the way a group's members do).
    const inside = new Set(semantic ? [] : chosen.flatMap(carried));
    const lift = semantic ? semantic.roots : chosen.filter((id) => !inside.has(id));

    const frame = e.currentTarget as HTMLElement;
    frame.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY };
    let moved = false;
    const holdTimer = window.setTimeout(() => {
      if (!moved) useUiStore.getState().setHoldLiftedId(item.id);
    }, NODE_HOLD_LIFT_MS);
    const draggingIds = new Set(dragIds);
    const capturedItems = semantic?.start.canvas.items;
    const capturedMoving = capturedItems ? unionBox(dragIds.map((id) => capturedItems[id]).filter((one) => one !== undefined)) : null;
    const capturedOthers = capturedItems ? Object.values(capturedItems).filter((other) => !draggingIds.has(other.id)) : null;
    const preparedCapturedSnap = capturedOthers ? prepareSnapTargets(capturedOthers) : undefined;
    const makeRoomSession = !semantic && canvasNow
      ? createMakeRoomDragSession({
          movedIds: draggingIds,
          allItems: Object.values(canvasNow.items).map((it) => ({
            id: it.id, x: it.x, y: it.y, width: it.width, height: it.height,
          })),
          onPreviewChange: (offsets) =>
            useUiStore.getState().setMakeRoomOffsets(offsets.size > 0 ? new Map(offsets) : null),
        })
      : null;

    // The last move, so ⌘ or Alt going down or up under a still hand re-reads
    // the destination or make-room displacements at once.
    type MoveSnapshot = Pick<PointerEvent, "clientX" | "clientY" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey">;
    let last: MoveSnapshot | null = null;
    let pendingMove: MoveSnapshot | null = null;
    let moveRaf = 0;
    function applyMove(ev: MoveSnapshot) {
      const ui = useUiStore.getState();
      if (semantic && !semantic.active()) return;
      const scale = ui.viewport.scale;
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < DRAG_SLOP) return;
      if (!moved) {
        window.clearTimeout(holdTimer);
        if (ui.holdLiftedId === item.id) ui.setHoldLiftedId(null);
      }
      if (!moved) semantic?.lift();
      moved = true;
      let dx = (ev.clientX - start.x) / scale;
      let dy = (ev.clientY - start.y) / scale;

      // Align to what is already on the canvas. Shift is read from the MOVE,
      // not the press — Shift at the press is selection (`lib/press.ts`), so
      // Shift held through a drag of the selection moves it AND snaps harder.
      const snapshot = useCanvasStore.getState().canvas;
      const presented = snapshot ? presentedCanvas(snapshot, currentPresentation()).items : {};
      const items = capturedItems ?? presented;
      const moving = semantic
        ? capturedMoving
        : unionBox(dragIds.flatMap((id) => items[id] ?? []));
      if (moving) {
        const others = capturedOthers ?? Object.values(items).filter((other) => !draggingIds.has(other.id));
        const threshold = (ev.shiftKey ? SNAP_PX_MAGNETIC : SNAP_PX) / scale;
        const snap = snapBox(
          { ...moving, x: moving.x + dx, y: moving.y + dy },
          others,
          threshold,
          preparedCapturedSnap && others === capturedOthers ? { prepared: preparedCapturedSnap } : undefined,
        );
        dx += snap.dx;
        dy += snap.dy;
        ui.setGuides(snap.guides, snap.spacing);
        makeRoomSession?.update({ x: moving.x + dx, y: moving.y + dy, width: moving.width, height: moving.height }, ev.altKey);
      }
      let destination: string | null | undefined;
      if (semantic) {
        const point = screenToWorldPoint(ev.clientX, ev.clientY);
        const target = ev.altKey ? null : groupDropTarget(semantic.start.canvas, point, semantic.roots);
        const from = semantic.roots.map((id) => semantic.start.canvas.items[id]?.containerId ?? null);
        // Plain: staying outside the current parent grows it; only a named
        // different destination deliberately changes the relationship. ⌘:
        // the pointer decides, and open canvas (null) is a destination too —
        // the one deliberate way out of a group.
        const to = reachHeld(ev) && !ev.altKey ? (target?.id ?? null) : target?.id;
        destination = to !== undefined && from.some((parent) => parent !== to) ? to : undefined;
        ui.setGroupDropTarget(destination ?? null, destination === null ? from.find((parent) => parent !== null) ?? null : null);
        semantic.move(dx, dy, destination, destination && target ? groupDropPolicy(target, point) : undefined);
      } else ui.setDrag({ itemIds: dragIds, dx, dy, moved, lift });
      // Everyone else on the canvas sees it move (groups-by-hand phase 3).
      publishDrag(lift, dx, dy, destination);
    }
    function flushPendingMove() {
      if (moveRaf) {
        cancelAnimationFrame(moveRaf);
        moveRaf = 0;
      }
      if (pendingMove) {
        const next = pendingMove;
        pendingMove = null;
        applyMove(next);
      }
    }
    function onKey(ev: KeyboardEvent) {
      if (last && moved && (ev.key === "Meta" || ev.key === "Control" || ev.key === "Alt")) {
        pendingMove = null;
        if (moveRaf) { cancelAnimationFrame(moveRaf); moveRaf = 0; }
        applyMove({ clientX: last.clientX, clientY: last.clientY, shiftKey: last.shiftKey, altKey: ev.altKey, metaKey: ev.metaKey, ctrlKey: ev.ctrlKey });
      }
    }
    function onMove(ev: PointerEvent) {
      const snap: MoveSnapshot = {
        clientX: ev.clientX,
        clientY: ev.clientY,
        shiftKey: ev.shiftKey,
        altKey: ev.altKey,
        metaKey: ev.metaKey,
        ctrlKey: ev.ctrlKey,
      };
      last = snap;
      // Coalesce high-frequency pointermove events to at most one snap + store
      // update per animation frame.
      pendingMove = snap;
      if (!moveRaf) {
        moveRaf = requestAnimationFrame(() => {
          moveRaf = 0;
          const next = pendingMove;
          pendingMove = null;
          if (next) applyMove(next);
        });
      }
    }
    function onUp(ev: PointerEvent) {
      flushPendingMove();
      window.clearTimeout(holdTimer);
      publishDrag();
      const state = useUiStore.getState();
      if (state.holdLiftedId === item.id) state.setHoldLiftedId(null);
      // A Shift-click that never became a drag: now it takes the item out.
      if (e.shiftKey && chosen === was && !moved && ev.type === "pointerup") state.toggleSelect(targetId);
      if (semantic) {
        if (ev.type === "pointercancel" || !moved) semantic.cancel();
        else void semantic.commit(canvasId, actor);
        return;
      }
      state.setGuides([]); // the lines belong to the gesture, not the canvas
      // One op per gesture — a group drag is a single undo step. Nothing for
      // a gesture the browser took away, or a press that never moved.
      const final = state.drag;
      const canvas = useCanvasStore.getState().canvas;
      if (ev.type !== "pointerup" || !moved || !final || !canvas) {
        makeRoomSession?.cancel();
        state.setDrag(null);
        return;
      }
      const draggedMoves = final.itemIds.flatMap((itemId) => {
        const dragged = canvas.items[itemId];
        return dragged ? [{ itemId, x: Math.round(dragged.x + final.dx), y: Math.round(dragged.y + final.dy) }] : [];
      });
      const result = makeRoomSession ? makeRoomSession.commit(draggedMoves) : { moves: draggedMoves, pushedCount: 0, toast: null };
      // Fold the final position into the replica BEFORE dropping the drag
      // override — otherwise the item flashes at its old position until the
      // WS echo lands.
      if (result.moves.length) {
        void sendEchoed(canvasId, actor, result.moves.length === 1 ? { type: "item.move", ...result.moves[0]! } : { type: "items.move", moves: result.moves });
      }
      if (result.toast) setNotice(result.toast.message);
      state.setDrag(null);
    }
    // A gesture the browser takes away must not leave guides on screen or an
    // item frozen mid-drag: pointercancel ends it too (`follow`).
    const signal = follow(frame, onMove, onUp);
    if (semantic || makeRoomSession) { window.addEventListener("keydown", onKey, { signal }); window.addEventListener("keyup", onKey, { signal }); }
  }

  function onResizeDown(corner: "nw" | "ne" | "sw" | "se", e: React.PointerEvent) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const handle = e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    const semantic = groupsEnabled() ? beginGroupGesture([item.id]) : null;
    if (semantic) {
      const startPoint = { x: e.clientX, y: e.clientY };
      const original = semantic.start.canvas.items[item.id]!;
      const sx = corner.includes("w") ? -1 : 1;
      const sy = corner.includes("n") ? -1 : 1;
      const anchor = ({ nw: "se", ne: "sw", sw: "ne", se: "nw" } as const)[corner];
      function move(ev: PointerEvent) {
        const scale = useUiStore.getState().viewport.scale;
        semantic!.resize(item.id, original.width + (ev.clientX - startPoint.x) / scale * sx, original.height + (ev.clientY - startPoint.y) / scale * sy, anchor, ev.shiftKey);
      }
      follow(handle, move, (ev) => {
        if (ev.type === "pointercancel") semantic!.cancel();
        else void semantic!.commit(canvasId, actor);
      });
      return;
    }
    const start = { x: e.clientX, y: e.clientY };
    const startRect = { x: item.x, y: item.y, width: item.width, height: item.height };
    const lockAspect = kind === "image" || kind === "video";
    const session = createResizeModifierSession({
      start: startRect,
      handle: corner,
      bounds: { minW: MIN_W, minH: MIN_H },
      lockAspect,
      initialModifiers: { proportional: e.shiftKey, fromCenter: e.altKey },
      onChange: (box) => {
        useUiStore.getState().setResize({
          itemId: item.id,
          width: Math.round(box.width),
          height: Math.round(box.height),
          dx: Math.round(box.x - startRect.x),
          dy: Math.round(box.y - startRect.y),
        });
      },
    });

    function onMove(ev: PointerEvent) {
      const scale = useUiStore.getState().viewport.scale;
      session.update(
        { dx: (ev.clientX - start.x) / scale, dy: (ev.clientY - start.y) / scale },
        { proportional: ev.shiftKey, fromCenter: ev.altKey },
      );
    }
    function onUp(ev: PointerEvent) {
      session.dispose();
      const state = useUiStore.getState();
      const final = state.resize;
      if (ev.type !== "pointercancel" && final && (final.width !== item.width || final.height !== item.height)) {
        const resizeOp = {
          type: "item.resize",
          itemId: item.id,
          width: final.width,
          height: final.height,
        } as const;
        void sendEchoed(canvasId, actor, resizeOp);
        // Corners other than SE (or Option/Alt center-resize) shift the origin.
        if (final.dx !== 0 || final.dy !== 0) {
          const moveOp = {
            type: "item.move",
            itemId: item.id,
            x: Math.round(item.x + final.dx),
            y: Math.round(item.y + final.dy),
          } as const;
          void sendEchoed(canvasId, actor, moveOp);
        }
      }
      state.setResize(null);
    }
    follow(handle, onMove, onUp);
  }

  /**
   * Re-open the words of a text node for typing.
   *
   * The body is fetched from the blob rather than kept in state: what a node
   * says is whatever its CURRENT version says, and that can have been changed
   * a second ago by an agent at a terminal. Reading it at the moment of the
   * edit is the only version of this that cannot open on stale words.
   */
  async function openTextEditor() {
    const ui = useUiStore.getState();
    let body: string;
    try {
      body = await readBlobText(canvasId, current.blobHash);
    } catch {
      // A daemon that will not hand the words over should not open an empty
      // composer over words that still exist — that turns a network blip
      // into a wipe. This read used to check `res.ok` and fall through with
      // `body = ""` when it was false, so a cleared cookie did exactly that
      // wipe, silently. `readBlobText` knocks on the door first and throws
      // for anything still refusing after, so the only way past here is with
      // the real text in hand.
      setNotice("Could not read that text to edit it.");
      return;
    }
    // Editing opens on what the node IS, not on what you last typed.
    ui.setPendingText({
      x: item.x,
      y: item.y,
      itemId: item.id,
      body,
      width,
      height,
      style: textStyleOf(item),
      face: textFaceOf(item),
      colour: textColourOf(item.properties),
      font: textFontOf(item)?.name ?? null,
      // The paper too, or a yellow note re-opens as a white field over its
      // own square — a card on a card, and not the note you double-clicked.
      paper,
    });
  }

  function onDoubleClick(e: React.MouseEvent) {
    const ui = useUiStore.getState();
    // Two quick dots from the Pen are ink, not a request to enter the item.
    if (ui.activeTool === "pen") return;
    // The pointer capture above hands us the label's double-click too; naming
    // a thing is not the same as stepping inside it.
    if (ui.renamingItemId === item.id) return;
    const hitId = scopedHit(item.id);
    const hit = useCanvasStore.getState().canvas?.items[hitId];
    if (hit && isGroupItem(hit)) { enterCanvasGroup(hit.id); e.stopPropagation(); return; }
    if (activateItem?.(item.id)) return;
    // A canvas is a place you go, not a thing you step inside of: the same
    // gesture opens it in a tab. Never in place — a canvas inside a canvas
    // inside a canvas is a maze, and a tab is where a place belongs.
    if (isCanvas && source) {
      window.open(source, "_blank", "noopener");
      return;
    }
    // A text node has nothing to step INSIDE of — the words are the whole of
    // it — so the same gesture that enters a document re-opens the composer
    // on what it says. Editing lands as `item.addVersion`, so every wording
    // is kept and the CLI sees the change like any other.
    if (isText) {
      // A reader cannot re-open the composer on a text node: the words are
      // the whole of it, so there is nothing to step inside of either.
      if (canEdit) void openTextEditor();
      return;
    }
    if (!caps.enter) {
      if (caps.view) navigate(itemPath(canvasId, item.id));
      return;
    }
    ui.setEntered(item.id);
    // The double-click that entered the item is also the browser's
    // select-the-paragraph gesture, and the content stops being
    // `user-select: none` at the same moment — so stepping inside a document
    // arrived with the whole document highlighted. Entering is not selecting.
    window.getSelection()?.removeAllRanges();
  }

  /**
   * Renaming moves the name AND the file under it: what you call a thing on
   * the canvas is what it should be called when it leaves — `isocan get`, a
   * download, the blob's own name. One op, so a rename is one undo, and the
   * canvas picks the next free name if that one is spoken for.
   */
  function rename(next: string) {
    const ui = useUiStore.getState();
    ui.setRenaming(null);
    const title = next.trim();
    if (title === "" || title === item.title) return;
    const canvas = useCanvasStore.getState().canvas;
    const filename = canvas ? renamedFilename(canvas, item.id, title, current.filename) : undefined;
    const op = {
      type: "item.update",
      itemId: item.id,
      patch: { title },
      ...(filename && filename !== current.filename ? { filename } : {}),
    } as const;
    void sendEchoed(canvasId, actor, op);
  }

  return (
    <div
      className={`item${selected ? " selected" : ""}${entered ? " entered" : ""}${drag ? " dragging" : ""}${lifted ? " lifted" : ""}${makeRoom ? " make-room-shifted" : ""}${isInk ? " ink" : ""}${isText ? " textnode" : ""}${paper ? ` paper paper-${paper}` : ""}${isAreaItem ? " area" : ""}${gisted ? " gisted" : ""}${isCanvasGroup ? ` canvas-group${floor ? "" : " pressable"}${stackBox ? " stacked" : ""}` : ""}${dropTarget ? " group-drop-target" : ""}${aimed}${tint ? ` paper-${tint}` : ""}${isMark ? " annotation" : ""}${renaming ? " renaming" : ""}${peeked ? " peeked" : ""}${settling ? " settling" : ""}${reach !== null ? " reaching" : ""}${isSlide(item) ? " slide" : ""}${away ? " away" : ""}${arrived.current ? " arrived" : ""}`}
      data-item-id={item.id}
      data-group-id={isCanvasGroup ? item.id : undefined}
      data-presentation={detail}
      data-content-changed={contentChanged || undefined}
      data-emphasis={presentation?.items[item.id]?.emphasis || undefined}
      tabIndex={detail ? (detail === "marker" ? -1 : 0) : undefined}
      aria-label={detail ? `Explore ${item.title}` : undefined}
      title={detail === "marker" ? item.title : undefined}
      onKeyDown={detail ? (event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault(); event.stopPropagation(); activateItem?.(item.id);
        }
      } : undefined}
      /* One id in the store rather than a flag per item: moving the pointer
         across a canvas re-renders the two items whose state changed, not
         every item on screen. */
      onPointerEnter={() => useUiStore.getState().setHoveredItem(item.id)}
      onPointerLeave={() =>
        useUiStore.setState((st) =>
          st.hoveredItemId === item.id ? { hoveredItemId: null } : st,
        )
      }
      style={{
        ...(isCanvasGroup && !stackBox && !gisted ? { zIndex: -10000 + groupDepth } : {}),
        left: x,
        top: y,
        width,
        height,
        // The box in world units, for the chrome's CSS to size itself from
        // against the world's `--scale` (`nameRoomCss`, `UNDER_ROW`).
        ...({ "--w": width, "--h": height } as React.CSSProperties),
        ...(remoteHolder && !selected
          ? // Counter-scaled like every other ring on an item, and on the
            // same line as selection, so their selection reads as yours does.
            { outline: `calc(2px / var(--scale, 1)) dashed ${actorColorIn(colors, remoteHolder)}`, outlineOffset: "calc(-1px / var(--scale, 1))" }
          : {}),
        ...(worker
          ? ({ "--work-color": actorColorIn(colors, worker.actorId) } as React.CSSProperties)
          : {}),
        ...(isText
          ? ({
              "--text-size": `${textSize}px`,
              // The named font first, its face's stack behind it.
              "--text-face": textStackOf(item),
              "--text-ink": textInkOf(item),
            } as React.CSSProperties)
          : {}),
      }}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      {detail && (worker || remoteHolder) && <span className="presentation-presence">{worker?.name ?? names[remoteHolder!] ?? "Viewing"}</span>}
      {/* The look and the offset live in CSS (`.ply-1`, `.ply-2`): both depend on the zoom and on selection. */}
      {stackDepth >= 1 && <span className="ply ply-1" />}
      {stackDepth >= 2 && <span className="ply ply-2" />}
      {item.versions.length > 1 && roomy && (
        <button
          className="version-badge version-badge-ne"
          style={{ ...chrome, transformOrigin: "top right" }}
          title={`${item.versions.length} versions — show them (S)`}
          onClick={(e) => {
            e.stopPropagation();
            const ui = useUiStore.getState();
            ui.select(item.id);
            ui.setFanned(ui.fannedItemId === item.id ? null : item.id);
          }}
        >
          ×{item.versions.length}
        </button>
      )}
      {isAreaItem && !isCanvasGroup && grid && (
        /* The grid (sprint phase 5): guides between cells and a name per row
           and column, in world units inside the sheet's inner region — the
           storyboard's fifteen frames, the test wall's people × frames. No
           pointer: a cell is geometry, and the sheet lets tools through. */
        <div className="area-grid" aria-hidden>
          {Array.from({ length: grid.cols - 1 }, (_, i) => (
            <span
              key={`c${i}`}
              className="area-grid-line v"
              style={{ left: inner.x - x + ((i + 1) * inner.width) / grid.cols, top: inner.y - y, height: inner.height }}
            />
          ))}
          {Array.from({ length: grid.rows - 1 }, (_, i) => (
            <span
              key={`r${i}`}
              className="area-grid-line h"
              style={{ top: inner.y - y + ((i + 1) * inner.height) / grid.rows, left: inner.x - x, width: inner.width }}
            />
          ))}
          {grid.colNames.map((name, i) => (
            <span
              key={`cn${i}`}
              className="area-grid-name col"
              style={{ left: inner.x - x + (i * inner.width) / grid.cols + 8, top: inner.y - y - 24 }}
            >
              {name}
            </span>
          ))}
          {grid.rowNames.map((name, i) => (
            <span
              key={`rn${i}`}
              className="area-grid-name row"
              style={{ left: inner.x - x + 8, top: inner.y - y + (i * inner.height) / grid.rows + 6 }}
            >
              {name}
            </span>
          ))}
        </div>
      )}
      {isAreaItem && !stackBox && (
        /* The strip is the area's name AND its handle — the one part of the
           sheet that takes the pointer, so it can be grabbed at any zoom
           while the sheet itself lets tools through to the canvas. */
        <div
          className="area-title"
          style={{ height: isCanvasGroup ? (item.groupLayout?.titleHeight ?? 56) : AREA_TITLE_HEIGHT, fontSize: isCanvasGroup ? 24 : Math.round(AREA_TITLE_HEIGHT * 0.6) }}
          title={item.title}
        >
          {item.title}{isCanvasGroup && <small className="group-member-count">{memberCount} items</small>}
        </div>
      )}
      {gisted && gistEntry!.node}
      {isCanvasGroup && <>
        {dropTarget && <span className="group-drop-label" role="status">Add to {item.title}</span>}
        {dropOut && <span className="group-drop-label out" role="status">Out of {item.title}</span>}
        <Suspense fallback={null}><GroupBand item={item} canvasId={canvasId} actor={actor} lifted={lifted} /></Suspense>
        {!stackBox && <>
        <GroupGrid item={displayedGroup} />
        {["north", "south", "east", "west"].map((side) => <span key={side} className={`group-border ${side}`} />)}
        {(item.groupLayout?.briefHeight ?? 0) > 0 && <div className="group-brief" style={{ top: item.groupLayout?.titleHeight ?? 56, height: item.groupLayout?.briefHeight, left: groupContent!.x - x, right: item.groupLayout?.inset ?? 24 }}><GroupBrief canvasId={canvasId} blobHash={current.blobHash} /></div>}
        </>}
      </>}
      {dotMarks.some((m) => reactionPointsOf(item, m).length > 0) && (
        /* The heat map: the mark, drawn where each person put it. Under the
           curtain only YOUR dot shows — you may see where you voted, not
           where anyone else did — and at the bell all of them. Fractions of
           the box, so a dot stays on the part of the sketch it was put on.
           The sprint's mark, and every mark of a module's vote round this
           item sits in (proposed: `rounds`) — one heat map, two callers. */
        <div className="vote-dots" aria-hidden>
          {dotMarks
            .flatMap((m) => reactionPointsOf(item, m).map((dot) => ({ ...dot, mark: m })))
            .filter((dot) => !votesHidden || dot.actorId === actor.id)
            .map((dot) => (
              <span
                key={`${dot.mark}:${dot.actorId}`}
                className={`vote-dot${dot.actorId === actor.id ? " mine" : ""}`}
                style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }}
                title={votesHidden ? "your dot" : (names[dot.actorId] ?? dot.actorId)}
              >
                {dot.mark}
              </span>
            ))}
        </div>
      )}
      {roomy && !resize && (soleSelection || entered) && (caps.view || (caps.edit && canEdit) || caps.enter) && (
        <div
          className="item-focus-strip item-focus-strip-nw"
          style={{ ...chrome, transformOrigin: "left bottom" }}
          role="toolbar"
          aria-label={`${item.title} focus actions`}
          onPointerDown={stop}
          onDoubleClick={stop}
        >
          {caps.view && (
            <button
              type="button"
              className={`focus-strip-btn${spellItOut ? "" : " compact"}`}
              data-tip={spellItOut ? "Enter — Esc comes back" : "View — Enter, Esc comes back"}
              aria-label="View"
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                navigate(itemPath(canvasId, item.id));
              }}
            >
              {EXPAND}
              {spellItOut && <span>View</span>}
            </button>
          )}
          {caps.edit && canEdit && (
            <button
              type="button"
              className={`focus-strip-btn${spellItOut ? "" : " compact"}`}
              data-tip={spellItOut ? "E — Esc comes back" : "Edit — E, Esc comes back"}
              aria-label="Edit"
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                navigate(workbenchItemPath(canvasId, item.id));
              }}
            >
              {EDIT_ICON}
              {spellItOut && <span>Edit</span>}
            </button>
          )}
          {caps.enter && (
            <button
              type="button"
              className={`focus-strip-btn${entered ? " active" : ""}${spellItOut ? "" : " compact"}`}
              data-tip={
                entered
                  ? spellItOut
                    ? "Esc"
                    : "Leave — Esc"
                  : spellItOut
                    ? "Double-click"
                    : "Enter — double-click"
              }
              aria-label={entered ? "Leave item" : "Enter item"}
              aria-pressed={entered}
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                useUiStore.getState().setEntered(entered ? null : item.id);
              }}
            >
              {entered ? LEAVE_ICON : ENTER_ICON}
              {spellItOut && <span>{entered ? "Leave" : "Enter"}</span>}
            </button>
          )}
          <button
            type="button"
            className={`focus-strip-btn${spellItOut ? "" : " compact"}`}
            data-tip={spellItOut ? "F — fit to screen" : "Fit — F"}
            aria-label="Fit"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              glideToBox({ minX: x, minY: y, maxX: x + width, maxY: y + height });
            }}
          >
            {FIT_ICON}
            {spellItOut && <span>Fit</span>}
          </button>
        </div>
      )}
      <div className="item-titlebar" style={roomy ? undefined : { display: "none" }}>
        <span
          className="chrome-left"
          style={{
            ...chrome,
            transformOrigin: "left bottom",
            // The item's width in the label's own units — screen pixels, since
            // the label is counter-scaled — less the room the star needs at the
            // other end and the row's inset. The name stretches to here and
            // stops.
            //
            // NO FLOOR, and `nameRoom` in lib/chrome.ts is where that is
            // argued and tested. Below the width where a name says anything
            // the name is dropped instead, and the star stays.
            /* The reach, in the label's own units — the label is
               counter-scaled, so world room has to be converted. Never below
               `nameRoom`: hovering must not shrink a label. */
            maxWidth:
              reach === null
                ? nameRoomCss(row)
                : /* Nothing in the way: no limit, said as `none` rather than
                     as a very large pixel count. */
                  Number.isFinite(reach)
                  ? `max(${nameRoomCss(row)}, calc(${reach}px * var(--scale)))`
                  : "none",
            // The row is here if anything in it is. Which of the icon and the
            // name survive at this size is `titleRow`'s call, and they do NOT
            // fall together: hiding the pair is what left a bare star between
            // 12% and 19% zoom on a 480-unit item.
            ...(row.icon || row.name || renaming ? null : { display: "none" }),
          }}
        >
        {/* What this item IS, before its name — so a canvas of cards reads as
            screens, images and notes at a glance, without opening the Files
            panel. Same glyph the panel groups under (lib/kinds.ts), because a
            mark that means one thing in a list and another on the thing itself
            is worse than no mark. It is not a button: the kind is derived from
            the file and there is nothing to set. */}
        {row.icon && <KindIcon className="kind-icon" kind={kind} />}
        {/**
         * **This item is a file**, and whether the disk agrees
         * (`docs/projects/workbench/files-on-disk.md`).
         *
         * Only tracked items wear anything: an untracked item is the default
         * and the common case — a view run up to answer "let me see" — so
         * silence is the right signal for it. Drift is the state worth
         * catching from across a canvas, so it is the one that colours.
         */}
        {backing && <span className={`file-mark ${backing.state}`} title={fileMarkTip(backing)} />}
        {/* In the deck (#87): the mark that says full screen's arrows stop
            here. Worn on the item because a deck you cannot see is a deck
            you cannot arrange. */}
        {isSlide(item) && (
          <span className="slide-mark" title="A slide — arrows in full screen flip through these">
            {SLIDE_EMOJI}
          </span>
        )}
        {/* A module's marks (`ModuleMark`) — the wireframe's 📐 keep. */}
        {moduleMarks().map((m) => item.properties?.[m.property] && <span className="slide-mark" key={m.property} title={m.title}>{m.emoji}</span>)}
        {renaming ? (
          <NameInput title={item.title} onDone={rename} />
        ) : row.name ? (
          <span
            className="name"
            // Under a sprint's vote curtain the byline goes too: not knowing
            // who drew what while you vote is the method (core/sprint.ts).
            title={`${item.title} (${current.filename}) — ${kindNoun(kind)} · double-click to rename${
              votesHidden ? "" : ` · last edit by ${actorNameIn(names, item.updatedBy)}`
            }`}
          >
            {item.title}
          </span>
        ) : null}
        {source && (
          /* Anything that points at something you can open — a canvas, and
             later a document — wears a ↗ on its strip. The href is the
             item's own `source`; a new tab, because it is a place. */
          <a
            className="item-open-source"
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            title={`Open in a new tab — ${source}`}
            onClick={stop}
            onPointerDown={stop}
          >
            ↗
          </a>
        )}
        {isCanvas && canEdit && (
          /* The memory mark (memory phase 3): a canvas card says on its strip
             whether the other canvas's context is read here, and the mark is
             the switch — `memory=inherit` on, `removeProperties` off, the same
             patch `isocan context inherit | uninherit` writes. */
          <button
            className={`memory-mark${memory === "inherit" ? " active" : ""}`}
            title={
              memory === "inherit"
                ? "Inherited here — its design system and pins are read as part of this canvas's context. Click to stop."
                : "Not inherited — click to read its design system and pins as part of this canvas's context."
            }
            aria-pressed={memory === "inherit"}
            onClick={(e) => {
              e.stopPropagation();
              void (async () => {
                if (memory === "personal") throw new Error("Use Context to unlink your personal canvas.");
                if (memory !== "inherit") {
                  const { automaticSource } = await import("../lib/personal.ts");
                  const access = await automaticSource(canvasIdOf(item)!, source, canvasId);
                  if (access.kind !== "ordinary") throw new Error(access.refused);
                }
                await sendEchoed(canvasId, actor, { type: "item.update", itemId: item.id, patch: memoryPatch(memory === "inherit" ? null : "inherit") });
              })().catch((error) => setNotice(error.message ?? String(error)));
            }}
            onPointerDown={stop}
          >
            memory
          </button>
        )}
        {docId && (
          /* Live or words: the same item either way. Live is the doc as Google
             draws it right now, for reading along; the words are what the
             canvas holds — searched, versioned, read by agents — and what
             `gdoc sync` keeps current. Remembered per browser. */
          <button
            className={`doc-live-toggle${liveDoc ? " active" : ""}`}
            title={liveDoc ? "Showing the live doc — click for the words the canvas holds" : "Show the doc live, as Google draws it now"}
            aria-pressed={liveDoc}
            onClick={(e) => {
              e.stopPropagation();
              setDocLive(item.id, !liveDoc);
            }}
            onPointerDown={stop}
          >
            {liveDoc ? "Words" : "Live"}
          </button>
        )}
        {isBrowser && (
          <button
            className="browser-reload"
            title="Reload the projected site"
            onClick={(e) => {
              e.stopPropagation();
              setReloadToken((n) => n + 1);
            }}
          >
            ⟳
          </button>
        )}
        </span>
        {worker && (
          /**
           * **Counter-scaled, like the name at the other end of the row.**
           *
           * It was not, and the row's own rule already said it should be:
           * "each side holds its size about its OWN edge". The name stayed a
           * label at every zoom while this shrank with the world, so at 30%
           * the title read at 11px and the chip that says an agent is working
           * here read at 3 — invisible at exactly the zoom where somebody is
           * scanning a whole canvas to find out where the work is happening.
           *
           * `right bottom`, not `left bottom`: it holds its size about the
           * edge it is pinned to, or it grows leftward across the name as you
           * zoom out — which is the failure the row's comment describes for
           * counter-scaling the whole row at once.
           */
          <span
            className="work-chip"
            style={{ ...chrome, transformOrigin: "right bottom" }}
            title={`${worker.name} is working${worker.status ? ` — ${worker.status}` : ""}`}
          >
            <span className="work-dot" />
            <span className="work-name">{worker.name}</span>
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        )}
      </div>
      {/* A speaker note says which slide it speaks for, on the canvas, where
          the deck is arranged (core/slides.ts). A caption above the words,
          not a card: the note stays the chromeless text it is. */}
      {noteSlideTitle !== null && (
        <span className="note-of" title="Speaker notes — N shows them in full screen">
          {SLIDE_EMOJI} Notes for {noteSlideTitle}
        </span>
      )}
      {!isCanvasGroup && <div ref={liveRef} className={`item-content${entered ? "" : " inert"}`}>
        {/**
         * Too far away to read: draw the opening words big enough to read,
         * not the words at their own size.
         *
         * The node keeps its box — its place and footprint on the canvas are
         * still true. Inside it, its first line (its title) is set at a size
         * a person can read and clipped to the box, so a node far away still
         * says what it is about. It used to be a single "T", which said only
         * that it was text (Dion, 13 Oct 2026: "show SOME of the text"). The
         * size is still `textMarkSize`, so the words never claim more room
         * than the node they stand for.
         */}
        {detail === "marker" ? <span className="presentation-marker" aria-hidden>◈</span> : detail === "compact" && !moduleRendererFor(current.mimeType, item) ? <div className="presentation-compact">{item.title}</div> : isText && !textLegible ? (
          gist ?? <span className="text-mark" style={{ fontSize: TEXT_MARK_CSS }}>
            {item.title}
          </span>
        ) : !isText && !isInk && !picture && !/^(image|video)\//.test(visual.mimeType) && !(htmlScreen && nearWindow) && !entered && !(nearWindow && roomy) ? (
          /**
           * Far away, or the tab is in the background: the box stays exactly
           * where it is and what it holds stands down.
           *
           * This includes Markdown: a thousand tiny cards previously mounted
           * a thousand parsers and attention trees. The shell, title, marks
           * and pointer handlers remain; readable nearby content mounts as
           * the camera approaches. HTML screens keep their lightweight WebP
           * snapshot (`snapshotOnly`) while near the window or inside the
           * moving camera's directional lookahead corridor so zoomed-out and
           * fast-panned boards show actual screens instead of blank shells.
           * The observer's margin/grace avoids churn, and `roomy` is the
           * chrome's own HELD answer (core's `holdsAtZoom`), so a preview
           * cannot remount on a zoom wobble the chrome sat through.
           */
          <span className="item-standby" aria-hidden="true" />
        ) : (() => {
          return (
            <VersionContent
              canvasId={canvasId}
              blobHash={visual.blobHash}
              mimeType={visual.mimeType}
              filename={visual.filename ?? current.filename}
              entered={entered}
              itemId={item.id}
              versionId={current.id}
              designVersion={current}
              actor={entered ? actor : undefined}
              designSystem={isDesignSystem(item)}
              textNode={isText}
              canvasOf={item.properties.canvas ?? null}
              canvasSource={source}
              size={{ width, height }}
              picture
              warm={warmFaces}
              reloadToken={reloadToken}
              liveDoc={liveDoc && docId ? googleDocPreviewUrl(docId) : null}
              snapshotOnly={(!roomy || !observedNearWindow) && !entered}
              eagerSnapshot={inLookahead}
            />
          );
        })()}

        {/* Over the content rather than instead of it: a pale block says
            little at this size but it is not nothing, and replacing it would
            trade one lost signal for another. Counter-scaled and sized off the
            item by the same rule the text mark uses, so it never claims more
            room than the thing it stands for — forty oversized glyphs are the
            same smear in a different hat. */}
        {kindMark && (
          <span
            className="kind-mark"
            aria-hidden
            style={{ "--mark": TEXT_MARK_CSS } as React.CSSProperties}
          >
            <KindIcon kind={kind} />
          </span>
        )}
        {worker && <div className="work-sheen" />}
      </div>}
      {/* ONE row under the item, and everything that wants to be there.
          
          Marks, the `+`, the full-screen button and the size all live on this
          line. They used to be two absolutely-positioned elements that each
          counter-scaled themselves, which put two half-empty rows under every
          selected item — and made the `+` and "Full screen" collide before
          that, because one of them stepped down and the other did not.
          
          One wrapper carries the counter-scale for all of it, so there is a
          single answer to "how big is chrome" under here, and the children are
          ordinary flex items. Centred, because the box is the item's WORLD
          width and centre is the only alignment that survives being scaled
          about its own middle — `flex-end` lands somewhere off the side of the
          item, which is how this was learned.
          
          The size and the hint still share their half of it. They are
          different KINDS of message with different triggers: the size is a
          fact about the thing you are manipulating, the hint an evergreen tip
          shown while you point at it. When both apply the size wins — if you
          are dragging a corner, the live number is the point, and
          "double-click to interact" is something you have already read. */}
      {roomy && !entered && (underSlot !== null || reactionRow) && (
        <div className="item-under" style={UNDER_ROW_CSS}>
          {/* Persistent, and therefore first: a mark is something the item is
              wearing, where the rest of the row is about your current gesture. */}
          <Reactions
            canvasId={canvasId}
            item={item}
            actor={actor}
            // Selected ONLY, not hovered — see the prop's own note. Reactions
            // already worn stay visible either way; this is just the `+`.
            visible={selected}
          />
          {soleSelection && spellItOut && toggleableFaces.length >= 2 && canEdit && (
            <div className="item-face-toggle" role="group" aria-label="Active face" onPointerDown={stop}>
              {toggleableFaces.map((faceId) => (
                <button
                  key={faceId}
                  type="button"
                  className={`item-face-btn${currentToggleFace === faceId ? " active" : ""}`}
                  aria-pressed={currentToggleFace === faceId}
                  onClick={(e) => {
                    e.stopPropagation();
                    const c = shown(useCanvasStore.getState());
                    if (isCanvasGroup && c) {
                      const groupId = newGroupId();
                      void sendEchoed(
                        canvasId,
                        actor,
                        {
                          type: "item.update",
                          itemId: item.id,
                          patch: { properties: { [FACE_PROP]: faceId } },
                        },
                        groupId,
                      );
                      for (const child of groupChildren(c, item.id)) {
                        if (child.properties[FACE_PROP] !== undefined) {
                          void sendEchoed(
                            canvasId,
                            actor,
                            {
                              type: "item.update",
                              itemId: child.id,
                              patch: { removeProperties: [FACE_PROP] },
                            },
                            groupId,
                          );
                        }
                      }
                    } else {
                      void sendEchoed(canvasId, actor, {
                        type: "item.update",
                        itemId: item.id,
                        patch: { properties: { [FACE_PROP]: faceId } },
                      });
                    }
                  }}
                >
                  {faceLabel(faceId)}
                </button>
              ))}
            </div>
          )}
          {underSlot === "size" && (
            <div className={`item-hint size under-right${resize ? " live" : ""}`}>
              <span>
                {Math.round(width)} × {Math.round(height)}
              </span>
            </div>
          )}
          {underSlot === "hint" && (
            /* Centred in what the marks left it, and no further. `flex: 1`
               means it starts centred under the item and gets nudged right as
               marks accumulate, rather than being overlapped by them or
               pinned somewhere it does not belong. */
            <div className="item-hint under-mid">
              <span>double-click to interact</span>
            </div>
          )}
        </div>
      )}
      {soleSelection && !entered && canEdit && (
        !detail &&
        <>
          {(["nw", "ne", "sw", "se"] as const).map((corner) => <span key={corner} className={`resize-handle resize-handle-${corner}`} onPointerDown={(e) => onResizeDown(corner, e)} />)}
        </>
      )}
    </div>
  );
}

/** The name, in place. Enter keeps it, Escape puts it back, clicking away
 * keeps it — the same bargain every rename field in the app makes. */
function NameInput({ title, onDone }: { title: string; onDone: (next: string) => void }) {
  const [draft, setDraft] = useState(title);
  const sizer = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | undefined>(undefined);
  // Finish once. Blur and an outside press can both land for one gesture, and
  // finishing twice would send two renames for one edit.
  const finished = useRef(false);
  const finish = (next: string) => {
    if (finished.current) return;
    finished.current = true;
    onDone(next);
  };
  // A press on the canvas cannot blur this field — the canvas calls
  // preventDefault on its own pointerdown, so focus never moves and the edit
  // used to sit there open. Clicking away should mean the same as Escape.
  const outside = useDismissOnOutside<HTMLInputElement>(true, () => finish(draft));

  // Measured, not estimated. A `ch` count is the width of a ZERO, which
  // overshoots badly in a proportional face: a 28-character title claimed a
  // field half again as wide as its own text, which is what made this look
  // like a form instead of a label you are editing.
  useLayoutEffect(() => {
    if (sizer.current) setWidth(sizer.current.offsetWidth + 2);
  }, [draft]);

  return (
    <>
      <span className="name-sizer" ref={sizer} aria-hidden>
        {draft || " "}
      </span>
    <input
      ref={outside}
      className="name-input"
      autoFocus
      style={width === undefined ? undefined : { width }}
      value={draft}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onPointerDown={stop}
      onDoubleClick={stop}
      onBlur={() => finish(draft)}
      onKeyDown={(e) => {
        e.stopPropagation(); // the canvas's shortcuts are not for this field
        if (e.key === "Enter") finish(draft);
        if (e.key === "Escape") finish(title);
      }}
    />
    </>
  );
}

const WORK_LINGER_MS = 2500;

const selectionHolderCache = new WeakMap<readonly PresenceSession[], Map<string, string>>();
function selectionHolderByItem(sessions: readonly PresenceSession[]): Map<string, string> {
  let map = selectionHolderCache.get(sessions);
  if (map) return map;
  map = new Map();
  for (const session of sessions) {
    for (const id of session.selection) {
      if (!map.has(id)) map.set(id, session.actor.id);
    }
  }
  selectionHolderCache.set(sessions, map);
  return map;
}

const workingSessionCache = new WeakMap<readonly PresenceSession[], Map<string, PresenceSession>>();
function workingSessionByItem(sessions: readonly PresenceSession[]): Map<string, PresenceSession> {
  let map = workingSessionCache.get(sessions);
  if (map) return map;
  map = new Map();
  for (const candidate of sessions) {
    if (
      candidate.activity?.kind === "working" &&
      "itemId" in candidate.activity &&
      typeof candidate.activity.itemId === "string" &&
      !map.has(candidate.activity.itemId)
    ) {
      map.set(candidate.activity.itemId, candidate);
    }
  }
  workingSessionCache.set(sessions, map);
  return map;
}

// The session working on this item, held through a short linger after the
// flag clears: the daemon drops `activity` the moment an op lands, so a long
// task would otherwise strobe work → op → work between edits.
function useWorkingSession(
  itemId: string,
): { actorId: string; name: string; status: string | null } | null {
  // O(1) indexed lookup + scalar serialization so remote cursor moves don't scan or re-render every item.
  const live = useCanvasStore((s) => {
    const session = workingSessionByItem(s.sessions).get(itemId);
    if (!session) return null;
    // `label` is a display OVERRIDE and it is usually absent — a session only
    // has one when somebody passed `--label`. Interpolating it straight into
    // this key wrote the string "null", and the chip then said "null is
    // working" over the item, which is every agent that ever started a session
    // without one. The fallback the type documents is the actor's name, and
    // the name that reaches a rename is the registry's.
    const name = sessionName(s.actorNames, session);
    return `${session.actor.id}\u0000${name}\u0000${session.status ?? ""}`;
  });
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    if (live) {
      setHeld(live);
      return;
    }
    const timer = setTimeout(() => setHeld(null), WORK_LINGER_MS);
    return () => clearTimeout(timer);
  }, [live]);

  const key = live ?? held;
  if (!key) return null;
  const [actorId, name, status] = key.split("\u0000");
  return { actorId: actorId!, name: name!, status: status || null };
}

/**
 * Every item under a screen point, in DOCUMENT order — deliberately not the
 * paint order elementsFromPoint reports. Selection changes z-index, so paint
 * order changes under the very gesture that walks it; document order holds
 * still, which is what makes ⌥-click a cycle that reaches everything.
 */
function itemsUnder(x: number, y: number): string[] {
  const hit = new Set<string>();
  for (const el of document.elementsFromPoint(x, y)) {
    const id = (el as HTMLElement).closest?.("[data-item-id]")?.getAttribute("data-item-id");
    if (id) hit.add(id);
  }
  return [...document.querySelectorAll("[data-item-id]")]
    .map((el) => el.getAttribute("data-item-id")!)
    .filter((id) => hit.has(id));
}

/**
 * A pointer gesture's listeners on the element that captured it: moves go to
 * `move`; a release — or a gesture the browser takes away — lets go of the
 * capture, takes every listener off at once, and goes to `end`. The signal
 * comes back so a gesture can hang more listeners on the same lifetime.
 */
export function follow(el: HTMLElement, move: (ev: PointerEvent) => void, end: (ev: PointerEvent) => void): AbortSignal {
  const off = new AbortController();
  const { signal } = off;
  const done = (ev: PointerEvent) => {
    if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
    off.abort();
    end(ev);
  };
  el.addEventListener("pointermove", move, { signal });
  el.addEventListener("pointerup", done, { signal });
  el.addEventListener("pointercancel", done, { signal });
  return signal;
}

function screenToWorldPoint(sx: number, sy: number): { x: number; y: number } {
  const { viewport } = useUiStore.getState();
  return { x: (sx - viewport.tx) / viewport.scale, y: (sy - viewport.ty) / viewport.scale };
}

// ---------------- renderers ----------------

// Text loading lives in lib/blobtext.ts — two renderers read files now.

function BlobError({ reason }: { reason: string }) {
  return (
    <div className="file-view">
      couldn't load this file
      <br />({reason})
    </div>
  );
}

/** Source facts gate every face, including screenshots and module renderers. */
export function VersionContent(props: Parameters<typeof VersionFace>[0]) {
  if (automaticCanvasTarget(props.canvasOf, props.canvasSource).kind !== "none") return <Suspense><CanvasPreviewBoundary canvasId={props.canvasOf} source={props.canvasSource} destinationCanvasId={props.canvasId}><VersionFace {...props} /></CanvasPreviewBoundary></Suspense>;
  return <VersionFace {...props} />;
}

function VersionFace({
  canvasId,
  blobHash,
  mimeType,
  filename,
  entered,
  itemId,
  versionId,
  reloadToken = 0,
  designSystem,
  textNode,
  canvasOf,
  canvasSource,
  size,
  warm,
  liveDoc,
  designVersion,
  actor,
  picture = false,
  snapshotOnly,
  eagerSnapshot,
}: {
  canvasId: string;
  designVersion?: ItemVersion | undefined;
  /** On the canvas, where an HTML screen too small to read may show a still
   *  picture instead of its live page (`showsLiveFrame`). Everywhere else —
   *  full screen, the stage, the viewer — a screen is always its live page. */
  picture?: boolean;
  /** Mounted ahead of motion (`!observedNearWindow`) or too small on screen
   *  for chrome (`!roomy`): render the cached WebP picture alone and never
   *  mount a live `<iframe>`. */
  snapshotOnly?: boolean | undefined;
  /** Inside the camera's directional lookahead corridor: decode the WebP
   *  picture without waiting for panning to stop. */
  eagerSnapshot?: boolean | undefined;
  actor?: Actor | undefined;
  blobHash: string;
  mimeType: string;
  filename: string;
  /** A Google Doc shown LIVE: the `/preview` address to frame in place of
   *  the words (stage 4). Null shows the words. */
  liveDoc?: string | null;
  /** A canvas placed here: the id of the canvas to draw small and live,
   *  instead of framing the address the blob carries (`core/canvasitem.ts`). */
  canvasOf: string | null;
  /** The address the canvas item points at — which home it is at. */
  canvasSource: string | null;
  /** The item's box, for content that lays itself out to it (the canvas card). */
  size?: { width: number; height: number };
  entered: boolean;
  itemId?: string | undefined;
  versionId?: string | undefined;
  /** Blobs to render out of sight because they are probably next — the slides
   *  either side of this one. See `HtmlView`. */
  warm?: readonly string[];
  /** Bumped by the titlebar's ⟳ to remount a browser item's iframe. */
  reloadToken?: number;
  /** A text node: markdown typed onto the canvas, whose newlines are meant
   *  (see `MarkdownView`). */
  textNode?: boolean;
  /** `role=design-system`: draw the tokens as the things they describe rather
   *  than as the text that declares them. */
  designSystem?: boolean;
}) {
  const presentation = usePresentation();
  const url = blobUrl(canvasId, blobHash);
  // Stable per blob, so a module renderer keying an effect on it does not
  // refetch on every shell render (see modules/mermaid/src/diagram.tsx).
  const readText = useCallback(() => readBlobText(canvasId, blobHash), [canvasId, blobHash]);
  const moduleItem = useCanvasStore((s) => itemId ? shown(s)?.items[itemId] : undefined);
  // A runtime module that arrived after first paint may own this mime now.
  useUiStore((s) => s.modulesGeneration);
  if (designVersion?.designRecord) return <Suspense fallback={<div className="file-view">Reading design record…</div>}><DesignRecordFace key={JSON.stringify([canvasId, designVersion.id, actor?.id])} canvasId={canvasId} version={designVersion} actor={actor} /></Suspense>;
  if (liveDoc) {
    // The doc as Google draws it, in the same item. A private doc shows
    // Google's own sign-in here, which is honest: the frame is Google's,
    // and the words the canvas holds are one click away on the strip.
    return <iframe className="browser-view doc-live" src={liveDoc} sandbox="allow-scripts allow-same-origin allow-forms" title={filename} />;
  }
  // A loaded module's renderer, ahead of the built-in chain: a module owns
  // the mimes its kind claims, and is handed facts rather than a blob path
  // (`core/modules.ts`, `RendererFacts`). With the module gone the same
  // version falls through to the chain below — a diagram reads as text.
  const ModuleRenderer = moduleRendererFor(mimeType, moduleItem);
  if (ModuleRenderer) {
    return (
      <Suspense fallback={null}><ModuleRenderer
        item={moduleItem}
        presentation={itemId ? presentation?.items[itemId] : undefined}
        canvasId={canvasId}
        blobHash={blobHash}
        mimeType={mimeType}
        filename={filename}
        entered={entered}
        url={url}
        readText={readText}
        localTool={localToolDoor}
      /></Suspense>
    );
  }
  if (designSystem && (mimeType === "text/markdown" || mimeType === "text/plain")) {
    return <Suspense fallback={<p>Reading design system…</p>}><DesignSystemView canvasId={canvasId} blobHash={blobHash} author={designVersion?.createdBy} /></Suspense>;
  }
  if (mimeType === "text/markdown" || mimeType === "text/plain") {
    return (
      <MarkdownView
        key={blobHash}
        canvasId={canvasId}
        blobHash={blobHash}
        plain={mimeType === "text/plain"}
        itemId={itemId}
        versionId={versionId}
        active={entered}
        breaks={textNode === true}
      />
    );
  }
  if (mimeType.startsWith("image/")) {
    return <img className="img-view" src={url} alt={filename} draggable={false} />;
  }
  if (mimeType.startsWith("video/")) {
    return <video className="video-view" src={url} controls={entered} muted loop playsInline />;
  }
  if (canvasOf) {
    return (
      <Suspense fallback={null}>
      <CanvasCard
        canvasId={canvasOf}
        destinationCanvasId={canvasId}
        width={size?.width ?? 800}
        height={size?.height ?? 600}
        // A screenshot version, when one was taken: the picture that
        // survives a pull the door refuses (inception phase 2).
        picture={mimeType.startsWith("image/") ? url : null}
        source={canvasSource ?? null}
      />
      </Suspense>
    );
  }
  if (mimeType === BROWSER_MIME) {
    return <BrowserView canvasId={canvasId} blobHash={blobHash} reloadToken={reloadToken} />;
  }
  if (mimeType === "text/html") {
    return (
      <HtmlItemView
        canvasId={canvasId}
        blobHash={blobHash}
        filename={filename}
        warm={warm ?? []}
        itemId={itemId}
        actor={actor}
        entered={entered}
        picture={picture}
        width={size?.width}
        height={size?.height}
        snapshotOnly={snapshotOnly}
        eagerSnapshot={eagerSnapshot}
      />
    );
  }
  return (
    <div className="file-view">
      {filename}
      <br />({mimeType})
    </div>
  );
}

/** How many slide documents stay mounted. Enough that flicking back and forth
 *  through a run of slides never reloads one, small enough that a long deck
 *  does not keep a hundred live documents in memory. */
const KEEP_FRAMES = 6;
/** How long a frame over its picture may stay unseen waiting for `load`. */
const ARRIVE_BY_MS = 1200;
/** How long an un-warmed frame switch waits for `load` before showing in place. */
const FACE_ARRIVE_BY_MS = 180;
/** One frozen empty set, so the initial state is not a new object per render. */
const EMPTY: ReadonlySet<string> = new Set();

/**
 * **A screen, held on the glass until the next one is ready to take its
 * place.**
 *
 * Reported from a presentation: flipping between slides flashed WHITE for a
 * split second, and the fonts "load lazily every time" — the slide painting
 * once in a fallback face and then re-laying-out when the real one arrived,
 * which changes the metrics and moves everything.
 *
 * Both are one cause. Every slide is its own iframe document, and pointing an
 * iframe at a new address blanks it: the element's own `background: #fff` is
 * what shows through the gap — deliberately, see `.html-view`, so somebody's
 * transparent design is not misrepresented by whatever sits behind it. Then
 * the fresh document lays out in a fallback face and reflows when the webfont
 * lands, which is `font-display: swap` doing exactly what it promises, in
 * full view of the room.
 *
 * So do not show the gap. The arriving document loads in a second frame
 * stacked behind the one already on screen, invisible, and takes its place
 * only `onLoad` — by which time the stylesheets are parsed and the layout
 * they describe has happened. The outgoing frame is never blanked because it
 * is never navigated: it is unmounted whole, once its replacement is ready.
 *
 * **Keys are what make that true.** Both frames are children of one parent
 * and keyed by `src`, so promoting the arriving one lets React reuse that DOM
 * node — the document it just loaded stays loaded. Setting `src` on a single
 * element instead would re-navigate it and put the flash straight back.
 *
 * It cannot wait for `document.fonts.ready`: these frames are sandboxed to an
 * opaque origin on purpose (the content-origin boundary above), so nothing
 * here may look inside one. `load` is the last moment this side can observe.
 *
 * **The slides either side are rendered before you ask for them.** `load`
 * fires before a webfont has been fetched and laid out, so promoting on it
 * still shows the fallback face first and reflows when the real one lands —
 * `font-display: swap`, in front of the room. Nothing on this side can wait
 * for `document.fonts.ready`, because these frames are sandboxed to an opaque
 * origin on purpose. What it CAN do is start the neighbours early: they are
 * mounted out of sight with `opacity`, never `visibility` or `display`, so
 * the browser lays them out and fetches their fonts for real. By the time the
 * arrow is pressed the document has already done its reflow, unwatched.
 *
 * **And a slide already seen is not loaded again.** Holding one spare frame
 * would still re-fetch, re-parse and re-lay-out every slide on every visit,
 * which is most of what "the fonts load lazily EVERY time" was describing —
 * somebody flicking back and forth pays the whole cost each way. So the
 * frames are a small POOL keyed by address: the last few documents stay
 * mounted and laid out, and returning to one is a class change rather than a
 * navigation. Bounded, because a hundred-slide deck left open should not hold
 * a hundred live documents; the oldest is dropped, and the one on screen
 * never is.
 */
/**
 * **A screen, and the two decisions that get it on the glass safely.**
 *
 * Its own component rather than a branch above, because the second decision
 * is a hook: on a home whose content origin serves strangers, the frame's URL
 * carries a short-lived signature this tab has to ask the badged app origin
 * for (`contentBase.ts`, and `content-read-auth.md` for why). Local homes and
 * homes with no content origin at all take the same path and pay nothing —
 * `useContentOrigin` mints nothing where nothing is asked of it.
 *
 * The first decision is `itemFrame`: src and sandbox built as a pair by the
 * one place allowed to decide them together (content-origin plan, invariant
 * 2). With no content origin that pair is `allow-scripts` alone — an opaque
 * origin that cannot reach the daemon API, this app's DOM, or its storage.
 * The blob response additionally carries `CSP: sandbox` and nosniff.
 *
 * Null from `itemFrame` means "the ticket has not landed yet", and the honest
 * render for that beat is the empty card the frame would sit on anyway.
 */
function HtmlItemView({
  canvasId,
  blobHash,
  filename,
  warm,
  itemId,
  actor,
  entered,
  picture,
  width,
  height,
  snapshotOnly = false,
  eagerSnapshot = false,
}: {
  canvasId: string;
  blobHash: string;
  filename: string;
  warm: readonly string[];
  /** Both present only where a person can press things in the page: an
   *  entered item or full screen. Then a prototype click is delivered. */
  itemId?: string | undefined;
  actor?: Actor | undefined;
  entered: boolean;
  /** May a still picture stand in for the page — see `showsLiveFrame`. */
  picture: boolean;
  width?: number | undefined;
  height?: number | undefined;
  snapshotOnly?: boolean | undefined;
  eagerSnapshot?: boolean | undefined;
}) {
  const stack = useRef<HTMLDivElement>(null);
  // Full screen's `#…`, for a document that opens somewhere inside itself (lib/frameanchor.ts).
  const anchor = useContext(FrameAnchor);
  const [heldSpot, setSpot] = useState<FrameSpot>({ itemId, blobHash, reported: null, carried: null });
  const spot = nextSpot(heldSpot, itemId, blobHash);
  if (spot !== heldSpot) setSpot(spot);
  const warmAnchor = spot.carried ?? spot.reported ?? anchor;
  // Booleans and a band, never the raw zoom: a selector that returned the
  // scale would re-render every screen on every step of a zoom.
  const band = useSettledScaleStore((s) => (picture ? readabilityBand(s.scale) : 2));
  const panning = useUiStore((s) => picture && s.panning);
  const snapshotUrl = useHtmlSnapshot(
    canvasId,
    blobHash,
    width ?? 880,
    height ?? 640,
    picture || snapshotOnly || eagerSnapshot,
    eagerSnapshot,
  );
  const [readySnapshotUrl, setReadySnapshotUrl] = useState<string | null>(null);
  const proxyReady = snapshotUrl !== null && readySnapshotUrl === snapshotUrl;
  const [live, setLive] = useState(!snapshotOnly);
  const wantLive =
    !snapshotOnly &&
    showsLiveFrame({
      picture,
      entered: entered || Boolean(actor),
      warm: warm.length,
      pictureReady: proxyReady && snapshotUrl !== null,
      band,
      panning,
      wasLive: live,
    });
  if (wantLive !== live) setLive(wantLive);
  const origin = useContentOrigin(canvasId, wantLive ? [blobHash, ...warm] : []);
  // `useFrameSrc`, not `itemFrame` directly: a loaded frame keeps the src it
  // loaded with while it stays live. When `wantLive` drops, the held src is
  // released so the next mount uses a fresh signature — see `frame.ts`.
  const frame = useFrameSrc(origin, canvasId, blobHash, wantLive);
  const src = wantLive && frame ? anchored(frame.src, spot.carried ?? anchor) : null;
  useEffect(() => {
    if (!itemId || !actor) return;
    const hear = (e: MessageEvent) => {
      const frames = stack.current?.querySelectorAll("iframe") ?? [];
      const from = [...frames].find((frame) => frame.contentWindow === e.source);
      if (!from) return;
      const click = clickFromMessage(e.data, itemId);
      if (click) sendPrototypeClick(canvasId, actor, click);
      // Only the frame of the version on screen says where this item is: the
      // pool also holds the slides either side and the version just replaced.
      const at = anchorFromMessage(e.data);
      if (at !== null && from.getAttribute("src") === src) {
        setSpot((was) => (was.itemId === itemId ? { ...was, reported: at } : was));
      }
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, [canvasId, itemId, actor, src]);
  // A motion's player (motion phase 2): it says where a person paused it, so
  // a comment left then remembers the moment; and opening a comment pinned
  // to this item at a time scrubs it there — now, and again once a frame
  // that was still loading says it is ready.
  const openThreadId = useUiStore((s) => s.openThreadId);
  const openAt = useCanvasStore((s) => {
    const thread = openThreadId ? s.canvas?.threads[openThreadId] : undefined;
    return thread && thread.anchorItemId === itemId ? (thread.comments.find((c) => c.at !== undefined)?.at ?? null) : null;
  });
  useEffect(() => {
    if (!itemId) return;
    const frames = () => [...(stack.current?.querySelectorAll("iframe") ?? [])];
    // Lazy: a canvas with no motion on it never fetches the half that answers.
    const hear = (e: MessageEvent) => {
      const from = frames().find((f) => f.contentWindow === e.source);
      if (from && /^isocan:motion-/.test(String((e.data as { type?: unknown } | null)?.type))) {
        void import("../lib/motionframe.ts").then((m) => m.heardFromMotion(itemId, e.data, from.contentWindow, openAt));
      }
    };
    window.addEventListener("message", hear);
    if (openAt !== null) void import("../lib/motionframe.ts").then((m) => m.seekMotion(frames().map((f) => f.contentWindow), openAt));
    return () => window.removeEventListener("message", hear);
  }, [itemId, openAt, src]);
  if (!snapshotUrl && (!wantLive || !src || !frame)) return <div className="html-view" />;
  return (
    <div className={`html-view-surface${proxyReady ? " has-snapshot" : ""}`}>
      {snapshotUrl && (
        <img
          className="html-snapshot"
          src={snapshotUrl}
          alt=""
          decoding="sync"
          draggable={false}
          onLoad={() => requestAnimationFrame(() => setReadySnapshotUrl(snapshotUrl))}
        />
      )}
      {wantLive && src && frame && (
        <HtmlView
          stackRef={stack}
          // Over its picture, a frame arrives the way a slide does: unseen
          // until its document has loaded, so what is under it shows until
          // then rather than a white card (or a page half drawn).
          overPicture={proxyReady}
          src={src}
          sandbox={frame.sandbox}
          title={filename}
          warm={warm
            .map((hash) => {
              const f = itemFrame(origin, canvasId, hash);
              return f ? anchored(f.src, warmAnchor) : undefined;
            })
            .filter((s): s is string => s !== undefined)}
        />
      )}
    </div>
  );
}

function HtmlView({
  stackRef,
  src,
  sandbox,
  title,
  warm = [],
  overPicture = false,
}: {
  stackRef?: React.Ref<HTMLDivElement>;
  src: string;
  sandbox: string;
  title: string;
  warm?: readonly string[];
  /** A picture of this page is underneath: the first frame arrives too,
   *  instead of being shown white while it loads. */
  overPicture?: boolean;
}) {
  const [mounted, setMounted] = useState<string[]>([src]);
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(EMPTY);
  const [shown, setShown] = useState<ReadonlySet<string>>(() => (overPicture ? EMPTY : new Set([src])));
  const [visible, setVisible] = useState(src);
  const warmKey = warm.join("\u0000");
  /**
   * **The deck's transition, played on the pages themselves.**
   *
   * A flip between two screens cannot ride a view transition — a frame
   * photographs blank (`flipTo`) — but it does not need to: the slide being
   * left and the slide arriving are both mounted right here. So when a flip
   * left a note (`takeLiveFlip`) and this pool promotes the next frame, both
   * frames are marked for the length of the motion — `deck-out` and
   * `deck-in` — and the CSS moves the two LIVE documents (styles.css, "the
   * deck flip"). Nothing is re-run, nothing re-fetched, and the 3D motions
   * turn a real page rather than a picture of one.
   *
   * Only a stage that presents a deck takes the note, so a screen on the
   * canvas underneath that happens to promote a frame mid-flip cannot steal
   * the motion meant for the slide.
   */
  const [motion, setMotion] = useState<{ from: string; to: string; dir: "next" | "prev"; transition: string; ms: number } | null>(null);
  const own = useRef<HTMLDivElement | null>(null);
  const visibleNow = useRef(visible);
  visibleNow.current = visible;
  const setStack = useCallback(
    (el: HTMLDivElement | null) => {
      own.current = el;
      if (typeof stackRef === "function") stackRef(el);
      else if (stackRef) (stackRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
    },
    [stackRef],
  );
  const leaving = motion?.from ?? null;

  useEffect(() => {
    const neighbours = warmKey === "" ? [] : warmKey.split("\u0000");
    setMounted((was) => {
      /**
       * **Append-only, and that is load-bearing.** Moving a mounted iframe to
       * a new index re-inserts the DOM node, which cancels the transition
       * running on it — measured as both frames sitting at opacity 0 for a
       * beat mid-flip, which is a hole in the picture exactly where this was
       * supposed to remove one. So the order never changes; `z-index` decides
       * what is on top instead.
       */
      // The slide on its way out stays until it has finished leaving.
      const want = new Set([visible, src, ...neighbours, ...(leaving ? [leaving] : [])]);
      const kept = was.filter((one) => want.has(one) || one === visible);
      const added = [...want].filter((one) => !kept.includes(one));
      const next = [...kept, ...added];
      const trimmed =
        next.length > KEEP_FRAMES
          ? next.filter((one, i) => one === visible || one === src || one === leaving || i >= next.length - KEEP_FRAMES)
          : next;
      return was.length === trimmed.length && was.every((one, i) => one === trimmed[i])
        ? was
        : trimmed;
    });
  }, [src, visible, warmKey, leaving]);

  // A frame's `load` waits for every image and font in it, and a slide of
  // full-size photographs can take long enough that the page under the picture
  // looked like it was never coming (Dion, 14 Oct 2026). Past this, the frame
  // is shown loading — its words are there long before its last photograph.
  useEffect(() => {
    if (loaded.has(src)) return;
    if (!overPicture && warmKey === "") return;
    const waitMs = overPicture && shown.size === 0 ? ARRIVE_BY_MS : FACE_ARRIVE_BY_MS;
    const late = setTimeout(() => setLoaded((was) => (was.has(src) ? was : new Set(was).add(src))), waitMs);
    return () => clearTimeout(late);
  }, [src, overPicture, warmKey, loaded, shown.size]);

  useEffect(() => {
    if (!loaded.has(src)) return;
    const from = visibleNow.current;
    if (from !== src) {
      const presenting = own.current?.closest(".fullscreen-stage") != null;
      const flip = presenting ? takeLiveFlip() : null;
      setMotion(flip && flip.ms > 0 ? { from, to: src, ...flip } : null);
    }
    setVisible(src);
    setShown((was) => (was.has(src) ? was : new Set(was).add(src)));
  }, [src, loaded]);

  // The motion ends when the arriving page has finished arriving
  // (`onAnimationEnd` below). The timer is only the floor under that — a
  // frame the browser never painted fires no event, and the outgoing page
  // must not be held on the glass forever because of it.
  useEffect(() => {
    if (!motion) return;
    const done = setTimeout(() => setMotion(null), motion.ms * 2 + 500);
    return () => clearTimeout(done);
  }, [motion]);

  return (
    <div
      className={`html-view-stack${motion ? " deck-moving" : ""}`}
      ref={setStack}
      data-flip={motion?.dir}
      data-transition={motion?.transition}
      // The slide on screen has been shown: what is under it is covered, so
      // a warm neighbour may stand there painted (presentation.css).
      data-settled={shown.has(visible) ? "" : undefined}
      style={motion ? ({ "--deck-ms": `${motion.ms}ms` } as React.CSSProperties) : undefined}
    >
      {mounted.map((one) => (
        <iframe
          key={one}
          /**
           * `arriving` — invisible — only while a frame has NEVER been shown.
           * One that has been on screen stays painted underneath at full
           * opacity, so the incoming slide fades in over a finished picture
           * rather than over the ground. There is no moment where the two of
           * them together add up to less than one slide.
           */
          className={`html-view${shown.has(one) ? "" : " arriving"}${motion?.from === one ? " deck-out" : motion?.to === one ? " deck-in" : ""}`}
          style={{ zIndex: one === visible ? 2 : 1 }}
          src={one}
          sandbox={sandbox}
          title={title}
          aria-hidden={one === visible ? undefined : true}
          onLoad={() => setLoaded((was) => (was.has(one) ? was : new Set(was).add(one)))}
          onAnimationEnd={motion?.to === one ? () => setMotion((was) => (was?.to === one ? null : was)) : undefined}
        />
      ))}
    </div>
  );
}

/**
 * The mini-browser (#40): the version's blob is a text/uri-list naming a
 * live site — typically a localhost dev server — and the content is that
 * site in an iframe. A Vite site refreshes itself over its own HMR socket;
 * the titlebar's ⟳ remounts the frame for everything else.
 *
 * Sandbox posture, deliberately different from the HTML-blob boundary
 * above: the projected site keeps ITS OWN origin (`allow-same-origin`), so
 * its localStorage, cookies, and dev tooling work — and since a dev server
 * on another port is cross-origin from this app, that still cannot reach
 * the canvas's DOM, storage, or the daemon API. The one exception is
 * projecting this app's own origin onto itself, which is the user
 * projecting their own tool — not a boundary this sandbox is defending.
 */
function BrowserView({
  canvasId,
  blobHash,
  reloadToken,
}: {
  canvasId: string;
  blobHash: string;
  reloadToken: number;
}) {
  const [load, setLoad] = useState<TextLoad>(() => {
    const cached = peekBlobText(canvasId, blobHash);
    return cached === undefined ? null : { text: cached };
  });

  useEffect(() => {
    let cancelled = false;
    fetchBlobText(canvasId, blobHash)
      .then((body) => !cancelled && setLoad({ text: body }))
      .catch((err: Error) => !cancelled && setLoad({ failed: err.message }));
    return () => {
      cancelled = true;
    };
  }, [canvasId, blobHash]);

  if (load === null) return <div className="file-view">…</div>;
  if ("failed" in load) return <BlobError reason={load.failed} />;
  const site = parseUriList(load.text);
  if (site === null) return <BlobError reason="not a link" />;
  const target = automaticCanvasTarget(null, site);
  if (target.kind !== "none") return <Suspense><CanvasCard canvasId={target.kind === "canvas" ? target.canvasId : ""} destinationCanvasId={canvasId} source={site} width={800} height={600} /></Suspense>;
  return <SiteFrame key={reloadToken} site={site} />;
}

/** After this long with no `load`, the frame says what may be happening
 *  rather than sitting white. */
const SITE_SLOW_MS = 8000;

/**
 * **The blank rectangle, explained** (the Add-site debt's other half). The
 * daemon warns BEFORE an item is made for a site whose headers refuse
 * framing; what it cannot see is a site that starts framing and stops, or
 * one whose headers lie. A cross-origin frame tells this page nothing about
 * what it drew — but it does fire `load`, and a frame that has not loaded
 * after eight seconds is, more often than not, one that will not. So the
 * note hangs under the frame with the one thing that always works, the
 * site in a tab, and leaves the moment the frame loads.
 */
function SiteFrame({ site }: { site: string }) {
  const [state, setState] = useState<"loading" | "slow" | "loaded">("loading");
  useEffect(() => {
    if (state !== "loading") return;
    const timer = setTimeout(() => setState((s) => (s === "loading" ? "slow" : s)), SITE_SLOW_MS);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <>
      <iframe
        className="browser-view"
        src={site}
        sandbox="allow-scripts allow-same-origin allow-forms"
        title={site}
        onLoad={() => setState("loaded")}
      />
      {state === "slow" && (
        <div className="browser-slow" role="status">
          <span>Still loading after a while — some sites refuse to be shown in a frame, and a browser does not say which.</span>
          <a href={site} target="_blank" rel="noopener noreferrer" onClick={stop} onPointerDown={stop}>
            Open it in a tab ↗
          </a>
        </div>
      )}
    </>
  );
}

/**
 * `breaks`: a newline is a line break.
 *
 * Markdown's own rule — a single newline is a space, and a break needs two
 * trailing spaces — is a rule about DOCUMENTS, where paragraphs reflow. A
 * text node is not a document; it is words somebody typed into a box on a
 * canvas and watched wrap where they put them. Swallowing those breaks means
 * what commits is not what they typed, which is the one thing this tool must
 * never do. (Chat and comment bodies made the same call long before this.)
 */
function MarkdownViewInner({
  canvasId,
  blobHash,
  plain,
  breaks,
  itemId,
  versionId,
  active,
}: {
  canvasId: string;
  blobHash: string;
  plain: boolean;
  itemId?: string | undefined;
  versionId?: string | undefined;
  active: boolean;
  breaks?: boolean;
}) {
  const [load, setLoad] = useState<TextLoad>(() => {
    const cached = peekBlobText(canvasId, blobHash);
    return cached === undefined ? null : { text: cached };
  });

  useEffect(() => {
    let cancelled = false;
    fetchBlobText(canvasId, blobHash)
      .then((body) => !cancelled && setLoad({ text: body }))
      .catch((err: Error) => !cancelled && setLoad({ failed: err.message }));
    return () => {
      cancelled = true;
    };
  }, [canvasId, blobHash]);

  if (load === null) return <div className="file-view">…</div>;
  if ("failed" in load) return <BlobError reason={load.failed} />;
  return (
    <div className="md-view">
      {/* GFM: tables, strikethrough, task lists, autolinks */}
      <Markdown plain={plain} breaks={breaks} attention={itemId && versionId ? { itemId, versionId, blobHash, active, flavor: plain ? "plain" : breaks ? "text-node" : "document" } : undefined}>{load.text}</Markdown>
    </div>
  );
}


/**
 * **Memoised, and the measurement is the argument.**
 *
 * `CanvasViewport` subscribes to the whole viewport, so it re-renders on every
 * pan frame, and an unmemoised `ItemView` meant all 41 items re-rendered with
 * it — each one re-parsing its Markdown body from scratch. Profiled during a
 * scripted pan at 4x CPU throttle, **47% of all samples were inside micromark's
 * tokenizer**: nearly half the cost of moving the canvas was parsing text that
 * had not changed.
 *
 * Measured, three runs each: pan p90 **33.4ms → 9.9ms**, frames over 32ms
 * **21/143 → 0/201**, script time 2.9s → 1.8s.
 */
export const ItemView = memo(function ItemView(props: Parameters<typeof ItemViewInner>[0]) {
  // Every item draws inside its own boundary: one that throws is one gap on
  // the canvas, not a blank page. See `ItemBoundary`.
  return <ItemBoundary item={props.item}><ItemViewInner {...props} /></ItemBoundary>;
});

/**
 * **And the body separately**, because the item's CHROME legitimately depends
 * on zoom and its text does not.
 *
 * `ItemView` reads `viewport.scale` for counter-scaled labels, legibility and
 * the title row — all real, all needing a re-render on zoom. The Markdown
 * body needs none of it. Without this, memoising `ItemView` alone fixed pan
 * and left zoom re-parsing every document on every frame — and made it
 * WORSE at the tail, because the parse that pan used to spread out now
 * arrived all at once on the first scale change (worst frame 34ms → 58ms).
 * A p90 hid that; the worst frame is what showed it.
 */
const MarkdownView = memo(MarkdownViewInner);

/** The saved current brief is the one source for CLI, canvas preview and full-screen editing. */
function GroupBrief({ canvasId, blobHash }: { canvasId: string; blobHash: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    let live = true;
    fetchBlobText(canvasId, blobHash).then((text) => { if (live) setText(text); }).catch(() => { if (live) setText("Brief unavailable"); });
    return () => { live = false; };
  }, [canvasId, blobHash]);
  // Markdown, as the CLI's help promises ("the group's Markdown brief") — it drew its asterisks literally until phase 8 of wireframes.
  return <Markdown breaks>{text}</Markdown>;
}

/** Saved grid gutters use the same cell boxes as placement; labels never cover cell contents. */
function GroupGrid({ item }: { item: Item }) {
  const layout = item.groupLayout;
  const rows = layout?.rowCount ?? layout?.rows?.length ?? 1;
  const columns = layout?.columnCount ?? layout?.columns?.length ?? 1;
  if (!layout || (rows === 1 && columns === 1 && !layout.rows?.length && !layout.columns?.length)) return null;
  // Historical snapshots can predate the writer's grid-size constraint.
  // Keep the frame reachable for repair instead of crashing the canvas.
  try { groupCellBox(item, 1, 1); }
  catch { return <span className="group-drop-label">Grid needs more room</span>; }
  return <>
    {groupGridNeedsRoom(item) && <span className="group-drop-label">Grid needs more room</span>}
    <div className="area-grid group-grid" aria-hidden>
    {Array.from({ length: columns }, (_, index) => {
      const cell = groupCellBox(item, 1, index + 1);
      return <span key={`column-${index}`} className="group-column-label" style={{ left: cell.x - item.x, top: cell.y - item.y - (layout.columnGutter ?? 32), width: cell.width, height: layout.columnGutter ?? 32 }}>{layout.columns?.[index] ?? ""}</span>;
    })}
    {Array.from({ length: rows }, (_, index) => {
      const cell = groupCellBox(item, index + 1, 1);
      return <span key={`row-${index}`} className="group-row-label" style={{ left: cell.x - item.x - (layout.rowGutter ?? 120), top: cell.y - item.y, width: layout.rowGutter ?? 120, height: cell.height }}>{layout.rows?.[index] ?? ""}</span>;
    })}
    {Array.from({ length: rows * columns }, (_, index) => {
      const cell = groupCellBox(item, Math.floor(index / columns) + 1, index % columns + 1);
      return <span className="group-grid-cell" key={index} style={{ left: cell.x - item.x, top: cell.y - item.y, width: cell.width, height: cell.height }} />;
    })}
    </div>
  </>;
}
