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

import type { CursorSignal, GroupAim, GroupBox, TextAnchor } from "@isocan/core";
import { create } from "zustand";
import { shallow } from "zustand/shallow";
import type { AddKind, InkPoint, InkStroke, TextFace, TextStyle, Paper, TextColourValue } from "@isocan/core";
import { TEXT_FACES, TEXT_STYLES, isPaper, textFontFrom, textInk } from "@isocan/core";
import type { Clipboard } from "../lib/clipboard.ts";
import type { MenuEntry } from "../components/ContextMenu.tsx";
import type { Guide, SpacingGuide } from "../lib/snap.ts";
import type { Viewport } from "../lib/viewport.ts";
import { publishGesturePatch } from "./gestureStore.ts";
import { useViewportStore } from "./viewportStore.ts";
import { chooseMinimap, minimapShown, narrowNow, type MinimapFold } from "../lib/minimapfold.ts";
import { readChatAt, type ChatAt } from "../lib/chatplace.ts";
import { AUTO_ADVANCE_DEFAULT_S, autoAdvanceSeconds as clampAutoAdvance } from "../lib/presenting.ts";

/** The pointer tools on the right rail. */
export type Tool = "select" | "hand" | "comment" | "zoom" | "pen" | "text";

/** The two faces of the ⌘K window — see `paletteOpen`. */
export type PaletteMode = "commands" | "canvases";

export interface DragState {
  /** Every item riding this gesture — the whole selection for a group drag. */
  itemIds: string[];
  /** World-space delta applied to each dragged item while the gesture is live. */
  dx: number;
  dy: number;
  moved: boolean;
  /** What the hand is holding — the items that wear the lift (`.item.lifted`).
   * The roots of the drag, not everything riding it: an area's contents and
   * an item's marks travel along but stay flat. */
  lift?: readonly string[];
}

/** Live rubber-band rectangle in world coordinates (unnormalized corners). */
export interface MarqueeState {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ResizeState {
  itemId: string;
  width: number;
  height: number;
  /** World-space offset from the item's stored origin during the live preview.
   *  Non-zero when resizing from a corner that moves the origin (NW, NE, SW). */
  dx: number;
  dy: number;
}

/** A text node being typed — before it exists, or while it is re-worded. */
export interface PendingText {
  /** The scope at composition start, retained through async upload and later navigation. */
  containerId?: string | null;
  /** World coordinates of the node's top-left. */
  x: number;
  y: number;
  /** The node being re-worded, or null for one that does not exist yet. */
  itemId: string | null;
  /** What it says now, so an edit opens on the words rather than on nothing. */
  body: string;
  /** The box to open at, when editing an existing node. */
  width?: number;
  height?: number;
  /** The ladder step and face being typed in. Local until the node commits,
   *  so choosing a size shows you the size before it is everyone's. */
  style: TextStyle;
  face: TextFace;
  /**
   * **This placement borrowed the tool and gives it back** (9 Sep 2026).
   *
   * > "when you click away it switches to the select tool UNLESS the user was
   * > holding down the T key when they clicked... then it STAYS on the text
   * > tool"
   *
   * Set when the canvas places a node with the text tool and T was NOT being
   * held: one node, then the tool hands itself back. Held-T says "I am placing
   * several", and leaves the tool where it is.
   *
   * It rides on the pending node rather than sitting beside it in the store,
   * because that is what scopes it correctly for free: re-wording an existing
   * node opens a pending too (`ItemView`), and that must never move the tool.
   * A flag on the store would have to remember which of those it belonged to.
   */
  oneShot?: boolean;
  /** The paper being typed on, or null/absent for a plain caption — local
   *  until it commits, like the step and the face. */
  paper?: Paper | null;
  /** The words' colour and named font (`core/textcolour.ts`, `TEXT_FONTS`),
   *  null/absent for the theme's ink and the plain face. */
  colour?: TextColourValue | null;
  font?: string | null;
}

export interface PendingComment {
  /** A quote captured before the composer takes focus. */
  textAnchor?: TextAnchor;
  /** World coordinates of the click. */
  x: number;
  y: number;
  anchorItemId: string | null;
  /** An annotation this comment is about, carried into the posted comment's
   * item references so an agent can find the ink that prompted it. */
  aboutItemId?: string;
}

interface UiStore {
  viewport: Viewport;
  selectedItemIds: string[];
  fannedItemId: string | null;
  drag: DragState | null;
  /** Live neighbour displacements while Option/Alt is held during a drag (ADR 0288). */
  makeRoomOffsets: ReadonlyMap<string, { dx: number; dy: number }> | null;
  setMakeRoomOffsets: (offsets: ReadonlyMap<string, { dx: number; dy: number }> | null) => void;
  /** Item lifted by a 200ms stationary press-and-hold before drag travel begins (ADR 0289). */
  holdLiftedId: string | null;
  setHoldLiftedId: (id: string | null) => void;
  resize: ResizeState | null;
  /** A group gesture's live boxes. `lift` is set by a pointer drag once the
   * press has become one — the gesture's roots, so a dragged group lifts its
   * frame and not its members. A resize or a keyboard nudge never lifts. */
  groupPreview: { id: string; boxes: ReadonlyMap<string, GroupBox>; lift?: readonly string[] } | null;
  groupDropTargetId: string | null;
  /** A ⌘-drag that would put its items on the open canvas: the group they
   * leave, which wears the *Out of …* pill. Cleared with the drop target. */
  groupDropOutId: string | null;
  /** What a press here would take — the dashed outline — and, with ⌘, the
   * group around it or the members a selection box would reach. One answer,
   * `groupAim` in core, read by the hover and the press alike. */
  aim: GroupAim | null;
  marquee: MarqueeState | null;
  /** Alignment guides for the drag in hand: the lines the dragged box has
   * settled onto. World coordinates; empty when nothing is aligned. */
  guides: Guide[];
  /** Equal-gap measures for the same drag: "this side matches that side". */
  spacing: SpacingGuide[];
  /** Item whose content owns the pointer (entered by double-click): an HTML
   * document or a projected browser item. */
  enteredItemId: string | null;
  /** Membership scope; separate from an embedded document owning the pointer. */
  activeGroupId: string | null;
  groupDialog: { kind: "create" | "add" | "inspect" | "migrate"; itemIds: string[]; groupId?: string; at?: { x: number; y: number } } | null;
  /** Item whose name is being edited in place — double-clicking the label, or
   * F2 on the selection. */
  renamingItemId: string | null;
  openThreadId: string | null;
  pendingComment: PendingComment | null;
  /** Where the Text tool is about to put words, or the node whose words are
   * being re-typed. Local by design: an unfinished sentence is nobody else's
   * business, and it becomes everyone's the moment it commits as an item.
   * `itemId` null = a new node at (x, y); set = editing that one in place. */
  pendingText: PendingText | null;
  /** Copied items, held by the app rather than by the system clipboard — see
   *  `lib/clipboard.ts` for why. Survives navigating to another canvas in
   *  this tab, which is what makes pasting across canvases work. */
  clipboard: Clipboard | null;
  /** The open right-click menu, if any — where it is and what it offers.
   *  Local and ephemeral: a menu is a thing one person is looking at. */
  contextMenu: { at: { x: number; y: number }; entries: MenuEntry[] } | null;
  /** The step and face the next new text node opens with — this client's
   *  memory of what you were last writing in, never a canvas fact. */
  lastTextStyle: TextStyle;
  lastTextFace: TextFace;
  /** The paper too: making six post-its is choosing yellow once, not six
   *  times — the same argument that remembers the step. The DEFAULT is still
   *  no paper; this only remembers what you chose last. */
  lastPaper: Paper | null;
  /** The colour and font too, remembered on the same terms (30 Sep 2026). */
  lastTextColour: TextColourValue | null;
  lastTextFont: string | null;
  /** Ink drawn with the Pen that has not landed as an item YET. It lives in
   * world coordinates and is local for the moment between lifting the pen and
   * the settle timer firing, when `commitSketch` turns it into an ordinary
   * item (lib/sketchplace.ts). */
  sketch: InkStroke[];
  /** Why the last attempt to place a drawing failed, if it did. The ink stays
   * on screen and the bar offers a retry — a dropped daemon must not eat it. */
  sketchError: string | null;
  /** P is down: the ink is being held open, and everything drawn until it
   * comes back up belongs to one drawing. */
  penSession: boolean;
  /** The help panel (?): what the canvas answers to. */
  helpOpen: boolean;
  /** Your design vocabulary (`/vocabulary`, proactive-agent phase 10), drawn above the Chat's composer. */
  vocabularyOpen: boolean;
  /** The Pen's color, or null for "whatever color I am" — the identity color
   * worn by your cursor and your face in the pile. Remembered per browser. */
  inkColor: string | null;
  /** The active pointer tool, chosen from the right rail. "select" is the
   * default (click + marquee); "hand" pans on drag; "comment" drops pins.
   * `commentMode` below is kept in lockstep as the derived convenience the
   * comment code already reads — the two never disagree. */
  activeTool: Tool;
  commentMode: boolean;
  /** True while the "/" inline cursor-chip input is open. */
  cursorSignalEditing: boolean;
  /** Active 20-second cursor signal replacing the username on your cursor. */
  cursorSignal: CursorSignal | null;
  setCursorSignalState: (state: { cursorSignalEditing?: boolean; cursorSignal?: CursorSignal | null }) => void;
  /** The mark being PLACED: while set, a click on a sketch on the wall puts
   *  this emoji where the click landed (sprint phase 4's heat map). Local,
   *  like a tool; Escape clears it. Null is the ordinary pointer. */
  stamp: string | null;
  /** The place-a-canvas popup is open (inception phase 1) — shared, so ⌘K
   *  can open the same popover the rail's button does. */
  /** The one Add door: closed, open to anything, or opened on a kind (a row
   *  in the popover, or a launcher action that knew what it wanted). */
  adding: AddKind | "any" | null;
  trashOpen: boolean;
  /** The identity menu, opened by clicking your own face in the pile. */
  identityOpen: boolean;
  /** The Share dialog, beside the pile — who may be here, next to who is. */
  shareOpen: boolean;
  /** The ⌘K command bar: the friction-free lane to your emissary. */
  /** The docked main-thread panel (pill when closed). Persisted per canvas
   * by openMainPanel in MainThreadPanel — set only through it. */
  mainPanelOpen: boolean;
  /** Where this viewer keeps the Chat (`lib/chatplace.ts`). At the bottom the
   *  dock never holds it, so `mainPanelOpen` stays false there. */
  chatAt: ChatAt;
  /** The bottom bar showing its messages, rather than just the composer.
   *  Both are set with `setState`: a setter each is entry bytes for a
   *  feature most visits never touch. */
  chatBarOpen: boolean;
  /** Whether the minimap is drawn open NOW — what every control reads. The
   * choice behind it is remembered per browser (someone who put it away wants
   * it away tomorrow too), but below 460px the width folds it without
   * touching that choice: see `lib/minimapfold.ts` (#182). */
  minimapOpen: boolean;
  /** The three facts `minimapOpen` is derived from; only `kept` is stored. */
  minimapFold: MinimapFold;
  /** Whether the dot grid lights up under the pointer. */
  cursorGlow: boolean;
  /** Pin the top floating clusters into a single full-width OS1-style sticky header. */
  stickyHeader: boolean;
  setStickyHeader: (on: boolean) => void;
  /** Pure full-screen Chat mode covering the canvas with a centered 640px thread. */
  chatFullScreen: boolean;
  setChatFullScreen: (on: boolean) => void;
  /** The full Settings modal (Profile, Preferences, Models, Integrations, Memory). */
  settingsOpen: boolean;
  setSettingsOpen: (on: boolean) => void;
  /** Full screen shows the slide's speaker note to the presenter (N). A
   *  mode you flip, remembered per browser like the minimap. */
  presenterNotes: boolean;
  setPresenterNotes: (on: boolean) => void;
  /** Full screen turns the deck by itself, looping from the last slide to
   *  the first. This tab's, and only while it lasts: pressing play is an act,
   *  so a reload does not start a deck turning on its own. */
  autoAdvance: boolean;
  setAutoAdvance: (on: boolean) => void;
  /** Seconds between slides when it does — remembered per browser, like the
   *  notes, so a presenter's pace is there next time. */
  autoAdvanceSeconds: number;
  setAutoAdvanceSeconds: (seconds: number) => void;
  /** The docked files panel — the canvas as a list of files. Shares the left
   * dock with the main thread (see lib/panels.ts). */
  filesPanelOpen: boolean;
  /** The agent tray — `isocan who` given a home. Shares the left dock. */
  agentsPanelOpen: boolean;
  contextPanelOpen: boolean;
  personasPanelOpen: boolean;
  /** Whether a canvas-carried panel extension occupies the left dock. */
  extensionPanelOpen: boolean;
  /** Item id of the open canvas-carried panel extension, or null. */
  extensionPanelId: string | null;
  /** Whose WORK the camera follows: the agent whose new items it flies to,
   *  or null. Off by default — this moves the canvas on somebody's behalf, so
   *  it is a mode they choose rather than one they discover happening to
   *  them.
   *
   *  Distinct from `followSessionId`, which follows a person's CURSOR. Two
   *  different questions: where somebody is looking, and what they are
   *  making. */
  followingActorId: string | null;
  /** The marks dock on the right — the canvas grouped by reaction. */
  marksOpen: boolean;
  /**
   * Text the Chat should open with, put there by something else.
   *
   * The launcher picks a slash command and does NOT post it: most take an
   * argument — `/variation 3 layouts` is a different request from
   * `/variation` — so it opens the Chat with the command typed and the caret
   * after it, which is the half somebody has not written yet. Cleared by the
   * composer once it has taken it, so it cannot re-apply on the next render.
   */
  pendingChat: string | null;
  /**
   * The ⌘K launcher, and which face it is wearing: `commands` is the list of
   * things to do, `canvases` is the switcher — the same window, so ⌘K's
   * "Switch canvas…" row flips it rather than opening a second one over it.
   * `null` is closed.
   */
  paletteOpen: PaletteMode | null;
  /**
   * The beat between choosing another canvas and standing on it: `out` while
   * this one recedes, `in` while the next one arrives. Set by
   * `lib/canvasswitch.ts`, worn by the canvas surface as a class, and null
   * the rest of the time — so a navigation that is not a switch (Back, a
   * typed address) plays nothing.
   */
  switching: "out" | "in" | null;
  /** The history scrubber along the bottom. Whether it is OPEN lives here;
   * where its playhead is standing lives in `canvasStore.past`, because that
   * is canvas state and every reader of the canvas has to see it. */
  historyOpen: boolean;
  /** Transient Hide-UI mode (`⌘\` / `Ctrl+\`): tucks away chrome while keeping
   *  the canvas live. Never persisted across reloads. */
  uiHidden: boolean;
  setUiHidden: (hidden: boolean) => void;
  toggleUiHidden: () => void;
  /** Controls this browser has hidden — ids from `lib/chrome.ts`. Local, per
   *  browser, like the theme: taste, not a canvas fact. */
  hiddenChrome: string[];
  setChromeHidden: (id: string, hidden: boolean) => void;
  /** Unfinished work a person switched on for themselves — `lib/experiments.ts`.
   *  This browser's, like `hiddenChrome`: it changes what YOU see, never what
   *  the canvas is. */
  experiments: string[];
  setExperiment: (id: string, on: boolean) => void;
  /**
   * **Messages this reader has folded away**, by comment id.
   *
   * A view state and nothing more — not stored on the canvas, because two
   * people reading one thread are not reading it for the same reason, and one
   * of them collapsing a long agent report should not fold it for everybody.
   * Not persisted either: a thread you come back to tomorrow should look like
   * the thread, not like the shape you left it in and have since forgotten.
   */
  collapsedComments: string[];
  toggleComment: (id: string) => void;
  /** Bumped when a runtime module arrives after first paint (modules phase
   *  3), so the slots that read the module list re-render. Never stored. */
  modulesGeneration: number;
  bumpModules: () => void;
  /** The module dialog open over the canvas, if any (proposed: `dialogs`):
   *  which one, and what followed the slash command that opened it. One at a
   *  time, by construction. Never stored. */
  moduleDialog: { id: string; args: string } | null;
  openModuleDialog: (id: string, args?: string) => void;
  closeModuleDialog: () => void;
  /** Google Doc items this browser shows LIVE — the `/preview` frame in
   *  place of the words (Google Docs stage 4). A mode you flip, remembered
   *  per person, never a second item. */
  liveDocs: string[];
  setDocLive: (itemId: string, live: boolean) => void;
  /** Item a panel row is pointing at right now: the canvas outlines it, so a
   * name in a list and a thing on the surface are visibly the same thing. */
  peekedItemId: string | null;
  /**
   * The item the pointer is over on the canvas — distinct from `peekedItemId`,
   * which is the Files panel pointing AT an item from outside.
   *
   * One id rather than a flag per item, so moving the pointer across a canvas
   * re-renders the two items whose state actually changed instead of all of
   * them.
   */
  hoveredItemId: string | null;
  /** The What's new panel. */
  newsOpen: boolean;
  /** Session being followed: the camera tracks their locus until the user
   * takes the wheel back (any manual pan/zoom/jump, or Esc). */
  followSessionId: string | null;
  setViewport: (viewport: Viewport) => void;
  /** Camera-driven viewport update from follow mode — the one mutation that
   * does not read as "the user grabbed the wheel", so it keeps the follow. */
  followViewport: (viewport: Viewport) => void;
  setFollow: (sessionId: string | null) => void;
  /** Replace the selection with one item (or clear it). */
  select: (itemId: string | null) => void;
  setSelection: (itemIds: string[]) => void;
  toggleSelect: (itemId: string) => void;
  setFanned: (itemId: string | null) => void;
  setDrag: (drag: DragState | null) => void;
  setResize: (resize: ResizeState | null) => void;
  setGroupPreview: (preview: UiStore["groupPreview"]) => void;
  setGroupDropTarget: (itemId: string | null, outOf?: string | null) => void;
  setAim: (aim: GroupAim | null) => void;
  setMarquee: (marquee: MarqueeState | null) => void;
  setGuides: (guides: Guide[], spacing?: SpacingGuide[]) => void;
  setEntered: (itemId: string | null) => void;
  setActiveGroup: (itemId: string | null) => void;
  setGroupDialog: (dialog: UiStore["groupDialog"]) => void;
  setRenaming: (itemId: string | null) => void;
  setOpenThread: (threadId: string | null) => void;
  setPendingComment: (pending: PendingComment | null) => void;
  setPendingText: (pending: PendingText | null) => void;
  setClipboard: (clipboard: Clipboard | null) => void;
  setContextMenu: (menu: { at: { x: number; y: number }; entries: MenuEntry[] } | null) => void;
  setLastText: (style: TextStyle, face: TextFace, paper: Paper | null) => void;
  setLastTextInk: (colour: TextColourValue | null, font: string | null) => void;
  setSketchError: (message: string | null) => void;
  setPenSession: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  /** Choose the ink; null goes back to your identity color. */
  setInkColor: (color: string | null) => void;
  /** Start a stroke — the pen went down. */
  beginStroke: (stroke: InkStroke) => void;
  /** The pen moved: another sample on the stroke in hand. */
  extendStroke: (point: InkPoint) => void;
  /** Take back the last stroke — ⌘Z while the ink is still wet. */
  undoStroke: () => void;
  clearSketch: () => void;
  setActiveTool: (tool: Tool) => void;
  setStamp: (stamp: string | null) => void;
  setAdding: (adding: AddKind | "any" | null) => void;
  setCommentMode: (on: boolean) => void;
  setTrashOpen: (open: boolean) => void;
  setIdentityOpen: (open: boolean) => void;
  setShareOpen: (open: boolean) => void;
  setMainPanelOpen: (open: boolean) => void;
  /** A person folding or unfolding the map. Written to storage only on a
   *  wide window; on a narrow one it holds for this visit. */
  setMinimapOpen: (open: boolean) => void;
  /** The width crossing 460px, from the media query. Never stored. */
  setMinimapNarrow: (narrow: boolean) => void;
  /**
   * **The cursor glow, off if you want it off.**
   *
   * Per BROWSER rather than per canvas, and that is the decision. The
   * glow is not a property of anybody's canvas — it is a thing this
   * machine draws under this person's pointer, and a collaborator who
   * finds it distracting should be able to stop it without changing what
   * everybody else sees. `prefers-reduced-motion` already hides it; this
   * is for people who simply do not want it.
   */
  setCursorGlow: (on: boolean) => void;
  setFilesPanelOpen: (open: boolean) => void;
  setAgentsPanelOpen: (open: boolean) => void;
  setContextPanelOpen: (open: boolean) => void;
  setPersonasPanelOpen: (open: boolean) => void;
  setExtensionPanelOpen: (open: boolean) => void;
  setExtensionPanelId: (itemId: string | null) => void;
  setFollowingActor: (actorId: string | null) => void;
  setMarksOpen: (open: boolean) => void;
  setHistoryOpen: (open: boolean) => void;
  setPendingChat: (text: string | null) => void;
  setPaletteOpen: (open: PaletteMode | null) => void;
  setSwitching: (phase: "out" | "in" | null) => void;
  setPeeked: (itemId: string | null) => void;
  setHoveredItem: (itemId: string | null) => void;
  setNewsOpen: (open: boolean) => void;
  /** How wide the docked left panel is, in screen pixels. */
  panelWidth: number;
  setPanelWidth: (width: number) => void;
  /** The workbench's agent column — same rules as `panelWidth`, its own
   * key: the two views are sized for different jobs. */
  wbAgentsWidth: number;
  setWbAgentsWidth: (width: number) => void;
  /** True only while the edge is being dragged — see `setPanelResizing`. */
  panelResizing: boolean;
  setPanelResizing: (resizing: boolean) => void;
  /** The canvas is being dragged under the hand. */
  panning: boolean;
  setPanning: (panning: boolean) => void;
  /** The rail is panning the canvas: `.world` takes a transform transition
   *  for the duration, so the motion is the compositor's and not React's. */
  railPanning: boolean;
  setRailPanning: (on: boolean) => void;
}

const INK_KEY = "isocan.ink";
const MINIMAP_KEY = "isocan.minimap";
const PRESENTER_NOTES_KEY = "isocan.presenterNotes";
const AUTO_ADVANCE_KEY = "isocan.autoAdvanceSeconds";
const PANEL_WIDTH_KEY = "isocan.panelWidth";
const WB_AGENTS_WIDTH_KEY = "isocan.wb.agents.width";
/** The workbench agent column's floor — V1's fixed grid, now the reset. */
export const WB_AGENTS_MIN_WIDTH = 340;

/**
 * How wide the docked left panel is, and how wide it may be.
 *
 * **The old fixed width is the FLOOR, not the default-and-only.** 320 was
 * chosen for a composer and a list of filenames; a thread of real messages
 * with item cards in it wants more, and nothing about the panel needed it to
 * be the same number forever. Narrower than 320 and the composer's chips wrap
 * to one per line, so the floor is a real constraint rather than nostalgia.
 *
 * The ceiling is measured against the WINDOW, not fixed: the canvas has to
 * survive. `CANVAS_MIN` is what is left for it — enough to see an item and
 * the space around it, which is the least that makes the thing behind the
 * panel still a canvas.
 */
export const PANEL_MIN_WIDTH = 320;
const CANVAS_MIN = 360;

export function maxPanelWidth(windowWidth: number): number {
  // **A window that measures zero has not been measured.** A hidden or
  // backgrounded tab reports `innerWidth: 0`, and so does a frame before
  // layout — and taking that at face value would clamp the panel to its floor
  // AND write the floor over whatever width the person had chosen, because
  // this feeds the setter that persists. A preference destroyed by a tab
  // being in the background is a bug you would only ever see afterwards.
  //
  // So an implausible measurement means "no ceiling known", not "no room".
  if (!Number.isFinite(windowWidth) || windowWidth < PANEL_MIN_WIDTH + CANVAS_MIN) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.max(PANEL_MIN_WIDTH, windowWidth - CANVAS_MIN);
}

export function clampPanelWidth(width: number, windowWidth: number): number {
  // The floor is absolute; the ceiling may be unknown (see `maxPanelWidth`).
  // A NaN width — a drag whose arithmetic went wrong — lands on the floor
  // rather than on `NaN`, which would render as no width at all.
  const wanted = Math.round(width);
  if (!Number.isFinite(wanted)) return PANEL_MIN_WIDTH;
  return Math.min(Math.max(wanted, PANEL_MIN_WIDTH), maxPanelWidth(windowWidth));
}

/** The width you last dragged it to. A number in range, or the floor —
 * a stored value from a wider monitor must not strand the panel off-screen,
 * so it is clamped on the way in as well as on the way out. */
function readPanelWidth(): number {
  try {
    const raw = Number(localStorage.getItem(PANEL_WIDTH_KEY));
    if (!Number.isFinite(raw) || raw <= 0) return PANEL_MIN_WIDTH;
    return clampPanelWidth(raw, typeof window === "undefined" ? 1280 : window.innerWidth);
  } catch {
    return PANEL_MIN_WIDTH;
  }
}

function writePanelWidth(width: number): void {
  try {
    localStorage.setItem(PANEL_WIDTH_KEY, String(width));
  } catch {
    // Storage denied: the width holds for this session and no longer.
  }
}

/** The workbench column: same discipline as the dock's width — clamp on the
 * way in AND out, floor on nonsense, ceiling from the window (so the stage
 * keeps `CANVAS_MIN`'s worth of room), survive a denied store. */
export function clampWbAgentsWidth(width: number, windowWidth: number): number {
  const wanted = Math.round(width);
  if (!Number.isFinite(wanted)) return WB_AGENTS_MIN_WIDTH;
  return Math.min(Math.max(wanted, WB_AGENTS_MIN_WIDTH), maxPanelWidth(windowWidth));
}

function readWbAgentsWidth(): number {
  try {
    const raw = Number(localStorage.getItem(WB_AGENTS_WIDTH_KEY));
    if (!Number.isFinite(raw) || raw <= 0) return WB_AGENTS_MIN_WIDTH;
    return clampWbAgentsWidth(raw, typeof window === "undefined" ? 1280 : window.innerWidth);
  } catch {
    return WB_AGENTS_MIN_WIDTH;
  }
}

const HIDDEN_CHROME_KEY = "isocan.hiddenChrome";
const EXPERIMENTS_KEY = "isocan.experiments";
/** The cursor glow, which some people find delightful and some find busy. */
const GLOW_KEY = "isocan.cursorGlow";
const STICKY_HEADER_KEY = "isocan.stickyHeader";
const LIVE_DOCS_KEY = "isocan.liveDocs";

/** A list of ids in local storage; anything unreadable is the empty list,
 *  which is the default a fresh browser has. */
function readIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((one): one is string => typeof one === "string") : [];
  } catch {
    return [];
  }
}

function writeIdList(key: string, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Storage denied: the choice holds for this session and no longer.
  }
}

/** The hidden controls (chrome you can turn off). */
function readHiddenChrome(): string[] {
  return readIdList(HIDDEN_CHROME_KEY);
}

function writeHiddenChrome(ids: string[]): void {
  writeIdList(HIDDEN_CHROME_KEY, ids);
}

function readAutoAdvanceSeconds(): number {
  try {
    const raw = localStorage.getItem(AUTO_ADVANCE_KEY);
    return raw === null ? AUTO_ADVANCE_DEFAULT_S : clampAutoAdvance(raw);
  } catch {
    return AUTO_ADVANCE_DEFAULT_S;
  }
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : raw === "1";
  } catch {
    return fallback;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // Storage denied: the choice holds for this session and no longer.
  }
}

const TEXT_STEP_KEY = "isocan.text.style";
const TEXT_FACE_KEY = "isocan.text.face";
const TEXT_PAPER_KEY = "isocan.text.paper";
const TEXT_COLOR_KEY = "isocan.text.color";
const TEXT_FONT_KEY = "isocan.text.font";

/** A remembered colour or font, checked against what core will draw — a stale
 *  key opens the composer in the theme's ink and the plain face, never in
 *  something that no longer exists. */
function readTextInk(): { lastTextColour: TextColourValue | null; lastTextFont: string | null } {
  try {
    const colour = localStorage.getItem(TEXT_COLOR_KEY);
    return {
      lastTextColour: textInk(colour, false) ? (colour as TextColourValue) : null,
      lastTextFont: textFontFrom(localStorage.getItem(TEXT_FONT_KEY) ?? "")?.name ?? null,
    };
  } catch {
    return { lastTextColour: null, lastTextFont: null };
  }
}

function writeTextInk(colour: string | null, font: string | null): void {
  try {
    for (const [key, value] of [[TEXT_COLOR_KEY, colour], [TEXT_FONT_KEY, font]] as const) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  } catch {
    // As `writeText`: the choice holds for this session.
  }
}

/**
 * **The step and face you last typed in, kept across reloads.**
 *
 * They were remembered already — but only in memory, so every reload dropped
 * back to `body`, and somebody labelling a canvas had to reach for "title"
 * again and again. Reported as exactly that, in a week where reloading was
 * also the only cure for a stale socket, which is what made a per-session
 * memory feel like no memory at all.
 *
 * Validated against the closed sets rather than trusted: a hand-edited or
 * stale key must not be able to open the composer at a step that no longer
 * exists, and the fallback is the same default a first visit gets.
 */
function readTextStyle(): TextStyle {
  try {
    const raw = localStorage.getItem(TEXT_STEP_KEY);
    return TEXT_STYLES.includes(raw as TextStyle) ? (raw as TextStyle) : "body";
  } catch {
    return "body";
  }
}

function readTextFace(): TextFace {
  try {
    const raw = localStorage.getItem(TEXT_FACE_KEY);
    return TEXT_FACES.includes(raw as TextFace) ? (raw as TextFace) : "sans";
  } catch {
    return "sans";
  }
}

function readPaper(): Paper | null {
  try {
    const raw = localStorage.getItem(TEXT_PAPER_KEY);
    // `isPaper` is the closed set's own check: a stale key must not open the
    // composer on a colour that no longer exists.
    return isPaper(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeText(style: TextStyle, face: TextFace, paper: Paper | null): void {
  try {
    localStorage.setItem(TEXT_STEP_KEY, style);
    localStorage.setItem(TEXT_FACE_KEY, face);
    if (paper === null) localStorage.removeItem(TEXT_PAPER_KEY);
    else localStorage.setItem(TEXT_PAPER_KEY, paper);
  } catch {
    // A browser refusing storage is not a reason to refuse the tool.
  }
}

/** The ink you last dipped into, if any. Only a literal hex survives the trip
 * back — the value ends up inside a saved SVG. */
function readInkColor(): string | null {
  try {
    const raw = localStorage.getItem(INK_KEY);
    return raw && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeInkColor(color: string | null): void {
  try {
    if (color === null) localStorage.removeItem(INK_KEY);
    else localStorage.setItem(INK_KEY, color);
  } catch {
    // A browser with storage denied still draws; it just forgets the choice.
  }
}

/** Local-only UI state — never synced, deliberately per-client. */
export const useUiStore = create<UiStore>((set, get) => {
  // The width is read once here, so the first paint on a phone is already
  // folded rather than open for a frame and then folding; the Minimap keeps
  // it current from then on.
  const minimapFold: MinimapFold = {
    kept: readFlag(MINIMAP_KEY, true),
    narrow: narrowNow(),
    narrowOpen: false,
  };
  // Fan-out and entered-HTML only make sense for a single-item selection.
  // The same ids in the same order keep the held list (cleanup RP-8, 27 Sep
  // 2026): a marquee writes a fresh array on every pointermove, and each new
  // identity re-rendered every whole-selection reader and asked for a presence
  // beat (CanvasPage), which comes back as a roster (RP-1).
  const selectionSideEffects = (s: UiStore, next: string[]) => ({
    selectedItemIds: shallow(s.selectedItemIds, next) ? s.selectedItemIds : next,
    fannedItemId: next.length === 1 && s.fannedItemId === next[0] ? s.fannedItemId : null,
    enteredItemId: next.length === 1 && s.enteredItemId === next[0] ? s.enteredItemId : null,
  });
  return {
    viewport: { tx: 0, ty: 0, scale: 1 },
    selectedItemIds: [],
    fannedItemId: null,
    drag: null,
    makeRoomOffsets: null,
    setMakeRoomOffsets: (makeRoomOffsets) => {
      get().makeRoomOffsets = makeRoomOffsets;
      publishGesturePatch({ makeRoomOffsets });
    },
    holdLiftedId: null,
    setHoldLiftedId: (holdLiftedId) => set({ holdLiftedId }),
    resize: null,
    groupPreview: null,
    groupDropTargetId: null,
    groupDropOutId: null,
    aim: null,
    marquee: null,
    guides: [],
    spacing: [],
    enteredItemId: null,
    activeGroupId: null,
    groupDialog: null,
    renamingItemId: null,
    openThreadId: null,
    pendingComment: null,
    pendingText: null,
    clipboard: null,
    contextMenu: null,
    lastTextStyle: readTextStyle(),
    lastTextFace: readTextFace(),
    lastPaper: readPaper(),
    ...readTextInk(),
    sketch: [],
    sketchError: null,
    penSession: false,
    helpOpen: false,
    vocabularyOpen: false,
    inkColor: readInkColor(),
    activeTool: "select",
    commentMode: false,
    cursorSignalEditing: false,
    cursorSignal: null,
    setCursorSignalState: (state) => set(state),
    stamp: null,
    adding: null,
    trashOpen: false,
    identityOpen: false,
    shareOpen: false,
    mainPanelOpen: false,
    chatAt: readChatAt(),
    chatBarOpen: false,
    minimapOpen: minimapShown(minimapFold),
    minimapFold,
    cursorGlow: readFlag(GLOW_KEY, true),
    stickyHeader: readFlag(STICKY_HEADER_KEY, false),
    chatFullScreen: false,
    setChatFullScreen: (chatFullScreen) => set({ chatFullScreen }),
    settingsOpen: false,
    setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    presenterNotes: readFlag(PRESENTER_NOTES_KEY, false),
    autoAdvance: false,
    autoAdvanceSeconds: readAutoAdvanceSeconds(),
    panelWidth: readPanelWidth(),
    panelResizing: false,
    panning: false,
    railPanning: false,
    filesPanelOpen: false,
    agentsPanelOpen: false,
    contextPanelOpen: false,
    personasPanelOpen: false,
    extensionPanelOpen: false,
    extensionPanelId: null,
    followingActorId: null,
    marksOpen: false,
    historyOpen: false,
    uiHidden: false,
    setUiHidden: (uiHidden) => set({ uiHidden }),
    toggleUiHidden: () => set((s) => ({ uiHidden: !s.uiHidden })),
    hiddenChrome: readHiddenChrome(),
    experiments: readIdList(EXPERIMENTS_KEY),
    collapsedComments: [],
    modulesGeneration: 0,
    bumpModules: () => set((s) => ({ modulesGeneration: s.modulesGeneration + 1 })),
    moduleDialog: null,
    openModuleDialog: (id, args = "") => set({ moduleDialog: { id, args } }),
    closeModuleDialog: () => set({ moduleDialog: null }),
    liveDocs: readIdList(LIVE_DOCS_KEY),
    pendingChat: null,
    paletteOpen: null,
    switching: null,
    peekedItemId: null,
    hoveredItemId: null,
    newsOpen: false,
    followSessionId: null,
    // Every existing caller of setViewport is a user gesture (wheel, drag,
    // zoom buttons, a jump) — each one hands the camera back to the user.
    // Camera ticks publish on `useViewportStore` so 250 ItemViews' `useUiStore`
    // selectors stay completely silent during pan/zoom; `get().viewport` is
    // updated in place for imperative readers.
    setViewport: (viewport) => {
      const cur = get();
      cur.viewport = viewport;
      useViewportStore.getState().setViewport(viewport);
      if (cur.followSessionId !== null) set({ viewport, followSessionId: null });
    },
    followViewport: (viewport) => {
      get().viewport = viewport;
      useViewportStore.getState().setViewport(viewport);
    },
    setFollow: (followSessionId) => set({ followSessionId }),
    select: (itemId) => set((s) => selectionSideEffects(s, itemId === null ? [] : [itemId])),
    setSelection: (itemIds) => set((s) => selectionSideEffects(s, itemIds)),
    toggleSelect: (itemId) =>
      set((s) =>
        selectionSideEffects(
          s,
          s.selectedItemIds.includes(itemId)
            ? s.selectedItemIds.filter((id) => id !== itemId)
            : [...s.selectedItemIds, itemId],
        ),
      ),
    setFanned: (fannedItemId) => set({ fannedItemId }),
    setDrag: (drag) => {
      get().drag = drag;
      publishGesturePatch({ drag });
    },
    setResize: (resize) => {
      get().resize = resize;
      publishGesturePatch({ resize });
    },
    setGroupPreview: (groupPreview) => {
      get().groupPreview = groupPreview;
      publishGesturePatch({ groupPreview });
    },
    setGroupDropTarget: (groupDropTargetId, groupDropOutId = null) =>
      set((s) =>
        s.groupDropTargetId === groupDropTargetId && s.groupDropOutId === groupDropOutId
          ? s
          : { groupDropTargetId, groupDropOutId },
      ),
    setAim: (aim) => set({ aim }),
    setMarquee: (marquee) => set({ marquee }),
    setGuides: (guides, spacing = []) =>
      set((s) =>
        guides.length === 0 && spacing.length === 0 && s.guides.length === 0 && s.spacing.length === 0
          ? s
          : { guides, spacing },
      ),
    setEntered: (enteredItemId) => set({ enteredItemId }),
    setActiveGroup: (activeGroupId) => set({ activeGroupId, enteredItemId: null, selectedItemIds: [] }),
    setGroupDialog: (groupDialog) => set({ groupDialog }),
    setRenaming: (renamingItemId) => set({ renamingItemId }),
    setOpenThread: (openThreadId) => set({ openThreadId }),
    setPendingComment: (pendingComment) => set({ pendingComment }),
    /**
     * **Closing a one-shot placement hands the tool back.**
     *
     * In the setter rather than at the call sites because there are three of
     * them and two are in `TextComposer` alone — commit, and Escape. A rule
     * carried out in three places is a rule that will be carried out in two.
     *
     * Only when the text tool is still the active one: picking another tool
     * while the composer is open has already answered the question, and
     * putting Select back on top of that would undo a choice the person made
     * more recently than this.
     */
    setPendingText: (pendingText) =>
      set((s) =>
        pendingText === null && s.pendingText?.oneShot === true && s.activeTool === "text"
          ? { pendingText, activeTool: "select" as Tool }
          : { pendingText: pendingText && pendingText.containerId === undefined ? { ...pendingText, containerId: s.activeGroupId } : pendingText },
      ),
    setClipboard: (clipboard) => set({ clipboard }),
    setContextMenu: (contextMenu) => set({ contextMenu }),
    setLastTextInk: (lastTextColour, lastTextFont) => {
      writeTextInk(lastTextColour, lastTextFont);
      set({ lastTextColour, lastTextFont });
    },
    setLastText: (lastTextStyle, lastTextFace, lastPaper) => {
      writeText(lastTextStyle, lastTextFace, lastPaper);
      set({ lastTextStyle, lastTextFace, lastPaper });
    },
    setSketchError: (sketchError) => set({ sketchError }),
    setPenSession: (penSession) => set({ penSession }),
    setHelpOpen: (helpOpen) => set({ helpOpen }),
    setInkColor: (inkColor) => {
      writeInkColor(inkColor);
      set({ inkColor });
    },
    beginStroke: (stroke) => set((s) => ({ sketch: [...s.sketch, stroke] })),
    extendStroke: (point) =>
      set((s) => {
        const last = s.sketch[s.sketch.length - 1];
        if (!last) return {};
        return {
          sketch: [...s.sketch.slice(0, -1), { ...last, points: [...last.points, point] }],
        };
      }),
    undoStroke: () => set((s) => ({ sketch: s.sketch.slice(0, -1) })),
    clearSketch: () => set({ sketch: [], sketchError: null }),
    // activeTool is the source of truth; commentMode is its "comment" facet,
    // set together so the two can never drift.
    setActiveTool: (activeTool) => set({ activeTool, commentMode: activeTool === "comment" }),
    setStamp: (stamp) => set({ stamp }),
    setAdding: (adding) => set({ adding }),
    setCommentMode: (commentMode) =>
      set((s) => ({
        commentMode,
        activeTool: commentMode ? "comment" : s.activeTool === "comment" ? "select" : s.activeTool,
      })),
    setTrashOpen: (trashOpen) => set({ trashOpen }),
    // The two popovers hang off the same corner and would overlap. Opening
    // one closes the other rather than letting them stack.
    setIdentityOpen: (identityOpen) => set({ identityOpen, ...(identityOpen ? { shareOpen: false } : {}) }),
    setShareOpen: (shareOpen) => set({ shareOpen, ...(shareOpen ? { identityOpen: false } : {}) }),
    setMainPanelOpen: (mainPanelOpen) => set({ mainPanelOpen }),
    setFilesPanelOpen: (filesPanelOpen) => set({ filesPanelOpen }),
    setAgentsPanelOpen: (agentsPanelOpen) => set({ agentsPanelOpen }),
    setContextPanelOpen: (contextPanelOpen) => set({ contextPanelOpen }),
    setPersonasPanelOpen: (personasPanelOpen) => set({ personasPanelOpen }),
    setExtensionPanelOpen: (extensionPanelOpen) => set({ extensionPanelOpen }),
    setExtensionPanelId: (extensionPanelId) => set({ extensionPanelId }),
    setFollowingActor: (followingActorId) => set({ followingActorId }),
    setMarksOpen: (marksOpen) => set({ marksOpen }),
    setHistoryOpen: (historyOpen) => set({ historyOpen }),
    setChromeHidden: (id, hidden) =>
      set((s) => {
        const hiddenChrome = hidden
          ? s.hiddenChrome.includes(id)
            ? s.hiddenChrome
            : [...s.hiddenChrome, id]
          : s.hiddenChrome.filter((one) => one !== id);
        writeHiddenChrome(hiddenChrome);
        return { hiddenChrome };
      }),
    setExperiment: (id, on) =>
      set((s) => {
        const experiments = on
          ? s.experiments.includes(id)
            ? s.experiments
            : [...s.experiments, id]
          : s.experiments.filter((one) => one !== id);
        try {
          localStorage.setItem(EXPERIMENTS_KEY, JSON.stringify(experiments));
        } catch {
          // A browser that will not store this still runs the app; the switch
          // simply does not survive a reload, which is the same bargain every
          // other preference here makes.
        }
        return { experiments };
      }),
    toggleComment: (id) =>
      set((s) => ({
        collapsedComments: s.collapsedComments.includes(id)
          ? s.collapsedComments.filter((one) => one !== id)
          : [...s.collapsedComments, id],
      })),
    setDocLive: (itemId, live) =>
      set((s) => {
        const liveDocs = live
          ? s.liveDocs.includes(itemId)
            ? s.liveDocs
            : [...s.liveDocs, itemId]
          : s.liveDocs.filter((one) => one !== itemId);
        writeIdList(LIVE_DOCS_KEY, liveDocs);
        return { liveDocs };
      }),
    setPendingChat: (pendingChat) => set({ pendingChat }),
    setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
    setSwitching: (switching) => set({ switching }),
    setPeeked: (peekedItemId) => set({ peekedItemId }),
    setHoveredItem: (hoveredItemId) => set({ hoveredItemId }),
    setNewsOpen: (newsOpen) => set({ newsOpen }),
    /**
     * Chrome that steps aside for the panel EASES to its new place, which is
     * right when the panel opens or closes — one step, and a thing that
     * teleports reads as a glitch. It is wrong while the edge is being
     * dragged: the width changes every frame, so a 0.22s ease means the
     * minimap trails your hand the whole way and settles a fifth of a second
     * after you stop. This flag is how the stylesheet tells those two apart.
     */
    setPanelResizing: (panelResizing) => set({ panelResizing }),
    /**
     * Whether the canvas is being dragged under the hand right now.
     *
     * It was local state in `CanvasViewport`, which was fine while nothing
     * outside that component needed to know. `useLaneFollow` in
     * `MainThreadPanel` does: a camera that flies to the thing somebody is
     * working on must not fight a hand that is already moving the canvas.
     *
     * The lane tethers needed it first and are gone; this outlived them
     * because the reason generalises — anything outside the viewport that
     * reacts to the camera wants to know when a person is driving it.
     */
    setPanning: (panning) => set((s) => (s.panning === panning ? s : { panning })),
    setRailPanning: (railPanning) => set({ railPanning }),
    setPanelWidth: (width) => {
      // Clamped HERE rather than at the drag, so every caller gets the same
      // answer: the keyboard resize, a restored value, and a pointer that
      // travelled past the window edge all land in range.
      const panelWidth = clampPanelWidth(width, window.innerWidth);
      writePanelWidth(panelWidth);
      set({ panelWidth });
    },
    wbAgentsWidth: readWbAgentsWidth(),
    setWbAgentsWidth: (width) => {
      const wbAgentsWidth = clampWbAgentsWidth(width, window.innerWidth);
      try {
        localStorage.setItem(WB_AGENTS_WIDTH_KEY, String(wbAgentsWidth));
      } catch {
        // Storage denied: the width holds for this session and no longer.
      }
      set({ wbAgentsWidth });
    },
    setPresenterNotes: (presenterNotes) => {
      writeFlag(PRESENTER_NOTES_KEY, presenterNotes);
      set({ presenterNotes });
    },
    setAutoAdvance: (autoAdvance) => set({ autoAdvance }),
    setAutoAdvanceSeconds: (seconds) => {
      const autoAdvanceSeconds = clampAutoAdvance(seconds);
      try {
        localStorage.setItem(AUTO_ADVANCE_KEY, String(autoAdvanceSeconds));
      } catch {
        // Private mode or blocked storage: the pace holds for this tab.
      }
      set({ autoAdvanceSeconds });
    },
    setCursorGlow: (cursorGlow) => {
      writeFlag(GLOW_KEY, cursorGlow);
      set({ cursorGlow });
    },
    setStickyHeader: (stickyHeader) => {
      writeFlag(STICKY_HEADER_KEY, stickyHeader);
      set({ stickyHeader });
    },
    setMinimapOpen: (open) => {
      const { fold, store } = chooseMinimap(get().minimapFold, open);
      // Only a wide window's choice is a preference. A narrow one is this
      // visit's, and writing it would be the width deciding the desktop.
      if (store) writeFlag(MINIMAP_KEY, open);
      set({ minimapFold: fold, minimapOpen: minimapShown(fold) });
    },
    setMinimapNarrow: (narrow) => {
      const was = get().minimapFold;
      if (was.narrow === narrow) return;
      const fold = { ...was, narrow };
      set({ minimapFold: fold, minimapOpen: minimapShown(fold) });
    },
  };
});

// Keep `useViewportStore` + `useSettledScaleStore` in sync if a caller (e.g. a
// test) writes `useUiStore.setState({ viewport })` directly instead of calling
// `setViewport`. Normal 60Hz pan/zoom mutates `cur.viewport` in place without
// triggering `useUiStore.subscribe`, so this adds zero hot-path overhead.
useUiStore.subscribe((s, prev) => {
  if (s.viewport !== prev.viewport) {
    useViewportStore.getState().setViewport(s.viewport);
  }
  if (
    s.drag !== prev.drag ||
    s.groupPreview !== prev.groupPreview ||
    s.resize !== prev.resize ||
    s.makeRoomOffsets !== prev.makeRoomOffsets
  ) {
    publishGesturePatch({
      drag: s.drag,
      groupPreview: s.groupPreview,
      resize: s.resize,
      makeRoomOffsets: s.makeRoomOffsets,
    });
  }
});
