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

import { selectCreatedItems } from "../lib/groupplacement.ts";
import { createGroupNudger } from "../lib/groupgestures.ts";
import { groundOf, groupAncestors, groupScopeRoots, isGroupItem } from "@isocan/core";
import { useShallow } from "zustand/react/shallow";
import { enterCanvasGroup, leaveCanvasGroup, openGroupCreation, changeCanvasGroup, groupsEnabled, groupTask, removeFromCanvasGroup } from "../lib/canvasgroups.ts";
import { CanvasGroupScope } from "../components/CanvasGroupScope.tsx";
import { presentedCanvas, presentedLocus } from "../lib/presentation.ts";
import { currentPresentation } from "../lib/canvasPresentation.ts";
import { type CSSProperties, Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, useLocation, useMatch, useNavigate, useParams } from "react-router-dom";
import type { Actor } from "@isocan/core";
import {
  DECK_ROUTE,
  MODULE_PAGE_ROUTE,
  WORKBENCH_ROUTE,
  THREAD_QUERY,
  anchorOffset,
  itemPath,
  moduleMarks,
  nodeCapabilitiesFor,
  workbenchItemPath,
  workbenchPath,
} from "@isocan/core";
import {
  clearCursorSignal,
  connectToCanvas,
  disconnect,
  setNotice,
  loadBacking,
  publishSelection,
  setPresenceActor,
  startCursorSignal,
  useCanvasStore,
} from "../stores/canvasStore.ts";
import { useUiStore } from "../stores/uiStore.ts";
import { captureClipboard, pasteInto } from "../lib/clipboard.ts";
import { redo, undo } from "../lib/api.ts";
import { deleteItems, downloadItem } from "../lib/itemactions.ts";
import { applyLocalEcho, flashNotice, sendEchoed, unsynced } from "../stores/canvasStore.ts";
import { centerOn, fitInto, itemsBounds } from "../lib/viewport.ts";
import { stageRect } from "../lib/stage.ts";
import { checkForUpdate, mayReloadUnseen } from "../lib/appversion.ts";
import { arriveSketch, placeSketch } from "../lib/sketch.ts";
import { CanvasViewport } from "../components/CanvasViewport.tsx";
import { pageTitle } from "../lib/title.ts";
import { groundMidStyle, groundToken, groundToneAttr } from "../lib/groundtoken.ts";
import { useGroundSamples } from "../lib/groundsample.ts";
import { itemThread } from "../components/CommentLayer.tsx";

/**
 * A lazy chunk, and that is a budget rather than a style: the main bundle is
 * past its 600KB warning, and the canvas path must pay nothing for a view it
 * has not flipped to.
 */
const Workbench = lazy(() =>
  import("../components/Workbench.tsx").then((m) => ({ default: m.Workbench })),
);
/**
 * **Full screen is a place you go, not a thing the canvas is wearing.** It is
 * mounted only for a route with an item in it, and it carries `ArtifactStage`
 * — the editor surface — behind it. Both were in the bytes of every first
 * visit for a gesture that needs a deliberate keystroke or a URL.
 */
const FullScreen = lazy(() => import("../components/FullScreen.tsx").then((m) => ({ default: m.FullScreen })));
/** Printing is a deliberate route, so its HTML exporter is absent from first paint. */
const DeckPrint = lazy(() => import("../components/DeckPrint.tsx").then((m) => ({ default: m.DeckPrint })));
const ModulePage = lazy(() => import("../components/ModulePage.tsx").then((m) => ({ default: m.ModulePage })));
const ModuleOverlays = lazy(() => import("../components/ModuleOverlays.tsx").then((m) => ({ default: m.ModuleOverlays })));
/** Semantic Zoom (an experiment): loaded only for a person who turned it on. */
const SemanticZoom = lazy(() => import("../components/SemanticZoom.tsx"));
/** Workspace composition is paid for only when someone opens a workspace. */
const ModuleWorkspaceView = lazy(() =>
  import("../components/ModuleWorkspace.tsx").then((m) => ({ default: m.ModuleWorkspaceView })),
);
import { modules, moduleWorkspace } from "../modules.ts";
/** Module chrome loads when a module supplies it or a person opens its dialog. */
const ModuleDialogs = lazy(() => import("../components/ModuleDialogs.tsx").then((m) => ({ default: m.ModuleDialogs })));
const PromptPill = lazy(() => import("../components/shell/PromptPill.tsx"));
const AgentDock = lazy(() => import("../components/shell/AgentDock.tsx"));
const FullScreenChat = lazy(() => import("../components/shell/FullScreenChat.tsx"));
import { useChromeHidden } from "../lib/hideable.ts";
import { Viewer } from "../components/LazyViewer.tsx";
import { usePhone } from "../lib/phone.ts";
import type { PriorVisit } from "../lib/visitdigest.ts";
import type { PhoneVisit } from "../components/PhoneFace.tsx";
/** Where the Chat goes, and the way there (`lib/chatplace.ts`): the bar at the
 *  bottom, or the docked Chat's Move button and header drag. Lazy — none of it
 *  is needed to paint the Chat, only to move it. */
const ChatPlace = lazy(() => import("../components/ChatBar.tsx"));
const PhoneFace = lazy(() => import("../components/PhoneFace.tsx").then((m) => ({ default: m.PhoneFace })));
const AwayPanel = lazy(() => import("../components/VisitDigest.tsx").then((m) => ({ default: m.AwayPanel })));
const StuckCard = lazy(() => import("../components/StuckCard.tsx"));
const CanvasTools = lazy(() => import("../components/CanvasTools.tsx").then((m) => ({ default: m.CanvasTools })));
/** Asked for by a keystroke and unmounted when closed, so it need not be in
 *  the bytes a first visit downloads. */
const Scrubber = lazy(() => import("../components/Scrubber.tsx").then((m) => ({ default: m.Scrubber })));
import { WhatsNew } from "../components/WhatsNew.tsx";
/**
 * **Loaded only when it is opened, reclaiming the bytes #267 named.** Help is
 * opened with `?` by somebody who wants it and by nobody else, and it pulled
 * the shortcut tables and the command registry into the first paint to sit
 * there closed. Split here because the ceiling commit says to look for a cheap
 * win before raising the number, and this was the win it pointed at.
 */
const HelpPanel = lazy(() => import("../components/HelpPanel.tsx").then((m) => ({ default: m.HelpPanel })));
import { ZoomControls } from "../components/ZoomControls.tsx";
import { Toolbar } from "../components/Toolbar.tsx";
import { Minimap } from "../components/Minimap.tsx";
import { revealItem, zoomBy, zoomTo100, zoomToFit, zoomToSelection } from "../lib/zoomactions.ts";
import { findNextItem, nearestToPoint, type Direction } from "../lib/spatialnav.ts";
import { screenToWorld } from "../lib/viewport.ts";
import { TrashPanel } from "../components/LazyTrashPanel.tsx";
import { DesignComparisonHost } from "../components/DesignComparisonButton.tsx";
import { MainThreadPanel } from "../components/MainThreadPanel.tsx";
import { RailStrip } from "../components/RailStrip.tsx";
import { chatHiddenNow, embeddedNow, openPanel } from "../lib/panels.ts";
import { FilesPanel } from "../components/LazyFilesPanel.tsx";
import { AgentTray } from "../components/LazyAgentTray.tsx";
import { ContextPanel } from "../components/LazyContextPanel.tsx";
import { PersonasPanel } from "../components/LazyPersonasPanel.tsx";
import { ExtensionPanel } from "../components/LazyExtensionPanel.tsx";
import { ReactionBar } from "../components/LazyReactionBar.tsx";
import { restoreReactionBar } from "../lib/reactionbar.ts";
import { CommentToasts } from "../components/LazyCommentToasts.tsx";
import { OfflineBar } from "../components/LazyOfflineBar.tsx";
import { SprintChip } from "../components/LazySprintChip.tsx";
import { unreadThreads, useUnreadStore } from "../stores/unreadStore.ts";
import { crossesCover, hasTextSelection, isTyping } from "../lib/keys.ts";
import { recordVisit } from "../lib/recents.ts";
import { noteVisit } from "../lib/seen.ts";
import { OwnCursor } from "../components/OwnCursor.tsx";
import { useCanvasHome } from "../lib/homes.ts";
import { canEditNow, useCanEdit } from "../lib/capability.ts";
import { chromeTweakMenu } from "../lib/chromemenu.tsx";
import { UI_TWEAKS_PROP, toggleUiDevtools, useUiTweaksSignal } from "../lib/uitweaks.ts";
import { CanvasArrivalVeil } from "../components/CanvasFinding.tsx";

/* Below the imports, and it has to stay there: vite's dev transform rewrites
 * `import { lazy } from "react"` into a binding at the import's own position,
 * so a `lazy()` call above it is a temporal dead zone and the page throws
 * "Cannot access 'lazy' before initialization". Rollup hoists, so the built
 * bundle and CI never saw it — only `npm run dev` did. */
const ElsewherePage = lazy(() =>
  import("./ElsewherePage.tsx").then((m) => ({ default: m.ElsewherePage })),
);
const CanvasGroupPanel = lazy(() =>
  import("../components/CanvasGroupPanel.tsx").then((m) => ({ default: m.CanvasGroupPanel })),
);
const UiDevtools = lazy(() => import("../components/UiDevtools.tsx"));

/** Arrow keys → a world-space direction. */
const NUDGES: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Shift makes it a stride instead of a step. */
const NUDGE_BIG = 10;

/**
 * The keys that write, for the read-only canvas: delete and backspace,
 * paste, undo and redo, the arrow nudge, the tool letters (T, C — P is the
 * viewport's), ⇧C (comment on the selection), ⇧F (fit the item to its
 * content) and F2 (rename). Navigation keys are not here: a reader arrows
 * between items with ⌘, fits, zooms and opens full screen like anyone.
 */
function writesByKey(e: KeyboardEvent): boolean {
  const meta = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (meta) return key === "v" || key === "z" || key === "g";
  if (e.key === "Delete" || e.key === "Backspace" || e.key === "F2") return true;
  if (NUDGES[e.key]) return true;
  if (e.shiftKey) return key === "c" || key === "f";
  return key === "t" || key === "c";
}

/** How long after the last arrow press the move is written. */
const NUDGE_FLUSH_MS = 350;

function moveOp(moves: Array<{ itemId: string; x: number; y: number }>) {
  return moves.length === 1
    ? ({ type: "item.move", ...moves[0]! } as const)
    : ({ type: "items.move", moves } as const);
}

/**
 * The tab says which canvas, which place, and what is unread.
 *
 * It said "isocan" everywhere, which is the least useful thing a tab can
 * say to somebody holding six of them — and a canvas, its workbench and a
 * screen full-size are three addresses you keep at once. The rule is in
 * `lib/title.ts`, where a test can hold it; the unread count that used to
 * be this effect's whole job is now one part of it.
 *
 * A component of its own, drawing nothing, beside the page rather than in
 * it, so that the canvas and the joins it has to follow re-render this and
 * not the page (cleanup RP-6, 27 Sep 2026): as an effect of `CanvasSurface`
 * it made the page subscribe to both, and every op anybody made rendered the
 * whole chrome again.
 */
function TabTitle({ actor }: { actor: Actor }) {
  // The same reading of the route as `CanvasSurface`'s, below — the match
  // first, so no short-circuit ever skips the hook.
  const { itemId, wbItemId } = useParams<{ itemId?: string; wbItemId?: string }>();
  const onWorkbench = useMatch(WORKBENCH_ROUTE) !== null || wbItemId !== undefined;
  const staged = itemId ?? wbItemId ?? null;
  const canvasTitle = useCanvasStore((s) => s.record?.title ?? null);
  const canvas = useCanvasStore((s) => s.past?.canvas ?? s.canvas);
  const joined = useCanvasStore((s) => s.actorJoins);
  const seen = useUnreadStore((s) => s.seen);
  useEffect(() => {
    const count = canvas ? unreadThreads(canvas, seen, actor.id, joined).length : 0;
    document.title = pageTitle({
      canvas: canvasTitle,
      cover: onWorkbench ? "workbench" : staged ? "item" : null,
      item: staged ? (canvas?.items[staged]?.title ?? null) : null,
      unread: count,
    });
    return () => {
      document.title = pageTitle({});
    };
  }, [canvas, canvasTitle, seen, actor.id, joined, staged, onWorkbench]);
  return null;
}

/**
 * **The per-canvas door, checked before anything is opened** (phase 10.3).
 *
 * A daemon serves the app for the canvases whose home it is and signposts the
 * rest, but that guard lives on `GET /p/<id>` and a react-router `<Link>`
 * never asks the server anything. So the route asks: is this canvas ours to
 * render? Only when the answer is yes does `CanvasSurface` mount — and mount
 * is the moment that matters, because it is where the socket is opened, the
 * IndexedDB replica is written and the tab starts behaving like a copy of a
 * canvas whose real copy is somewhere else.
 *
 * A gate rather than a branch inside the page for exactly that reason: React
 * runs a mounted component's effects before any conditional render can undo
 * them, so a check made after mounting would be a check made after the damage.
 * `lib/homes.ts` holds what "yes" means, including why a daemon that does not
 * answer at all is a yes.
 */
export function CanvasPage(props: {
  actor: Actor;
  onIdentity: (actor: Actor | null) => void;
}) {
  const { canvasId } = useParams<{ canvasId: string }>();
  const where = useCanvasHome(canvasId ?? null);
  if (!canvasId) return null;
  if (where.state === "elsewhere") {
    return <ElsewherePage canvasId={canvasId} home={where.home} />;
  }
  const asking = where.state === "asking";
  return (
    <>
      {!asking && <TabTitle {...props} />}
      {!asking && <CanvasSurface {...props} />}
      <CanvasArrivalVeil key={canvasId} canvasId={canvasId} asking={asking} />
    </>
  );
}

function CanvasSurface({
  actor,
  onIdentity,
}: {
  actor: Actor;
  onIdentity: (actor: Actor | null) => void;
}) {
  // `itemId` is full screen's; `wbItemId` is the workbench's. Two names on
  // purpose — both cover routes mount THIS element, and useParams merges
  // whatever the matched pattern captured, so a shared name could not say
  // which cover is up (address.ts, WORKBENCH_ROUTE).
  const { canvasId, itemId, wbItemId } = useParams<{
    canvasId: string;
    itemId?: string;
    wbItemId?: string;
  }>();
  // Unconditional hook call, then the ||: the match must not sit behind a
  // short-circuit or the hook order changes with the route.
  const wbRootMatch = useMatch(WORKBENCH_ROUTE);
  const onWorkbench = wbItemId !== undefined || wbRootMatch !== null;
  // The third cover: the deck laid out for paper (DeckPrint.tsx).
  const onDeck = useMatch(DECK_ROUTE) !== null;
  // A module's page (ModulePage.tsx): the segment names which.
  const pageSegment = useMatch(MODULE_PAGE_ROUTE)?.params.segment ?? null;
  useUiStore((s) => s.modulesGeneration);
  const workspace = pageSegment ? moduleWorkspace(pageSegment) : null;
  const topFadeHidden = useChromeHidden("canvas.topfade");
  /* The token the canvas's own ground paints with, so the wash under the
     top controls is the colour of what it is washing. Null on a canvas with
     no ground, where the stylesheet's `--ground` fallback is right. */
  const fadeTone = useCanvasStore((s) => groundToken(s.record ?? null));
  /* Which ink the canvas's ground takes — dark, light or mid — stamped on
     the page so the ground tier in styles.css switches with one attribute
     (smart contrast). Absent on the dot grid. Derived in every browser from
     the ground it draws; nothing is written for it. */
  const groundHash = useCanvasStore((s) => (s.record ? groundOf(s.record) : null));
  const groundSample = useGroundSamples((s) => (groundHash ? s.byHash[groundHash] : undefined));
  const groundTone = useCanvasStore((s) => groundToneAttr(s.record ?? null, groundSample));
  const groundMid = useCanvasStore(useShallow((s) => groundMidStyle(s.record ?? null, groundSample)));
  /* Stuck (proactive-agent phase 7): the card loads only while this person has said something in the last
     fifteen minutes (core's STUCK_WINDOW_MS, restated so the entry chunk does not carry the module). */
  const recentlyAsked = useCanvasStore((s) => {
    if (!s.canvas) return false;
    const since = new Date(Date.now() - 15 * 60_000).toISOString();
    return Object.values(s.canvas.threads).some((t) => {
      for (let i = t.comments.length - 1; i >= 0 && t.comments[i]!.createdAt >= since; i--) if (t.comments[i]!.author.id === actor.id) return true;
      return false;
    });
  });
  const navigate = useNavigate();
  const panelResizing = useUiStore((s) => s.panelResizing);
  const historyOpen = useUiStore((s) => s.historyOpen);
  /* Read here rather than inside the panel, because the panel is no longer
     mounted while it is shut — the flag has to be the thing that mounts it. */
  const helpOpen = useUiStore((s) => s.helpOpen);
  const uiHidden = useUiStore((s) => s.uiHidden);
  const mainPanelOpen = useUiStore((s) => s.mainPanelOpen);
  const chatAt = useUiStore((s) => s.chatAt);
  const chatFullScreen = useUiStore((s) => s.chatFullScreen);
  const setHistoryOpen = useUiStore((s) => s.setHistoryOpen);
  const moduleDialogOpen = useUiStore((s) => s.moduleDialog !== null);
  const semanticZoom = useUiStore((s) => s.experiments).includes("semantic.zoom");
  const moduleOverlaysVisible = modules().some((module) => module.overlays?.length);
  const groupDialogOpen = useUiStore((s) => s.groupDialog !== null);
  const uiTweaks = useUiTweaksSignal();
  const hasCanvasTweaks = useCanvasStore((s) => Boolean(s.record?.properties?.[UI_TWEAKS_PROP]));
  // The canvas's own title, for the tab. Subscribed separately from the
  // contents so a rename repaints the tab and an item move does not.
  const canvasTitle = useCanvasStore((s) => s.record?.title ?? null);
  /**
   * A canvas with a title is a canvas you were on: the switcher's "lately"
   * list is written here, once per arrival, with the title so the list can
   * paint before — or without — the daemon's answer. A rename while you stand
   * here rewrites the row, which is what keeps the offline list truthful.
   */
  useEffect(() => {
    if (canvasId && canvasTitle !== null) recordVisit({ id: canvasId, title: canvasTitle });
  }, [canvasId, canvasTitle]);
  /**
   * **And the durable half** (#147, #134): the seen-mark the home keeps, so
   * the list above is the same on your other machine and the inbox can say
   * what is new rather than listing everything.
   *
   * Once per arrival — the effect turns on `canvasId` and the person, not on
   * the canvas's contents — and at the head this tab actually had in front of
   * it. A write per op would be exactly the per-thread mistake the design
   * refused: a glance costs at most one write.
   */
  const narrow = usePhone();
  const phone = narrow && !itemId && !onDeck && !pageSegment;
  const phoneVisit = useRef<PhoneVisit>({ tab: "Chat", itemId: null, plan: false });
  const phoneVisitKey = useRef("");
  if (phoneVisitKey.current !== `${canvasId}:${actor.id}`) {
    phoneVisitKey.current = `${canvasId}:${actor.id}`;
    phoneVisit.current = { tab: wbItemId ? "Canvas" : "Chat", itemId: wbItemId ?? null, plan: false };
  }
  const [priorVisit, setPriorVisit] = useState<PriorVisit | null>(null);
  /* The goodnight note whose morning review this arrival owes, or null. A
     review is owed to an arrival, so it is decided once, as the prior visit
     lands, from the canvas and the clock of that moment (`reviewOwed`), and
     both faces take it from here. Decided later, the tab the goodnight was
     said in mounted the review mid-night and closed the note under the lead's
     feet: on desktop at a re-render (proactive-morning, 15 Oct 2026), on the
     phone at every switch back to Chat. Only a canvas where a note stands
     loads the chunk that decides. */
  const [morning, setMorning] = useState<string | null>(null);
  const arrived = canvasTitle !== null;
  const { search } = useLocation();
  const requestedThread = new URLSearchParams(search).get(THREAD_QUERY);
  useEffect(() => {
    if (canvasId && arrived && requestedThread && !phone) {
      void import("../lib/conversation.ts").then((m) => m.openConversation(canvasId, requestedThread));
    }
  }, [canvasId, arrived, requestedThread, phone]);
  useEffect(() => {
    if (!canvasId || !arrived) return;
    // One call: `noteVisit` reads before it writes, deliberately — see
    // `lib/seen.ts`, where the reason is a bug a browser found.
    let live = true;
    setPriorVisit(null);
    setMorning(null);
    void noteVisit(canvasId, useCanvasStore.getState().lastSeq, actor.id).then((prior) => {
      if (!live) return;
      setPriorVisit(prior);
      const { canvas, actorJoins } = useCanvasStore.getState();
      const at = Date.now();
      if (canvas && Object.values(canvas.items).some((i) => i.properties.handoff)) {
        void import("../components/VisitDigest.tsx").then((m) => { if (live) setMorning(m.reviewOwed(canvas, prior, at, actorJoins)); });
      }
    });
    // Pets follow (pets phase 2): the same once-per-arrival moment, lazily —
    // `lib/pets.ts`, reached through the join chunk, decides in core whether
    // anybody comes.
    void import("../lib/benchjoin.ts").then((m) => m.bringPets(canvasId, actor));
    // `arrived` rather than the title itself: the head is only worth
    // recording once the snapshot has landed, and a RENAME while you stand
    // here is not a second visit. And `actor.id` rather than `actor`: the pet
    // line names the person as they stand at arrival, and a renamed or
    // re-rendered actor object is not a second arrival either.
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasId, actor.id, arrived]);
  const switching = useUiStore((s) => s.switching);
  const connection = useCanvasStore((s) => s.connection);
  // The home's own sentence about a canvas it took down (operator phase 2).
  const takenDown = useCanvasStore((s) => s.takenDown);
  const ended = useCanvasStore((s) => s.ended);
  const refusedHere = useCanvasStore((s) => s.refusedHere);
  const capability = useCanvasStore((s) => s.capability);
  const canEdit = useCanEdit();
  const followSessionId = useUiStore((s) => s.followSessionId);
  const followedLabel = useCanvasStore((s) => {
    const session = s.sessions.find((x) => x.sessionId === followSessionId);
    return session ? session.label ?? session.actor.name : null;
  });
  const [outdated, setOutdated] = useState(false);
  const didFit = useRef(false);
  // A held arrow key is ONE gesture, not thirty: the replica moves on every
  // press so the item tracks the key, and the op that records it is written
  // once the nudging stops. One undo step, one line in the log.
  const nudgeTimer = useRef<number | null>(null);
  // Who to open a connection as, without making a rename reconnect.
  const actorRef = useRef(actor);
  actorRef.current = actor;

  useEffect(() => {
    if (!canvasId) return;
    didFit.current = false;
    useUiStore.getState().setActiveGroup(null);
    useUiStore.getState().setGroupDialog(null);
    restoreReactionBar(canvasId);
    connectToCanvas(canvasId, actorRef.current);
    // What this machine's disk says about the canvas's backed items. Asked
    // once, here, because nothing watches a filesystem — see `loadBacking`.
    void loadBacking(canvasId);
    return disconnect;
  }, [canvasId]);

  // Repair a remotely removed scope using its previously known ancestry.
  const scopeAncestry = useRef<string[]>([]);
  useEffect(() => useCanvasStore.subscribe((next, previous) => {
    const ui = useUiStore.getState();
    const active = ui.activeGroupId;
    if (!active || !next.canvas) return;
    if (next.canvas.items[active] && isGroupItem(next.canvas.items[active]!)) return;
    const old = previous.canvas;
    const parents = old?.items[active] ? groupAncestors(old, active).map((item) => item.id) : scopeAncestry.current;
    const parent = parents.find((id) => next.canvas?.items[id] && isGroupItem(next.canvas.items[id]!)) ?? null;
    useUiStore.setState({ activeGroupId: parent, selectedItemIds: ui.selectedItemIds.filter((id) => !!next.canvas?.items[id]), enteredItemId: null });
  }), []);
  useEffect(() => useUiStore.subscribe((ui, prev) => {
    const current = useCanvasStore.getState().canvas;
    if (ui.activeGroupId !== prev.activeGroupId && current && ui.activeGroupId) scopeAncestry.current = groupAncestors(current, ui.activeGroupId).map((item) => item.id);
  }), []);

  // Becoming someone else does NOT drop the socket. The tab keeps its session
  // and simply asserts the new actor on the next presence beat, which the
  // daemon adopts — reconnecting would race the old socket's teardown against
  // the new socket's session (same tab id) and could leave you off the roster.
  useEffect(() => {
    setPresenceActor(actor);
  }, [actor]);

  // Broadcast selection changes on the presence channel.
  useEffect(() => useUiStore.subscribe((s, prev) => {
    if (s.selectedItemIds !== prev.selectedItemIds) publishSelection();
  }), []);

  // A pane that framed this canvas (`?embed=1`) hears what is selected, and
  // may point at an item — `lib/hostbridge.ts` says who is told what.
  useEffect(() => {
    if (!canvasId || !embeddedNow() || window.parent === window) return;
    let teardown: (() => void) | undefined;
    let live = true;
    void import("../lib/hostbridge.ts").then((m) => {
      if (live) teardown = m.bridgeToHost(canvasId);
    });
    return () => {
      live = false;
      teardown?.();
    };
  }, [canvasId]);

  // Zoom-to-fit once, on the first snapshot. On arrival rather than on the
  // canvas: a subscription to the canvas re-rendered this page and all its
  // chrome on every op (cleanup RP-6, 27 Sep 2026). A record and its contents
  // land together, so a title is a canvas to fit.
  useEffect(() => {
    const { past, canvas: live } = useCanvasStore.getState();
    const canvas = past?.canvas ?? live;
    if (!canvas || didFit.current) return;
    didFit.current = true;
    const box = itemsBounds(canvas);
    if (box) {
      useUiStore
        .getState()
        .setViewport(fitInto(box, stageRect()));
    }
  }, [arrived]);

  /**
   * **The item on the stage is what you are pointing at.**
   *
   * The Chat's composer attaches the SELECTION as chips — "the chips ARE the
   * selection", so there is one answer to what a message is about rather than
   * two that can disagree. Staging an item did not select it, so whether the
   * thing you were looking at got attached depended on how you arrived:
   * clicking it on the canvas and pressing Enter attached it, opening it from
   * the files pane or with `isocan open --workbench` did not. Same screen,
   * two behaviours.
   *
   * Selecting it keeps the one answer and makes it the true one. Leaving a
   * cover does not deselect: the item you were just working on is a
   * reasonable thing to still have in hand back on the canvas, and it is what
   * clicking it would have left you with anyway.
   */
  const staged = itemId ?? wbItemId ?? null;
  useEffect(() => {
    if (staged) useUiStore.getState().select(staged);
  }, [staged]);

  // Watch mode (#39): the camera chases the followed session's locus so the
  // agent's work is always on screen. Rest-and-chase, not a hard tether:
  // hold still while they putter near center, glide after them once they
  // stray, settle again. Any manual pan/zoom/jump goes through setViewport,
  // which clears the follow — the user grabbing the wheel always wins.
  useEffect(() => {
    if (!followSessionId) return;
    let raf = 0;
    let chasing = true; // open with a catch-up glide to wherever they are
    const step = () => {
      const { sessions, canvas: current } = useCanvasStore.getState();
      const ui = useUiStore.getState();
      const session = sessions.find((s) => s.sessionId === followSessionId);
      const locus = session && current ? presentedLocus(session, current, currentPresentation()) : null;
      if (!locus) {
        ui.setFollow(null); // they left, or lost their place — nothing to watch
        return;
      }
      // Centre the locus in the STAGE, not the window. `centerOn` aims at
      // width/2, so handing it twice the stage's centre lands the point at
      // the centre of what is actually visible — the same arithmetic the old
      // `innerWidth + panelWidth` hack did for the left panel only, now from
      // the one derivation that also knows the docks and the rail gutter.
      const stage = stageRect();
      const target = centerOn(
        ui.viewport,
        locus.x,
        locus.y,
        stage.x * 2 + stage.width,
        stage.y * 2 + stage.height,
      );
      const dx = target.tx - ui.viewport.tx;
      const dy = target.ty - ui.viewport.ty;
      const dist = Math.hypot(dx, dy); // screen px — tx/ty live in screen space
      const wake = Math.min(stage.width, stage.height) * 0.22;
      if (!chasing && dist > wake) chasing = true;
      if (chasing) {
        if (dist < 1) chasing = false;
        else ui.followViewport({ ...ui.viewport, tx: ui.viewport.tx + dx * 0.12, ty: ui.viewport.ty + dy * 0.12 });
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [followSessionId]);

  // Ink is never quietly lost: leaving the canvas places whatever the Pen has
  // drawn but not yet settled, so the strokes become an item instead of
  // evaporating with the page's local state — on THIS canvas, and none of it
  // carried to the next (cleanup RH-2, `lib/sketch.ts`).
  useEffect(() => {
    if (!canvasId) return;
    arriveSketch(canvasId);
    return () => placeSketch(canvasId, actorRef.current, true);
  }, [canvasId]);

  // A daemon restart is where an upgrade becomes visible: the socket drops,
  // comes back, and the app this tab is running may no longer be the one being
  // served. Check on every reconnect (and once on arrival) rather than polling.
  useEffect(() => {
    if (connection !== "live") return;
    let cancelled = false;
    void checkForUpdate().then((yes) => {
      if (yes && !cancelled) setOutdated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [connection]);

  // An outdated tab in the background reloads itself instead of waiting to be
  // asked: the pill is for a tab somebody is looking at. Checked when the tab
  // is hidden and every few seconds while it stays hidden, so a write still in
  // flight at the moment of hiding only delays the reload.
  useEffect(() => {
    if (!outdated) return;
    const tryReload = () => {
      const ui = useUiStore.getState();
      const active = document.activeElement as HTMLElement | null;
      const typing = Boolean(active?.isContentEditable || active?.matches?.("input, textarea, select"));
      const unfinished = ui.sketch.length > 0 || ui.pendingText !== null || ui.pendingComment !== null || typing;
      if (mayReloadUnseen({ hidden: document.hidden, unsynced: unsynced(), unfinished })) location.reload();
    };
    tryReload();
    document.addEventListener("visibilitychange", tryReload);
    const timer = window.setInterval(tryReload, 10_000);
    return () => {
      document.removeEventListener("visibilitychange", tryReload);
      window.clearInterval(timer);
    };
  }, [outdated]);

  // Keyboard shortcuts — typical visual-editor ergonomics.
  useEffect(() => {
    if (!canvasId) return;

    const groupNudger = createGroupNudger(canvasId, actor, NUDGE_FLUSH_MS);
    /** Move the selection by whole world units: 1 per press, 10 with shift. */
    function nudge(dx: number, dy: number): void {
      const ids = useUiStore.getState().selectedItemIds;
      const canvas = useCanvasStore.getState().canvas;
      if (ids.length === 0 || !canvas) return;
      if (groupsEnabled()) {
        groupNudger.nudge(ids, dx, dy);
        return;
      }
      const moves = ids
        .map((id) => canvas.items[id])
        .filter((item) => item !== undefined)
        .map((item) => ({ itemId: item.id, x: item.x + dx, y: item.y + dy }));
      if (moves.length === 0) return;
      // Optimistic: the replica is what the screen draws, so the item moves
      // now and the daemon hears about it when the keys stop.
      applyLocalEcho(moveOp(moves), actor);
      if (nudgeTimer.current !== null) clearTimeout(nudgeTimer.current);
      nudgeTimer.current = window.setTimeout(() => {
        nudgeTimer.current = null;
        flushNudge();
      }, NUDGE_FLUSH_MS);
    }

    /**
     * Walk the selection one item in a direction. With nothing selected, the
     * walk starts at whatever is nearest the middle of the screen — the item
     * you are already looking at.
     */
    function jump(direction: Direction): void {
      const ui = useUiStore.getState();
      const canvas = useCanvasStore.getState().canvas;
      if (!canvas) return;
      const view = presentedCanvas(canvas, currentPresentation());
      const all = groupsEnabled() ? groupScopeRoots(view, ui.activeGroupId) : Object.values(view.items);
      if (all.length === 0) return;
      const selected = ui.selectedItemIds;

      if (selected.length === 0) {
        const stage = stageRect();
        const middle = screenToWorld(
          ui.viewport,
          stage.x + stage.width / 2,
          stage.y + stage.height / 2,
        );
        const start = nearestToPoint(all, middle.x, middle.y);
        if (start) {
          ui.select(start.id);
          revealItem(start.id);
        }
        return;
      }

      // A multi-item selection travels as its bounding box, and the items it
      // is standing on are not candidates — they are not "over there".
      const held = selected.map((id) => view.items[id]).filter((item) => item !== undefined);
      if (held.length === 0) return;
      const box = held.length === 1
        ? held[0]!
        : {
            id: "",
            x: Math.min(...held.map((i) => i.x)),
            y: Math.min(...held.map((i) => i.y)),
            width: Math.max(...held.map((i) => i.x + i.width)) - Math.min(...held.map((i) => i.x)),
            height: Math.max(...held.map((i) => i.y + i.height)) - Math.min(...held.map((i) => i.y)),
          };
      const candidates = all.filter((item) => !selected.includes(item.id));
      const next = findNextItem(box, candidates, direction);
      if (!next) return; // the edge of the canvas: stay put rather than wrap
      ui.select(next.id);
      revealItem(next.id);
    }

    /** Write where the nudged items actually ended up. Items deleted mid-nudge
     * are gone from the replica, so they simply drop out of the op. */
    function flushNudge(): void {
      if (groupsEnabled()) { void groupNudger.flush(); return; }
      const ids = useUiStore.getState().selectedItemIds;
      const canvas = useCanvasStore.getState().canvas;
      if (ids.length === 0 || !canvas) return;
      const moves = ids
        .map((id) => canvas.items[id])
        .filter((item) => item !== undefined)
        .map((item) => ({ itemId: item.id, x: Math.round(item.x), y: Math.round(item.y) }));
      if (moves.length > 0) void sendEchoed(canvasId!, actor, moveOp(moves));
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      if (phone) return; // the visible phone face owns navigation; no hidden canvas writes
      // A cover route hides the canvas but keeps its selection — Enter
      // arrives full screen with the viewed item still selected, so any
      // shortcut that fired under here would act on the exact thing being
      // looked at (Delete deleted it). Only what crossesCover says may pass;
      // Esc is the cover's own, bound in capture phase.
      if ((itemId || onWorkbench || (pageSegment && (!workspace || !document.querySelector("[data-module-stage]")))) && !crossesCover(e)) return;
      if (useUiStore.getState().contextMenu || useUiStore.getState().groupDialog) return;
      /**
       * ⌘C / ⌘V — and the paste works on a DIFFERENT canvas, which is the
       * point. The clipboard is the app's own (`lib/clipboard.ts`), so it
       * survives navigating from one canvas to another in this tab.
       *
       * Only when nothing is being typed into, AND nothing is selected as
       * text: a ⌘C in the Chat composer is the browser's, copying the words
       * somebody selected, and stealing it would be the app breaking the one
       * shortcut everybody knows.
       *
       * `isTyping` alone was not enough, and the gap was reported: selecting
       * the words of a COMMENT and pressing ⌘C copied the selected item. A
       * rendered comment is a `<p>`, so nothing was being typed into — the
       * caret was nowhere. What matters is whether the browser already has
       * something to copy, which is `hasTextSelection`.
       */
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "c" &&
        !isTyping(e.target) &&
        !hasTextSelection()
      ) {
        const ui = useUiStore.getState();
        // From the STORE, not the closure. This effect's deps are
        // `[canvasId, actor, itemId, onWorkbench]`, so a `canvas` captured
        // here is the value from before the canvas loaded — null — and every
        // lookup silently misses. ⌘C then did nothing at all, which is how
        // it was reported. Every other handler in this file already reads
        // `getState()` for exactly this reason.
        const live = useCanvasStore.getState().canvas;
        const picked = ui.selectedItemIds
          .map((id) => live?.items[id])
          .filter((item): item is NonNullable<typeof item> => Boolean(item));
        if (picked.length === 0) return; // nothing selected: leave ⌘C alone
        e.preventDefault();
        const copied = captureClipboard(canvasId!, picked.map((item) => item.id));
        ui.setClipboard(copied);
        flashNotice(`Copied ${copied.items.length} item${copied.items.length === 1 ? "" : "s"}`);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v" && !isTyping(e.target)) {
        if (!canEditNow()) return; // a reader has nowhere to paste
        const held = useUiStore.getState().clipboard;
        if (!held || held.items.length === 0) return;
        e.preventDefault();
        void pasteInto(held, canvasId!, actor).then((made) => {
          // Select what just arrived: a paste you cannot see the result of is
          // a paste you have to go looking for.
          if (made.length > 0) selectCreatedItems(canvasId!, made);
        });
        return;
      }
      /**
       * ⌘J toggles the rail — and the click on the strip is the primary way,
       * not the fallback.
       *
       * Whether a browser hands this combination to a page could NOT be
       * verified where this was built: the harness delivers no key events to
       * the page at all, so a plain `j` never arrived either and the test was
       * inconclusive rather than negative. That is recorded in the phases doc
       * as an open item.
       *
       * The design does not rest on the answer. Every browser that keeps ⌘J
       * for its own downloads panel costs a keyboard convenience and nothing
       * else, because the strip is a button and clicking it does the same job.
       * A shortcut is allowed to be unavailable; a feature reachable ONLY by
       * a shortcut a browser might eat is not.
       */
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j" && canvasId) {
        e.preventDefault();
        // Inside a pane that hides the Chat (`?embed=1`) the key has no
        // target, and must not close whatever else is open on its way there.
        if (chatHiddenNow()) return;
        const ui = useUiStore.getState();
        // The CHAT, not "whatever is open". From Files it used to close the
        // rail, so the key named for the Chat was the one way you could not
        // reach it.
        openPanel(canvasId, ui.mainPanelOpen ? null : "main");
        return;
      }
      // ⌘+/⌘− zoom the canvas, not the browser viewport. ⌘0 → zoom-to-fit.
      // Placed before the input-field guard so they fire globally (like ⌘K).
      if ((e.metaKey || e.ctrlKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        zoomBy(1.25);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "-") {
        e.preventDefault();
        zoomBy(1 / 1.25);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "0") {
        e.preventDefault();
        zoomToFit();
        return;
      }
      /**
       * The EVENT's target and the FOCUSED element, because they are not
       * always the same one. A field that re-renders under your hands — the
       * mention menu completing a name, a composer clearing after a send —
       * can hand the keystroke to an ancestor while the caret is still in a
       * panel, and then a single letter meant for a comment reaches the
       * canvas. Asking both is cheap; a shortcut firing over somebody's
       * typing is not.
       */
      if (isTyping(e.target) || isTyping(document.activeElement)) return;
      // The read-only canvas: the keys that write are not offered (see
      // `HIDDEN_WRITES`). Courtesy, not enforcement — the daemon refuses
      // whatever a missed key reaches.
      if (!canEditNow() && writesByKey(e)) return;
      const ui = useUiStore.getState();
      if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
        e.preventDefault();
        const canvas = useCanvasStore.getState().canvas;
        if (!canvas) return;
        const items = ui.selectedItemIds.map((id) => canvas.items[id]).filter((item) => !!item);
        const at = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        const world = screenToWorld(ui.viewport, at.x, at.y);
        void import("../lib/menuentries.tsx").then(({ itemMenu, canvasMenu }) => ui.setContextMenu({ at, entries: items.length ? itemMenu(items, { canvasId: canvasId!, actor, world, navigate }) : canvasMenu({ canvasId: canvasId!, actor, world, navigate }) }));
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) {
          const items = useCanvasStore.getState().canvas?.items ?? {};
          const groups = ui.selectedItemIds.filter((id) => { const item = items[id]; return item && isGroupItem(item); });
          // On a member rather than a group, the same intent one level down:
          // take it out, to its group's parent (groups-by-hand phase 2).
          const members = ui.selectedItemIds.filter((id) => items[id]?.containerId);
          if (groups.length) groupTask(() => changeCanvasGroup(canvasId!, actor, { kind: "ungroup", itemIds: groups }));
          else if (members.length) groupTask(() => removeFromCanvasGroup(canvasId!, actor, members));
          else setNotice("Select a group to ungroup, or a member to take out.");
        } else if (ui.selectedItemIds.length) openGroupCreation(ui.selectedItemIds);
        else setNotice("Select items to group first.");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        // Ink that has not settled yet undoes locally, one stroke at a time:
        // it is not in the oplog, so the daemon has nothing to reverse. A
        // moment later the drawing IS an item and ⌘Z removes the whole thing,
        // like it removes anything else.
        if (!e.shiftKey && ui.sketch.length > 0) {
          ui.undoStroke();
          return;
        }
        const action = e.shiftKey ? redo : undo;
        void action(canvasId!, actor).catch(() => {}); // 409 = nothing to undo
      } else if (e.key === "Enter" && ui.sketch.length > 0) {
        // ⏎ places the drawing now instead of waiting out the settle.
        e.preventDefault();
        placeSketch(canvasId!, actor);
      } else if ((e.metaKey || e.ctrlKey) && NUDGES[e.key]) {
        // ⌘/Ctrl + arrow walks the selection to the next item that way.
        e.preventDefault();
        jump(e.key as Direction);
      } else if (
        (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "[" || e.key === "]") &&
        !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey &&
        ui.selectedItemIds.length === 1 &&
        useCanvasStore.getState().canvas?.items[ui.selectedItemIds[0]!]?.groupLayout?.display === "stack"
      ) {
        // ← → and [ ] on a selected stack flip which card is in front (this viewer's
        // view, never stored); ↑ ↓ and ⇧-arrows still move it.
        e.preventDefault();
        const step = e.key === "ArrowRight" || e.key === "]" ? 1 : -1;
        window.dispatchEvent(new CustomEvent("isocan:stack-flip", { detail: { groupId: ui.selectedItemIds[0], step } }));
      } else if (
        (e.key === "[" || e.key === "]") &&
        !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey &&
        ui.selectedItemIds.length === 1 &&
        canEditNow()
      ) {
        // [ / ] on a selected multi-version item cycles its active version in place.
        const chosen = useCanvasStore.getState().canvas?.items[ui.selectedItemIds[0]!];
        if (chosen && chosen.versions.length > 1) {
          e.preventDefault();
          const idx = chosen.versions.findIndex((v) => v.id === chosen.currentVersionId);
          const step = e.key === "]" ? 1 : -1;
          const next = chosen.versions[((idx < 0 ? 0 : idx) + step + chosen.versions.length) % chosen.versions.length]!;
          void sendEchoed(canvasId!, actor, { type: "item.setCurrentVersion", itemId: chosen.id, versionId: next.id });
        }
      } else if (NUDGES[e.key]) {
        // Arrows nudge the selection; with nothing selected they are the
        // browser's again (and scrolling a canvas page does nothing anyway).
        if (ui.selectedItemIds.length === 0) return;
        e.preventDefault();
        const [dx, dy] = NUDGES[e.key]!;
        const step = e.shiftKey ? NUDGE_BIG : 1;
        nudge(dx * step, dy * step);
      } else if ((e.key === "Delete" || e.key === "Backspace") && !e.repeat) {
        const ids = ui.selectedItemIds;
        if (ids.length > 0) {
          e.preventDefault();
          /**
           * **Through `deleteItems`, not a second copy of it.**
           *
           * This built the same op inline and posted it with `sendOp` — so the
           * KEY had no local echo while the context menu did, and the item sat
           * on screen until the home's broadcast arrived. Reported as "I
           * selected a screen, hit delete, nothing happened, I did it again,
           * then I reloaded and it was gone", which is exactly what that
           * looks like on a slow post.
           *
           * Fixing `deleteItems` alone did not fix the key, because the key
           * was never calling it — two doors onto one act, with two
           * implementations behind them, and only one of them repaired. It is
           * one door now: the batching (one undo for a whole selection) and
           * the deselect live in `deleteItems` where the menu already found
           * them.
           */
          void deleteItems(canvasId!, actor, ids);
        }
      } else if (e.key === "F2") {
        // Rename the selection, the way a file manager would.
        const ids = ui.selectedItemIds;
        if (ids.length === 1) {
          e.preventDefault();
          ui.setRenaming(ids[0]!);
        }
      } else if (e.key === "Enter" && ui.selectedItemIds.length === 1) {
        // Enter opens the selection full screen (View Focus). It is a
        // NAVIGATION, not a mode flag: the address bar ends up holding the
        // screen you are looking at, so Back leaves it and the link is sendable.
        const chosen = useCanvasStore.getState().canvas?.items[ui.selectedItemIds[0]!];
        if (chosen && isGroupItem(chosen)) {
          e.preventDefault();
          enterCanvasGroup(chosen.id);
        } else if (chosen && nodeCapabilitiesFor(chosen).view) {
          e.preventDefault();
          navigate(itemPath(canvasId!, chosen.id));
        }
      } else if (e.key.toLowerCase() === "e" && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        // E opens the selection in Edit Focus (/w/:itemId) when its capabilities
        // and the viewer's permissions allow editing.
        const one = ui.selectedItemIds.length === 1 ? ui.selectedItemIds[0]! : null;
        const chosen = one ? useCanvasStore.getState().canvas?.items[one] : undefined;
        if (chosen && canEditNow() && nodeCapabilitiesFor(chosen).edit) {
          e.preventDefault();
          navigate(workbenchItemPath(canvasId!, chosen.id));
        }
      } else if (e.key.toLowerCase() === "w" && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        // W flips to the workbench — the agent room. A navigation for Enter's
        // reason, and it carries a single selection along as the stage's
        // focus, the one thing the flip transfers (design doc: one-way, at
        // the boundary only).
        e.preventDefault();
        const one = ui.selectedItemIds.length === 1 ? ui.selectedItemIds[0]! : null;
        navigate(one ? workbenchItemPath(canvasId!, one) : workbenchPath(canvasId!));
      } else if (e.key === "Escape") {
        // Watching is the outermost mode: Esc hands the camera back first.
        // A mark being placed is the innermost: it is the thing under the
        // pointer right now.
        if (ui.chatFullScreen) ui.setChatFullScreen(false);
        else if (ui.cursorSignalEditing || ui.cursorSignal) { clearCursorSignal(); }
        else if (ui.drag || ui.resize || ui.groupPreview) { ui.setDrag(null); ui.setResize(null); ui.setGroupPreview(null); ui.setGroupDropTarget(null); ui.setGuides([]); }
        else if (ui.stamp) ui.setStamp(null);
        else if (ui.renamingItemId) ui.setRenaming(null);
        else if (ui.followSessionId) ui.setFollow(null);
        else if (ui.pendingText) ui.setPendingText(null);
        else if (ui.pendingComment) ui.setPendingComment(null);
        else if (ui.openThreadId) ui.setOpenThread(null);
        else if (ui.commentMode) ui.setCommentMode(false);
        else if (ui.activeTool !== "select") ui.setActiveTool("select");
        else if (ui.fannedItemId) ui.setFanned(null);
        else if (ui.enteredItemId) ui.setEntered(null);
        else if (ui.activeGroupId) leaveCanvasGroup();
        else ui.select(null);
      } else if (e.shiftKey && e.code === "Digit0") {
        e.preventDefault();
        zoomTo100();
      } else if (e.shiftKey && e.code === "Digit1") {
        e.preventDefault();
        zoomToFit();
      } else if (e.shiftKey && e.code === "Digit2") {
        e.preventDefault();
        zoomToSelection();
      } else if (e.shiftKey && e.code === "KeyF" && ui.selectedItemIds.length > 0) {
        // F fits the VIEW to the item; ⇧F fits the ITEM to its content. Not in
        // the ⇧0/⇧1/⇧2 family despite ⇧3 being free there: those move the
        // camera and undo nothing, and this writes ops.
        e.preventDefault();
        void import("../lib/fititem.ts").then(({ fitToContent }) => fitToContent(canvasId!, actor, ui.selectedItemIds)).catch((error: Error) => setNotice(error.message));
      } else if (e.shiftKey && canEditNow() && moduleMarks().some((m) => "Key" + m.key == e.code)) {
        // ⇧ and a module mark's letter (the wireframe's ⇧K keep): the menu entry's act, fetched with it.
        void import("../lib/menuentries.tsx").then((m) => m.markByKey(e.code, ui.selectedItemIds, canvasId!, actor));
      } else if (e.key === "0") {
        zoomToFit();
      } else if (e.code === "KeyV" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        ui.setActiveTool("select"); // V is Select, the way every canvas has it
      /* H and T used to toggle here, with no `e.repeat` guard — so holding
         either one flipped between it and Select for as long as you held it.
         They are hold-to-borrow tools now, beside Space, P and Z in
         `CanvasViewport`, which is where every tool key belongs: two files
         handling tool keys with two different shapes is exactly why P was
         right and H was wrong. */
      } else if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey) {
        // Focus: fill the screen with what you are looking at. With nothing
        // selected there is only one honest reading of "focus" — everything.
        e.preventDefault();
        if (ui.selectedItemIds.length > 0) zoomToSelection();
        else zoomToFit();
      } else if (e.shiftKey && e.code === "KeyS" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        // ⇧S stacks a spread group and spreads a stacked one (the selected
        // groups, a member's group, or the group you are in). Loaded on the
        // press, never in the first paint.
        if (!canEditNow()) return;
        e.preventDefault();
        void import("../lib/groupstack.ts").then(({ toggleStack }) => toggleStack(canvasId!, actor));
      } else if (e.key.toLowerCase() === "s" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        // S fans out the version Stack — which is what the badge and the UI
        // have always called it. V went back to Select, where every canvas
        // tool puts it; a single letter beats a modified one for something
        // you press while looking straight at the item.
        const ids = ui.selectedItemIds;
        const canvas = useCanvasStore.getState().canvas;
        if (ids.length === 1 && canvas && (canvas.items[ids[0]!]?.versions.length ?? 0) > 1) {
          e.preventDefault();
          ui.setFanned(ui.fannedItemId === ids[0] ? null : ids[0]!);
        }
      } else if (e.shiftKey && e.key.toLowerCase() === "d" && !e.metaKey && !e.ctrlKey) {
        /**
         * ⇧D downloads the selected item's current version.
         *
         * Shifted rather than bare `D`, because the unshifted letters are the
         * tools and a canvas where `d` saves a file is a canvas where a
         * mistyped tool writes to your disk. It calls the same
         * `downloadItem` the context menu does — the menu and the key are two
         * doors onto one act, never two implementations of it.
         *
         * One item only. "Download" of a multi-selection is a different
         * feature (a zip, a naming scheme, a progress bar), and silently
         * downloading the first of six would be the worst answer available.
         */
        const ids = ui.selectedItemIds;
        const canvas = useCanvasStore.getState().canvas;
        const item = ids.length === 1 ? canvas?.items[ids[0]!] : undefined;
        const version = item?.versions.find((v) => v.id === item.currentVersionId);
        if (item && version) {
          e.preventDefault();
          void downloadItem(canvasId!, version.blobHash, version.filename).catch((err: Error) =>
            setNotice(err.message),
          );
        }
      } else if (e.shiftKey && e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        // ⇧C comments on WHAT IS SELECTED, rather than on wherever you next
        // manage to click. The anchored thread already existed — comment mode
        // makes one when you click an item, and `isocan comment add --item`
        // has always made one from a terminal — but reaching it meant picking
        // up a tool and then aiming at a thing you had already pointed at.
        //
        // Anchoring matters beyond convenience: an anchored thread RIDES its
        // item, so the conversation stays on the screen it is about when
        // somebody moves it. A pin dropped nearby does not.
        const ids = ui.selectedItemIds;
        if (ids.length === 1) {
          e.preventDefault();
          const canvas = useCanvasStore.getState().canvas;
          const item = canvas?.items[ids[0]!];
          if (canvas && item) {
            /**
             * **One item, one conversation.** ⇧C on an item that already has
             * a thread OPENS it rather than starting a second one — press it
             * twice and you are adding to what is there, which is what the
             * second press meant. It used to mint a new thread at the
             * identical corner every time, stacking pins exactly on top of
             * each other until the older ones were unreachable.
             *
             * The place is core's `anchorOffset`, which the CLI's
             * `comment add --item` calls too. This line used to CLAIM that
             * agreement while spelling a different offset than the CLI did.
             */
            const existing = itemThread(canvas, ids[0]!);
            if (existing) ui.setOpenThread(existing.id);
            else ui.setPendingComment({ ...anchorOffset(item), anchorItemId: ids[0]! });
          }
        }
      } else if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey && !e.repeat) {
        /* `!e.repeat` for the reason H and T moved out of this handler: keydown
           repeats while a key is held, so a toggle without it flips many times
           a second. Comment mode stays a toggle rather than becoming a
           hold-to-borrow tool — it is a MODE you work in, not a tool you
           borrow for one gesture, and holding C to place one comment would
           fight the click that places it. */
        ui.setCommentMode(!ui.commentMode);
      } else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        startCursorSignal();
      } else if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === "KeyD" && !e.repeat) {
        e.preventDefault();
        toggleUiDevtools();
      } else if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.repeat) {
        // The key every app with shortcuts has trained people to try.
        e.preventDefault();
        ui.setHelpOpen(!ui.helpOpen);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      void groupNudger.flush();
      if (nudgeTimer.current !== null) {
        clearTimeout(nudgeTimer.current);
        nudgeTimer.current = null;
        flushNudge(); // leaving mid-nudge still records where things landed
      }
    };
    // itemId is a dependency because the handler closes over it: without it,
    // the listener registered on the canvas route keeps a stale undefined
    // forever and the cover gate never turns on.
    //
    // `navigate` is deliberately NOT one. Its identity changes as the router's
    // location does, and this effect's cleanup flushes a pending nudge — so
    // depending on it would flush mid-gesture every time the URL moved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasId, actor, itemId, phone, onWorkbench, pageSegment, workspace]);

  if (!canvasId) return null;

  // The three ends of a connection that will not come back, each said in its
  // own words. `refused` is phase 7's: the door works now, so "this canvas
  // will not have you" is a thing a person can actually be told — and the one
  // recovery is a social one, which is why the note says who to ask instead of
  // offering a retry that would be refused identically.
  const dead: Record<string, { note: string; hint?: string }> = {
    "upgrade-required": { note: "This canvas needs an updated isocan app.", hint: "Reload to get the current app. Any queued changes remain saved in this browser for review." },
    gone: { note: "This canvas was deleted." },
    refused: {
      note: "This canvas will not have you.",
      hint: "Its link has been switched off. Ask whoever shared it to turn it back on, or to let you in.",
    },
    // Roles journey 3 step 2: the person was inside, and a sweep put them
    // out. Nothing they did is undone; their name stays on what they made.
    withdrawn: {
      note: "Your access to this canvas was withdrawn.",
      hint: "An owner removed you. Nothing you made is undone. Ask them if that was a mistake.",
    },
    absent: {
      note: "There is no canvas at this address.",
      hint: "Check the link you were sent — the Share dialog's copy button always produces a working one.",
    },
    /**
     * **The operator of this home took it down** (operator phase 2; journey 4
     * step 1, which is this sentence's specification).
     *
     * The note is the HOME's, verbatim, carrying the date, the reason category
     * and the address to write to. Rendered here and nowhere composed: the
     * three sentences above are about things this app can see, and this one is
     * about an act performed by a person at a desk, whose account of it is the
     * only true one.
     *
     * The fallback matters more than it looks. If the home cannot be reached
     * for the sentence, this still must not say *not found* and must not say
     * *your access was withdrawn* — so the short version says the one thing
     * that is certainly true, and the hint says the other: nothing was erased.
     */
    "taken-down": {
      note: takenDown?.sentence ?? "This canvas was taken down by the operator of this home.",
      hint:
        "Nothing has been erased. If you run a daemon that replicates it, your copy is still " +
        "on your machine, and it can be brought back.",
    },
    /**
     * **This badge was ended** (operator phase 4; journey 7 step 3). The note
     * is the HOME's tombstone sentence, read off the 401 — the date, and for
     * an end by the operator the reason category and the address to write
     * to. It is not `withdrawn`: nobody removed this person from this canvas,
     * the surface itself was ended, everywhere at once. The hint says the one
     * thing that is true of both kinds of end: ending is not refusing.
     */
    ended: {
      note: ended?.sentence ?? "This surface was ended.",
      hint:
        ended?.by === "operator"
          ? "This browser's badge is no longer recognised here. Nothing you made is undone. " +
            "You can still open this home as a stranger; write to the address above about the rest."
          : "This browser's badge was ended from another of your surfaces — a sign-out, or a " +
            "lost machine. Nothing you made is undone; reload to start again.",
    },
    /**
     * **The operator refuses the address this badge proved** (operator phase
     * 6; journey 9 step 2). The note is the HOME's sentence, off the 403 — the
     * address, the date, the category and who to write to. Not `refused` (a
     * link that is off): this badge is fine and was never inside, and the home
     * will not admit the address it proved, which the sentence names.
     */
    "refused-here": {
      note: refusedHere?.sentence ?? "This home will not admit the address this browser proved.",
      hint: "Nothing you made is undone. Write to the address above; this home's operator decided it.",
    },
  };
  const end = dead[connection];
  if (end) {
    return (
      <div className="canvas-page">
        <div className="page-note page-note-stack">
          <div>{end.note}</div>
          {end.hint && <div className="page-note-hint">{end.hint}</div>}
          {connection === "upgrade-required" && <button className="btn" onClick={() => window.location.reload()}>Reload app</button>}
          <Link to="/">All canvases</Link>
        </div>
      </div>
    );
  }

  /**
   * **Three surfaces, one rung** (roles design, "The read-only canvas").
   *
   * A `view` admission gets the deck, whoever is holding it (#88). This
   * branch is what a NAMED person meets when they follow a view link — the
   * stranger's path never reaches this page (`Doorway` hands them to the
   * viewer before identity is asked). After the hooks, deliberately: the
   * socket above is the very connection whose hello said "view".
   *
   * A `read` admission gets the editor below with its writes hidden — the
   * `read-only` class, `canEdit` on the surfaces that create, and the list
   * in `lib/capability.ts` that a test walks. Everything at `edit` or above
   * gets the editor.
   */
  if (capability === "view") {
    return <Viewer canvasId={canvasId} itemId={itemId ?? null} />;
  }

  return (
    // `resizing-panel` while the panel's edge is being dragged: chrome that
    // steps aside for the panel eases to its new place, which is right for the
    // one step of opening and wrong for a width changing every frame.
    <div
      className={`canvas-page${phone ? " phone-layout" : ""}${panelResizing ? " resizing-panel" : ""}${canEdit ? "" : " read-only"}${uiHidden ? " ui-hidden" : ""}`}
      data-ground-tone={groundTone}
      data-ground-sample={groundSample}
      style={groundMid as CSSProperties | undefined}
      onContextMenu={chromeTweakMenu}
    >
      {/* Covered, the canvas keeps its state and stops its paint:
          `visibility` preserves layout and the stores keep replaying, so Esc
          lands at the zoom you left without the covered surface spending
          frames nobody can see. */}
      {/* `switching-out` / `switching-in` while a switch is under way — the
          surface recedes and the next canvas arrives in its place, and the
          chrome around it stays put because it is the same chrome
          (`lib/canvasswitch.ts`). */}
      {workspace && pageSegment ? <Suspense fallback={null}><ModuleWorkspaceView canvasId={canvasId} segment={pageSegment} actor={actor} canvasView={<CanvasViewport canvasId={canvasId} actor={actor} />} /></Suspense> : <div
        className={`canvas-surface${switching ? ` switching-${switching}` : ""}`}
        style={{ visibility: itemId || onWorkbench || pageSegment ? "hidden" : "visible" }}
      >
        {!phone && <CanvasViewport canvasId={canvasId} actor={actor} />}
      </div>}
      {/* A wash of the ground under the top controls, so they read over a
          busy canvas (lib/hideable.ts, "canvas.topfade"). Over the items,
          under every piece of chrome, and no pointer target at all.

          The colour is the canvas's own ground where it has one, not the
          app's page ground: a starfield is dark in either app theme, and the
          fade was washing it white from the top edge. `groundToken` names the
          same token the ground itself paints with, so the two cannot drift. */}
      {!workspace && <>
      {!topFadeHidden && (
        <div
          className="top-fade"
          aria-hidden
          style={fadeTone === null ? undefined : ({ "--canvas-ground": `var(${fadeTone})` } as CSSProperties)}
        />
      )}
      {/* Module overlays: screen-space trays against an edge (#156). Above the
          canvas and below the app's own chrome, so a module can add to the
          screen without covering the controls the app promises. */}
      {moduleOverlaysVisible && <Suspense fallback={null}><ModuleOverlays canvasId={canvasId!} actor={actor} /></Suspense>}
      {semanticZoom && <Suspense fallback={null}><SemanticZoom canvasId={canvasId!} /></Suspense>}
      {/* A module's popup, opened by a command or a palette entry and
          never by itself (proposed: `dialogs`). */}
      {moduleDialogOpen && <Suspense fallback={null}><ModuleDialogs canvasId={canvasId!} actor={actor} /></Suspense>}
      <Toolbar actor={actor} onIdentity={onIdentity} />
      <CanvasGroupScope />
      {groupDialogOpen && <Suspense fallback={null}><CanvasGroupPanel canvasId={canvasId} actor={actor} /></Suspense>}
      {/* The sprint's clock, when the Chat says one is running — derived,
          like `isocan sprint`; sits under the banners when one is up. */}
      <SprintChip lowered={Boolean(outdated) || Boolean(followedLabel)} canvasId={canvasId!} actor={actor} />
      {!phone && recentlyAsked && <Suspense fallback={null}><StuckCard canvasId={canvasId!} actor={actor} /></Suspense>}
      {outdated && (
        <button className="follow-banner update-banner" onClick={() => location.reload()}>
          isocan updated — reload to catch up
        </button>
      )}
      {followedLabel && (
        <button className="follow-banner" onClick={() => useUiStore.getState().setFollow(null)}>
          Watching {followedLabel} — Esc to stop
        </button>
      )}
      <Suspense>{canEdit && <CanvasTools canvasId={canvasId} actor={actor} />}</Suspense>
      <ZoomControls canvasId={canvasId} actor={actor} />
      <Minimap />
      {canEdit && <TrashPanel key={canvasId} canvasId={canvasId} actor={actor} />}
      <RailStrip canvasId={canvasId} actor={actor} />
      <ReactionBar canvasId={canvasId} />
      {!phone && canEdit && !mainPanelOpen && chatAt !== "bottom" && !chatFullScreen && (
        <Suspense fallback={null}>
          <PromptPill canvasId={canvasId!} actor={actor} initialFolded />
        </Suspense>
      )}
      {!phone && (
        <Suspense fallback={null}>
          <AgentDock canvasId={canvasId!} actor={actor} />
        </Suspense>
      )}
      </>}
      {!phone && chatFullScreen && (
        <Suspense fallback={null}>
          <FullScreenChat canvasId={canvasId!} actor={actor} />
        </Suspense>
      )}
      {/* Native collaboration and files remain reachable from the launcher
          while a module owns the canvas chrome. */}
      <DesignComparisonHost canvasId={canvasId} actor={actor} />
      {!phone && <MainThreadPanel canvasId={canvasId} actor={actor} />}
      {!phone && <Suspense fallback={null}><ChatPlace canvasId={canvasId} actor={actor} /></Suspense>}
      <FilesPanel canvasId={canvasId} actor={actor} />
      <AgentTray canvasId={canvasId} actor={actor} />
      <ContextPanel canvasId={canvasId} actor={actor} />
      <PersonasPanel canvasId={canvasId} actor={actor} />
      <ExtensionPanel canvasId={canvasId} />
      <CommentToasts />
      {/* Offline, refusals, and anything that could not be done at all
          (phase 10). Above the panels for the reason `ArrivalNotice` is:
          it is about the connection, not about what is on the canvas. */}
      <OfflineBar />
      {/* The history, when somebody asked for it. Mounted here rather than
          inside the viewport because it is chrome ABOUT the canvas, and
          unmounted entirely when closed — `Scrubber`'s teardown returns the
          canvas to now, so there is no way to leave a tab stranded in a past
          with nothing on screen explaining why it will not take a change. */}
      {historyOpen && (
        <Suspense fallback={null}>
          <Scrubber canvasId={canvasId} onClose={() => setHistoryOpen(false)} />
        </Suspense>
      )}
      {/* Release notes. Floats over the canvas like the other panels rather
          than living inside one, and decides its own visibility from the
          store — there is no per-canvas state to hand it. */}
      <WhatsNew />
      {helpOpen && (
        <Suspense fallback={null}>
          <HelpPanel />
        </Suspense>
      )}
      {(uiTweaks.open || uiTweaks.hasLocal || hasCanvasTweaks) && (
        <Suspense fallback={null}>
          <UiDevtools canvasId={canvasId} actor={actor} />
        </Suspense>
      )}
      <OwnCursor actor={actor} />
      {/* The morning review on desktop: only where this arrival owes one. */}
      {!phone && priorVisit?.canvasId === canvasId && morning && <Suspense><AwayPanel key={canvasId} prior={priorVisit} actor={actor} morning={morning} /></Suspense>}
      {phone && <Suspense><PhoneFace key={`${canvasId}:${actor.id}`} canvasId={canvasId} actor={actor} visit={phoneVisit} prior={priorVisit?.canvasId === canvasId && priorVisit.actorId === actor.id ? priorVisit : null} morning={priorVisit?.canvasId === canvasId && priorVisit.actorId === actor.id ? morning : null} /></Suspense>}
      {/* Last, so it covers the panels and the toolbar: full screen means the
          screen. Driven by the route rather than by state — see
          FullScreen.tsx for why that distinction is the whole design. */}
      {itemId && (
        <Suspense fallback={null}>
          <FullScreen canvasId={canvasId} itemId={itemId} actor={actor} onIdentity={onIdentity} />
        </Suspense>
      )}
      {/* The deck on paper: every slide stacked, printed one to a sheet. A
          route like full screen, mounted here so it reads the open replica. */}
      {onDeck && <Suspense fallback={null}><DeckPrint canvasId={canvasId} /></Suspense>}
      {pageSegment && !workspace && (
        <Suspense fallback={null}><ModulePage canvasId={canvasId} segment={pageSegment} actor={actor} /></Suspense>
      )}
      {/* The other cover: same architecture, different room. Lazy, so the
          canvas path never pays for it; Suspense falls back to nothing for
          the frame the chunk takes. */}
      {onWorkbench && !phone && (
        <Suspense fallback={null}>
          <Workbench
            canvasId={canvasId}
            itemId={wbItemId ?? null}
            actor={actor}
            onIdentity={onIdentity}
          />
        </Suspense>
      )}
    </div>
  );
}
