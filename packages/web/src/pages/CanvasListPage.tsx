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

import "../components/canvas-list.css";
import { Inbox } from "../components/Inbox.tsx";
import { useUiStore } from "../stores/uiStore.ts";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Actor, MetaPatch, Canvas, Space } from "@isocan/core";
import {
  ago,
  CANVAS_SORTS,
  CANVAS_SORT_LABEL,
  canvasPath,
  filterCanvases,
  inScope,
  isShelved,
  shelvePatch,
  unshelvePatch,
  isCanvasSort,
  newCanvasId,
  opWords,
  ownsCanvas,
  ownsSpace,
  sortCanvases,
  type CanvasSort,
  type TakedownNotice,
  faceMark,
} from "@isocan/core";
import {
  HOME_FILTERS,
  HOME_FILTER_LABEL,
  HOME_SPACE_GRID_CAP,
  buildRecentCanvases,
  countHomeFilterMatches,
  filterCanvasesByChip,
  homeFilterQueryParam,
  parseCollapsedIds,
  parseHomeFilter,
  rankSpacesByActivity,
  serializeCollapsedIds,
  slicePreviewGroup,
  toggleCollapsedId,
  type CanvasActivityMap,
  type HomeFilter,
} from "@isocan/core/home-activity";
import { newSince } from "@isocan/core";
import { useInboxStore } from "../stores/inboxStore.ts";
import { recentCanvases } from "../lib/recents.ts";
import {
  ApiError,
  fetchHomes,
  fetchTakedowns,
  listCanvases,
  sendOp,
} from "../lib/api.ts";
import { withDeadline } from "../lib/deadline.ts";
import {
  addToSpace,
  createSpace,
  deleteSpace,
  listSpaces,
  removeFromSpace,
} from "../lib/api-access.ts";
// A modal, loaded when it is opened — see `CanvasCrumb` for the reasoning.
const ShareDialog = lazy(() =>
  import("../components/ShareDialog.tsx").then((m) => ({ default: m.ShareDialog })),
);
const PublicCatalogue = lazy(() => import("../components/PublicCatalogue.tsx").then((m) => ({ default: m.PublicCatalogue })));
const HomeInbox = lazy(() => import("../components/shell/HomeInbox.tsx"));
import { GroupsPanel } from "../components/GroupsPanel.tsx";
import { useActorColors } from "../lib/colors.ts";
import { faceMarkClass, faceMarkStyle } from "../lib/face.ts";
import { useDismissOnOutside } from "../lib/dismiss.ts";
import { CanvasEditor } from "../components/CanvasEditor.tsx";
import { CardPeek } from "../components/CardPeek.tsx";
/** Opened from a click, so it arrives on the click (#195's budget). */
const IdentityMenu = lazy(() => import("../components/IdentityMenu.tsx").then((m) => ({ default: m.IdentityMenu })));
import { HomeGlyph } from "../components/Glyphs.tsx";
import { actorNameIn, useActorNames } from "../lib/names.ts";
import { useActorMarks } from "../lib/marks.ts";
import { isSsoHome } from "../lib/faces.ts";

const SORT_KEY = "isocan.canvases.sort";
const COLLAPSED_SPACES_KEY = "isocan.home.collapsedSpaces.v1";
/** Above this many canvases, the filter and the sort appear. */
const BROWSE_FROM = 8;
/** How long the canvas list may take before the page says it could not be
 * read. Longer than a slow home, shorter than somebody's patience. */
const LIST_READ_DEADLINE_MS = 10_000;
/** The spaces and the takedowns cost only headings and greying when late. */
const SIDE_READ_DEADLINE_MS = 10_000;

export function CanvasListPage({
  actor,
  onIdentity,
}: {
  actor: Actor;
  onIdentity: (actor: Actor | null) => void;
}) {
  const colors = useActorColors();
  const marks = useActorMarks();
  const names = useActorNames();
  /** The home's half of the Inbox experiment; `Navigation` owns the reading,
   * and with the experiment off nothing here asks for one. */
  const inboxOn = useUiStore((s) => s.experiments.includes("inbox"));
  const [canvases, setCanvases] = useState<Canvas[] | null>(null);
  const [title, setTitle] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [identityOpen, setIdentityOpen] = useState(false);
  const whoRef = useDismissOnOutside<HTMLDivElement>(identityOpen, () => setIdentityOpen(false));

  /**
   * The canvases **this origin is the home of** — not every canvas the daemon
   * holds (phase 10.3; `listCanvases` in `lib/api.ts` carries the argument).
   *
   * Every title below is a `<Link>`, and a `<Link>` is a client-side
   * navigation that never touches the server. The daemon's per-canvas page
   * guard therefore cannot see it, and a wide list here would be a working
   * button that opens a local, stale second copy of a canvas that lives at
   * dev.isocan.io. The narrowing is what makes the list's links true: what you
   * can see here is what this door opens.
   *
   * A replica's canvases are not lost — `isocan status` lists every one of
   * them with its home, and each opens in a browser at the address that IS its
   * home. This page is one origin talking about itself.
   */
  /**
   * **A list that could not be read is not an empty list.**
   *
   * This swallowed the failure into `setCanvases([])`, so a daemon that was
   * down, a badge that was refused and a genuinely empty home all rendered the
   * same page: "no canvases yet". That is the most confident possible way to
   * be wrong, and it is the same silence the create below had.
   */
  const [listError, setListError] = useState<string | null>(null);
  /**
   * **The spaces this badge may see** (roles phase 4), from `GET /api/spaces`
   * and joined to the canvas list here: `GET /api/projects` does not change
   * its shape, because a space id is desk state and does not belong on the
   * canvas record. A heading per space, the flat grid under **No space**
   * last, and no heading at all on a home with none — journey 8's line.
   * Read beside the canvases and never instead of them: a home from before
   * spaces answers this with an unknown route, and that must cost nothing
   * but the headings.
   */
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [birthSpaceId, setBirthSpaceId] = useState("");
  /**
   * **Which of these this home has stopped serving, and what it says about
   * them** (operator phase 2), by canvas id.
   *
   * Read BESIDE the canvases and never instead of them, exactly as the spaces
   * beside it are: a home too old for the route, or one that simply will not
   * answer, must cost this list nothing but the greying. Empty is the answer
   * on every home in this repo, and an empty map renders the list it always
   * rendered.
   */
  const [takenDown, setTakenDown] = useState<Map<string, TakedownNotice>>(new Map());
  /**
   * **Three reads, and only one of them can hold the list.**
   *
   * They were one `Promise.all`, which is "beside" in the comments above and
   * "instead" in the code: a rejection was caught, but a takedowns or spaces
   * read that simply never answered held the canvases with it, and the page
   * sat on "Loading…" for good (14 Oct 2026). So each lands on its own, the
   * canvases paint the moment they arrive, and every read has a deadline —
   * a list that does not answer in time takes the error path it always had
   * (the sentence, and the recent canvases), never an endless "Loading…".
   *
   * `asked` numbers each refresh, so a slow answer from an earlier one cannot
   * land over a newer one's.
   */
  const asked = useRef(0);
  const refresh = useCallback(() => {
    const turn = ++asked.current;
    const current = () => asked.current === turn;
    void withDeadline(SIDE_READ_DEADLINE_MS, "the spaces did not answer", listSpaces).then(
      (answer) => { if (current()) setSpaces(answer.spaces); },
      () => { if (current()) setSpaces([]); },
    );
    void withDeadline(SIDE_READ_DEADLINE_MS, "the takedowns did not answer", (signal) => fetchTakedowns(undefined, signal)).then(
      (down) => { if (current()) setTakenDown(new Map(down.map((row) => [row.canvasId, row]))); },
      () => { if (current()) setTakenDown(new Map()); },
    );
    return withDeadline(
      LIST_READ_DEADLINE_MS,
      `the canvases could not be read — this home did not answer in ${LIST_READ_DEADLINE_MS / 1000}s`,
      listCanvases,
    ).then(
      (found) => {
        if (current()) {
          setCanvases(found);
          setListError(null);
        }
        return found;
      },
      (err: unknown) => {
        const fallback = recentCanvases();
        if (current()) {
          setCanvases((prev) => (prev && prev.length > 0 ? prev : fallback));
          setListError(err instanceof Error ? err.message : "the canvases could not be read");
        }
        return fallback;
      },
    );
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  /**
   * Where a canvas born here would actually be born. Read once, and only used
   * to explain a create that landed somewhere this list cannot show — see
   * `create`. A daemon that will not answer this is not an obstacle to
   * anything: the explanation is simply less specific.
   */
  const [birthHome, setBirthHome] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void fetchHomes().then(
      (homes) => { if (live) setBirthHome(homes.birth); },
      () => {},
    );
    return () => { live = false; };
  }, []);

  /**
   * A named seam, so the next person meets it as a known cost rather than as a
   * bug: **on a daemon with a birth default set, a canvas created here is born
   * at that home and will not appear in this list** — the list is "canvases
   * this origin is the home of", and the newborn's home is somewhere else. The
   * only rig where that is reachable is a mixed one (a birth default AND at
   * least one local canvas, since a pure replica serves no pages at all), and
   * the honest fix is a sentence saying where it went, with a link to it. That
   * needs `/api/homes` read at this page and a notice this page does not have;
   * phase 10.3's scope was the two changes that close the stale-replica hole,
   * and this is a follow-up rather than a silent omission.
   */
  const [creating, setCreating] = useState(false);
  /**
   * **The canvas that just arrived, so the page can point at it.**
   *
   * The bug this closes was reported twice, and the second time as "I created
   * a canvas and it didn't work". It worked both times. `file-store.ts` sorts
   * the list `createdAt` ASCENDING and the create form is the FIRST cell in
   * the grid — so a new canvas appears in the one place you are not looking,
   * the far end of a list you are at the top of, while the only thing that
   * changes where you ARE looking is the field going empty. A create that
   * succeeds and a create that does nothing looked identical.
   *
   * Sorting newest-first would fix the symptom by hiding it: the list's order
   * is the order these were made, which is a true thing worth keeping, and
   * every OTHER canvas would move to make this point. So the page keeps its
   * order and takes responsibility for the introduction instead — it walks you
   * to the new card and marks it for a moment.
   */
  const [justMade, setJustMade] = useState<string | null>(null);
  /** The card somebody is pointing at or has tabbed to, if any. */
  const [peeking, setPeeking] = useState<string | null>(null);

  /**
   * **Escape puts a floating preview away.** The peek is an overlay now —
   * it covers the cards under the one being read — so it owes the dismissal
   * every overlay gets. Pointer and keyboard both: the listener is on the
   * window because a pointer-hovered card may hold no focus at all.
   */
  const peekOpen = peeking !== null;
  useEffect(() => {
    if (!peekOpen) return;
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPeeking(null);
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [peekOpen]);

  /**
   * **A clock, because "8m ago" is a lie the moment it is painted.**
   *
   * Coarse on purpose: every 30s is finer than the smallest thing these labels
   * say (a minute) and cheap enough to leave running on a page somebody parks
   * a tab on. It is the whole reason these are relative at all — a stamp does
   * not need a clock, and a stamp is what this screen had.
   */
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  /**
   * **At a hundred canvases the order is the feature**, and filtering is what
   * actually saves somebody — a sort only rearranges the haystack.
   *
   * Both remembered, like the text tool's step: a person who works
   * alphabetically works alphabetically tomorrow too, and re-choosing on every
   * visit is the kind of small tax that makes a screen feel like it is not
   * paying attention.
   */
  const [sort, setSort] = useState<CanvasSort>(() => {
    try {
      const raw = localStorage.getItem(SORT_KEY);
      return isCanvasSort(raw) ? raw : "recent";
    } catch {
      return "recent";
    }
  });
  const [query, setQuery] = useState("");
  const chooseSort = (next: CanvasSort) => {
    setSort(next);
    try {
      localStorage.setItem(SORT_KEY, next);
    } catch {
      // A browser refusing storage is not a reason to refuse the control.
    }
  };

  /**
   * **Archived canvases are not in the list** (#194), which is the feature:
   * a list that only grows stops meaning "my canvases".
   *
   * Scoped before filter and sort, so the count and the order are about the
   * set actually on screen. `Show archived` widens it to everything rather
   * than swapping to the shelf alone — somebody looking for one they put away
   * is usually not sure whether they did, and a view that hides the live ones
   * answers a question nobody asked.
   */
  const [showArchived, setShowArchived] = useState(false);
  const [activeChip, setActiveChip] = useState<HomeFilter>(() => {
    try {
      return parseHomeFilter(new URLSearchParams(window.location.search).get("filter"));
    } catch {
      return "all";
    }
  });
  const [collapsedSpaces, setCollapsedSpaces] = useState<string[]>(() => {
    try {
      return parseCollapsedIds(localStorage.getItem(COLLAPSED_SPACES_KEY));
    } catch {
      return [];
    }
  });
  const [expandedSpaces, setExpandedSpaces] = useState<Record<string, boolean>>({});
  const inboxStore = useInboxStore();

  const chooseChip = (next: HomeFilter) => {
    setActiveChip(next);
    try {
      const url = new URL(window.location.href);
      const param = homeFilterQueryParam(next);
      if (param) url.searchParams.set("filter", param);
      else url.searchParams.delete("filter");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore history restrictions in non-browser test environments.
    }
  };

  const toggleSpaceCollapse = (spaceKey: string) => {
    setCollapsedSpaces((prev) => {
      const next = toggleCollapsedId(prev, spaceKey);
      try {
        localStorage.setItem(COLLAPSED_SPACES_KEY, serializeCollapsedIds(next));
      } catch {
        // Storage unavailable.
      }
      return next;
    });
  };

  const activitySignals = useMemo<CanvasActivityMap>(() => {
    const unreadIds = new Set<string>();
    if (inboxStore.actorId === actor.id && inboxStore.data) {
      for (const entry of newSince(inboxStore.data.entries, inboxStore.data.marks)) {
        unreadIds.add(entry.canvasId);
      }
    }
    const map: Record<string, { needsYou?: boolean; shared?: boolean }> = {};
    for (const canvas of canvases ?? []) {
      const needsYou = unreadIds.has(canvas.id);
      const shared = !ownsCanvas(canvas, actor.id);
      if (needsYou || shared) {
        map[canvas.id] = { ...(needsYou ? { needsYou: true } : {}), ...(shared ? { shared: true } : {}) };
      }
    }
    return map;
  }, [canvases, actor.id, inboxStore.actorId, inboxStore.data]);

  const filterCounts = useMemo(
    () => countHomeFilterMatches(canvases ?? [], activitySignals),
    [canvases, activitySignals],
  );

  /** Enough canvases to want a filter and a sort. */
  const browsing = (canvases?.length ?? 0) > BROWSE_FROM;
  /** Anything on the shelf — the one thing `Archived` should depend on. */
  const hasShelf = (canvases ?? []).some(isShelved);
  const filtering = query.trim() !== "" || activeChip !== "all";
  /* Filter first, then sort: sorting what will be thrown away is work nobody
     sees, and at a hundred canvases the difference is real. */
  const baseShown = useMemo(
    () =>
      sortCanvases(
        filterCanvases(
          (canvases ?? []).filter((one) => inScope(one, showArchived || activeChip === "archived" ? "all" : "live")),
          query,
        ),
        sort,
      ),
    [canvases, query, sort, showArchived, activeChip],
  );
  const shown = useMemo(
    () => (activeChip === "all" ? baseShown : filterCanvasesByChip(baseShown, activeChip, activitySignals)),
    [baseShown, activeChip, activitySignals],
  );
  const recentStrip = useMemo(
    () => (browsing && !filtering && spaces.length > 0 ? buildRecentCanvases(canvases ?? [], activitySignals) : []),
    [browsing, filtering, spaces.length, canvases, activitySignals],
  );

  /** What just happened, when what just happened was not a new card. */
  const [createNote, setCreateNote] = useState<{ kind: "error" | "elsewhere"; text: string } | null>(
    null,
  );

  /**
   * **The groups** (roles design, "The Share dialog"): a heading per space the
   * badge may see, in name order, and **No space** last with everything the
   * spaces do not hold. A space with nothing under it still draws its heading
   * — journey 4 step 1's *the list now shows Design as a heading with nothing
   * under it* — because the heading is the thing a card is dragged onto.
   * Empty when the home has no spaces, in which case the grid is the flat
   * grid it always was.
   */
  const spaceOf = useMemo(() => {
    const map = new Map<string, Space>();
    for (const space of spaces) for (const id of space.canvasIds) map.set(id, space);
    return map;
  }, [spaces]);
  const groups = useMemo(() => {
    if (spaces.length === 0) return null;
    const ordered =
      sort === "recent"
        ? rankSpacesByActivity(spaces, canvases ?? [], activitySignals)
        : [...spaces].sort((a, b) => a.name.localeCompare(b.name));
    const byGroup = new Map<string | null, Canvas[]>(ordered.map((space) => [space.id, []]));
    byGroup.set(null, []);
    for (const canvas of shown) byGroup.get(spaceOf.get(canvas.id)?.id ?? null)!.push(canvas);
    return [...ordered.map((space) => ({ space, canvases: byGroup.get(space.id)! })), { space: null, canvases: byGroup.get(null)! }];
  }, [spaces, canvases, shown, spaceOf, sort, activitySignals]);
  /** Something a space control said no to — the daemon's refusal, in its
   * own words, because every space control is the daemon's to refuse. */
  const [spaceNote, setSpaceNote] = useState<string | null>(null);
  /** The card whose **Move to space…** picker is open. */
  const [moving, setMoving] = useState<string | null>(null);
  /** The space whose Share is open, from its heading. */
  const [sharing, setSharing] = useState<string | null>(null);
  const sharingRef = useDismissOnOutside<HTMLDivElement>(sharing !== null, () => setSharing(null));
  /** The heading a dragged card is over. */
  const [over, setOver] = useState<string | null | undefined>(undefined);
  const [naming, setNaming] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  /** **Groups…** (roles phase 5): the panel where a group is made and its
   * members edited, beside **New space** because both are made once and
   * used across canvases. */
  const [groupsOpen, setGroupsOpen] = useState(false);
  const groupsRef = useDismissOnOutside<HTMLDivElement>(groupsOpen, () => setGroupsOpen(false));
  /** The spaces this person may move a canvas into: the ones they made. A
   * space owned through a row is the CLI's or the space's Share to reach —
   * the list holds no rung to gate on. */
  const mine = useMemo(() => spaces.filter((space) => ownsSpace(space, actor.id)), [spaces, actor.id]);

  /**
   * **Move to space…**, and dragging onto a heading, which is the same call.
   * A canvas is in at most one space, so moving between two is a remove and
   * an add — two desk writes, in that order, so the second cannot be refused
   * with `canvas-in-space`. `null` is **No space**. The daemon asks `own` on
   * the canvas and on the space; the refusal is shown, not predicted.
   */
  async function move(canvas: Canvas, to: Space | null): Promise<void> {
    const from = spaceOf.get(canvas.id) ?? null;
    setMoving(null);
    setSpaceNote(null);
    if ((from?.id ?? null) === (to?.id ?? null)) return;
    try {
      if (from) await removeFromSpace(from.id, canvas.id, actor.id);
      if (to) await addToSpace(to.id, canvas.id, actor.id);
    } catch (err) {
      setSpaceNote(err instanceof ApiError ? err.message : `that canvas could not be moved`);
    }
    await refresh();
  }

  async function makeSpace(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    const name = spaceName.trim();
    if (!name) return;
    setSpaceNote(null);
    try {
      await createSpace(name, actor.id);
      setSpaceName("");
      setNaming(false);
    } catch (err) {
      setSpaceNote(err instanceof Error ? err.message : "that space could not be made");
    }
    await refresh();
  }

  /** Delete a space: every canvas stays, with its own rows, under **No
   * space**. The daemon sweeps each. */
  async function removeSpace(space: Space): Promise<void> {
    setSpaceNote(null);
    try {
      await deleteSpace(space.id, actor.id);
    } catch (err) {
      setSpaceNote(err instanceof Error ? err.message : "that space could not be deleted");
    }
    await refresh();
  }

  const dropOn = (space: Space | null) => (e: React.DragEvent) => {
    e.preventDefault();
    setOver(undefined);
    const canvasId = e.dataTransfer.getData("text/isocan-canvas");
    const canvas = canvases?.find((c) => c.id === canvasId);
    if (canvas) void move(canvas, space);
  };

  /**
   * **Walk to the new card.**
   *
   * The class is the marker, and it is the one thing already proven to be on
   * the right element — the ring is rendered from it. So this asks the
   * document rather than keeping a second, parallel record of which card is
   * which; an earlier attempt kept a `Map` of cards by id and that is one more
   * thing that can fall out of step with the render for no gain.
   *
   * An effect rather than the card's own callback ref, and the reason is a
   * one-render gap: `refresh()` sets the list and returns, `setJustMade` runs
   * after that await in a later tick, so the card MOUNTS while the mark is
   * still null. A ref that checks the mark as it attaches is asking a question
   * whose answer has not arrived. An effect has no such gap.
   *
   * `canvases` is in the deps and not incidental: the mark can be set before
   * the list holding its card has rendered, and this must run again when the
   * card finally exists.
   *
   * `block: "center"` rather than `"nearest"` — the point is not to make the
   * card technically visible but to put it where somebody is already looking.
   * Honouring `prefers-reduced-motion` is not decoration: an involuntary
   * smooth scroll down a long page is exactly the motion that setting exists
   * to refuse, so it becomes an instant jump. It still arrives.
   *
   * **What was actually measured**, since this repo keeps finding instruments
   * that report healthy: driving the built app, this effect calls
   * `scrollIntoView` on the element carrying `just-made` with
   * `{behavior:"smooth",block:"center"}`, and an `auto` scroll to that element
   * moves the page. The `smooth` scroll itself could NOT be observed there —
   * smooth scrolling is driven by the compositor, `requestAnimationFrame` does
   * not tick in a hidden tab, and the harness's pane was hidden. That is a
   * property of the harness rather than of this code, and it is written down
   * instead of being quietly counted as a pass.
   */
  useEffect(() => {
    if (!justMade) return;
    const node = document.querySelector(".canvas-card.just-made");
    if (!node) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
  }, [justMade, canvases]);

  /**
   * **The mark is an introduction, not a state.** It says "here it is" and
   * then stops; a ring that stayed would become a second kind of card, and by
   * the next visit nobody would remember what it meant. Cleared rather than
   * left to the animation ending on its own, because the class is what a test
   * can see and "it fades but the DOM still says just-made" is the sort of
   * half-truth this codebase keeps getting bitten by.
   */
  useEffect(() => {
    if (!justMade) return;
    const t = setTimeout(() => setJustMade(null), 2600);
    return () => clearTimeout(t);
  }, [justMade]);

  const birthSpacePicker = spaces.length > 0 || birthSpaceId ? (
    <>
      <label htmlFor="birth-space">Space</label>
      <select
        id="birth-space"
        className="text-input"
        value={birthSpaceId}
        disabled={creating}
        onChange={(e) => setBirthSpaceId(e.target.value)}
        aria-describedby={birthSpaceId ? "birth-space-note" : undefined}
      >
        <option value="">No space</option>
        {birthSpaceId && !spaces.some((space) => space.id === birthSpaceId) && (
          <option value={birthSpaceId}>Selected space unavailable</option>
        )}
        {spaces.map((space) => <option key={space.id} value={space.id}>{space.name}</option>)}
      </select>
      {birthSpaceId && <p className="create-note" id="birth-space-note">A space owner can create here. Access comes from this space.</p>}
    </>
  ) : null;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    setCreateNote(null);
    const canvasId = newCanvasId();
    try {
      await sendOp(null, actor, { type: "project.create", canvasId, title: trimmed }, undefined, undefined, birthSpaceId || undefined);
    } catch (err) {
      /**
       * **It threw into nothing before.** `create` was an async submit handler
       * with no catch, and `project.create` is deliberately NOT queueable
       * (`queueable` in `lib/writequeue.ts`: a canvas born with no network is
       * offline BIRTH, a design of its own) — so a refusal became an unhandled
       * rejection and the page said nothing at all.
       */
      setCreateNote({
        kind: "error",
        text: err instanceof Error ? err.message : "that canvas could not be created",
      });
      setCreating(false);
      return;
    }
    const found = await refresh();
    setCreating(false);
    if (found.some((canvas) => canvas.id === canvasId)) {
      setTitle("");
      setJustMade(canvasId);
      return;
    }
    /**
     * **The seam named above, now said out loud.**
     *
     * The comment on `refresh` has always warned that on a daemon with a birth
     * default, a canvas created here is born at THAT home and cannot appear in
     * this list — and called the honest fix "a sentence saying where it went,
     * with a link to it". Until now the page did the opposite: it cleared the
     * field and showed nothing, which reads exactly like a button that does
     * not work. It was reported as precisely that.
     *
     * The title is deliberately NOT cleared. The canvas exists, but not here,
     * and leaving the words in the field is what makes the difference between
     * "it worked, elsewhere" and "it worked" visible without reading anything.
     */
    setCreateNote({
      kind: "elsewhere",
      text: birthHome
        ? `Created at ${new URL(birthHome).host} — new canvases are born there, so it will not appear in this list.`
        : "Created, but not at this address — new canvases are born at this daemon's home, so it will not appear in this list.",
    });
  }

  async function edit(canvas: Canvas, patch: MetaPatch) {
    await sendOp(canvas.id, actor, { type: "project.update", patch });
    setEditing(null);
    refresh();
  }

  /**
   * Out of the list, or back into it (#194). One `project.update` carrying a
   * property, the same op and the same patch `isocan canvas archive` sends —
   * so the two surfaces cannot disagree about what archiving IS.
   */
  async function toggleArchive(canvas: Canvas) {
    await edit(canvas, isShelved(canvas) ? unshelvePatch() : shelvePatch(new Date().toISOString()));
  }

  async function remove(canvas: Canvas) {
    await sendOp(canvas.id, actor, { type: "project.delete" });
    setConfirmingDelete(null);
    refresh();
  }

  /**
   * One card. A function rather than a component so the cards in every group
   * share this page's state without a prop per control.
   */
  function card(canvas: Canvas) {
    /**
     * **A canvas this home has taken down is here, greyed, with the sentence**
     * (operator phase 2; journey 4 step 3) — *listed for its members with the
     * sentence, not hidden, so the owner is told.*
     *
     * Hiding it was the obvious alternative and is the wrong one: Priya's
     * canvas disappearing from her own list is indistinguishable from her
     * having lost it, and she would spend her afternoon looking for a thing
     * that has an explanation nobody showed her.
     */
    const down = takenDown.get(canvas.id) ?? null;
    return (
          <div
            className={`canvas-card${justMade === canvas.id ? " just-made" : ""}${
              down ? " taken-down" : ""
            }`}
            key={canvas.id}
            /* A card is dragged onto a heading (roles phase 4): the id rides
               the drag, and the drop is `move`. */
            draggable={groups !== null}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/isocan-canvas", canvas.id);
              e.dataTransfer.effectAllowed = "move";
            }}
            /**
             * **Pointer AND focus**, because a hover-only affordance does not
             * exist for a keyboard or a touch screen — and this one holds the
             * only account of what happened here before the last thing.
             *
             * `focusWithin` rather than the card's own focus: the card is a
             * div wrapping links and buttons, so what actually receives focus
             * is a child, and listening on the card catches all of them.
             */
            onPointerEnter={() => setPeeking(canvas.id)}
            onPointerLeave={(e) => {
              /* The pointer leaving must not take a preview the keyboard is
                 still reading: focus within the card is a second hold on it. */
              if (e.currentTarget.contains(document.activeElement)) return;
              setPeeking((at) => (at === canvas.id ? null : at));
            }}
            onFocus={() => setPeeking(canvas.id)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setPeeking((at) => (at === canvas.id ? null : at));
              }
            }}
          >
            {editing === canvas.id ? (
              <CanvasEditor
                title={canvas.title}
                description={canvas.description}
                onSave={(patch) => edit(canvas, patch)}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <>
                {/* **The whole card opens it.** Three equal buttons made
                    "Open" — the thing you want every time — compete with two
                    you want rarely, one of which deletes. The card is the
                    link now and the other two are behind the same `···` the
                    canvas uses, which is also what stops Delete sitting one
                    pixel from Open. */}
                {/**
                 * **It does not open**, and the sentence is in its place.
                 *
                 * A `<Link>` that led to the refusal would be one more click
                 * to reach the same words; a card that looked ordinary and
                 * refused when clicked would be the silence this whole phase
                 * exists to remove. So the card keeps its title and its meta
                 * line — it is still her canvas — and the thing that opened it
                 * is replaced by the home's own account of why it does not.
                 */}
                {down ? (
                  <div className="card-open">
                    <h3>{canvas.title}</h3>
                    <div className="card-taken-down">{down.sentence}</div>
                    <div className="meta">Nothing has been erased, and it can be brought back.</div>
                  </div>
                ) : (
                <Link className="card-open" to={canvasPath(canvas.id)}>
                  {/**
                    * **Which of these did I put away?** (#194). `Archived`
                    * widens this grid to everything rather than swapping to
                    * the shelf alone — deliberately, since somebody hunting
                    * for one is usually not sure they archived it — and a
                    * mixed grid where the two look identical answers the
                    * question it was widened to ask with a shrug. The `···`
                    * row saying Unarchive is an answer you have to go and
                    * find; this one is on the card. Same chip the switcher's
                    * rows carry, same word.
                    */}
                  <h3>
                    {canvas.title}
                    {isShelved(canvas) && <span className="shelf-tag">Archived</span>}
                  </h3>
                  {canvas.description && <div className="desc">{canvas.description}</div>}
                  {/**
                   * **What last happened here, as a sentence.**
                   *
                   * It read `8/17/2026 · Admiral One` — a date and a name,
                   * which says when somebody was here and nothing about what
                   * they did. Worse, the date was wrong: `updatedAt` only
                   * moved on a RENAME, so a canvas worked on all week
                   * reported the day it was last retitled. The reducer stamps
                   * every operation now, and this says which one.
                   *
                   * The words come from `opWords` in core — the same table
                   * the timeline's seams read, so a canvas card, a tick on a
                   * track and `isocan timeline` describe one event with one
                   * set of words.
                   */}
                  <div className="meta">
                    {actorNameIn(names, canvas.updatedBy)}{" "}
                    {opWords(canvas.lastOp) ?? "did something"}
                    {" · "}
                    <span title={new Date(canvas.updatedAt).toLocaleString()}>
                      {ago(canvas.updatedAt, nowMs) || "just now"}
                    </span>
                  </div>
                </Link>
                )}
                {/* In the card's box but OUT of its flow. This used to sit
                    in flow between the link and the ··· row — "the card has
                    room for it" — and every hover grew the card by the peek's
                    height and pushed the whole grid down: the page jumped
                    under the pointer. `.card-peek` is absolutely positioned
                    now and overlays the cards below; the grid never moves.
                    The DOM position stays, so Tab still reaches the peek's
                    rows between the open link and the ··· buttons. */}
                <CardPeek canvasId={canvas.id} open={peeking === canvas.id} />
                <div className="card-more">
                  {confirmingDelete === canvas.id ? (
                    <>
                      <button className="btn danger" onClick={() => remove(canvas)}>
                        Really delete
                      </button>
                      <button className="btn" onClick={() => setConfirmingDelete(null)}>
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="btn card-act"
                        title="Rename, or describe it"
                        onClick={() => {
                          setEditing(canvas.id);
                          setConfirmingDelete(null);
                        }}
                      >
                        Rename
                      </button>
                      {/**
                        * **Archive** (#194): out of the list, and nothing
                        * else. The canvas keeps its address, its history and
                        * its agents; a `view` link to it still opens the
                        * deck. That is why this sits beside Rename and not
                        * beside Delete — it is a change to what you see, not
                        * to what exists.
                        */}
                      <button
                        className="btn card-act"
                        title={
                          isShelved(canvas)
                            ? "Put it back in the list"
                            : "Out of the list — it keeps its address, history and agents"
                        }
                        onClick={() => void toggleArchive(canvas)}
                      >
                        {isShelved(canvas) ? "Unarchive" : "Archive"}
                      </button>
                      {/* **Move to space…** (roles phase 4): a picker of the
                          spaces this person made, and **No space** to take
                          it out. The daemon asks `own` on both; the creator
                          of the canvas is who the list can gate on. */}
                      {groups !== null &&
                        (moving === canvas.id ? (
                          <select
                            className="text-input share-rung"
                            aria-label="Move to space"
                            autoFocus
                            value={spaceOf.get(canvas.id)?.id ?? ""}
                            onBlur={() => setMoving(null)}
                            onChange={(e) =>
                              void move(canvas, mine.find((space) => space.id === e.target.value) ?? null)
                            }
                          >
                            <option value="">No space</option>
                            {mine.map((space) => (
                              <option key={space.id} value={space.id}>
                                {space.name}
                              </option>
                            ))}
                            {spaceOf.get(canvas.id) && !mine.some((s) => s.id === spaceOf.get(canvas.id)!.id) && (
                              <option value={spaceOf.get(canvas.id)!.id}>{spaceOf.get(canvas.id)!.name}</option>
                            )}
                          </select>
                        ) : (
                          <button
                            className="btn card-act"
                            disabled={!ownsCanvas(canvas, actor.id)}
                            title={
                              ownsCanvas(canvas, actor.id)
                                ? "Put this canvas in a space, or take it out of one"
                                : `only ${actorNameIn(names, canvas.createdBy)}, who owns this canvas, can move it into a space`
                            }
                            onClick={() => setMoving(canvas.id)}
                          >
                            Move to space…
                          </button>
                        ))}
                      <button
                        className="btn card-act danger"
                        title="Delete this canvas"
                        onClick={() => setConfirmingDelete(canvas.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

    );
  }

  return (
    <div className="canvases-page">
      {/* **The same header the canvas wears.** A floating cluster on the
          shared inset, not a page title with a name floating beside it — this
          is the same product one screen earlier, and it was the last surface
          still dressed the old way. */}
      <div className="canvases-head">
        {/**
         * **No pill here, and that is the point of the difference.**
         *
         * The floating slab means "this chrome is sitting ON a canvas" — it
         * exists so the rail and the toolbar read as hovering over a surface
         * that runs edge to edge underneath them. This page has no canvas
         * under it. A pill on a plain page is a frame around nothing: it drew
         * a box tight around two words and made the wordmark look like a
         * button nobody can press.
         *
         * So the mark and the name sit on the page, and what remains a
         * control still looks like one — the identity button keeps its hover
         * chip, because that says something the frame never did.
         */}
        <div className="head-mark">
          <span className="home-mark" aria-hidden>
            <HomeGlyph size={16} />
          </span>
          <h1>isocan</h1>
        </div>
        <span className="spacer" />
        {/* The way to the lens. On the home screen because the question it
            answers — what has this agent been doing — is asked ABOUT the
            canvases rather than inside one, and there is nowhere else it
            belongs. */}
        <Link className="btn quiet" to="/lens">
          Lens
        </Link>
        {/* **New space** (roles journey 4, step 1): a named set of canvases
            access is set on once. A private act until it is shared, so
            anybody with a name may make one. */}
        {naming ? (
          <form className="canvas-space-new" onSubmit={makeSpace}>
            <input
              className="text-input"
              placeholder="Name a new space…"
              aria-label="Name a new space"
              value={spaceName}
              autoFocus
              onChange={(e) => setSpaceName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setNaming(false);
              }}
            />
            <button className="btn primary" type="submit" disabled={!spaceName.trim()}>
              Create
            </button>
          </form>
        ) : (
          <button className="btn quiet" onClick={() => setNaming(true)}>
            New space
          </button>
        )}
        <div className="identity-anchor" ref={groupsRef}>
          <button
            className={`btn quiet${groupsOpen ? " active" : ""}`}
            title="Your groups — sets of people you share a canvas or a space with once"
            onClick={() => setGroupsOpen(!groupsOpen)}
          >
            Groups…
          </button>
          {groupsOpen && (
            <div className="identity-popover share-popover">
              <GroupsPanel actor={actor} onClose={() => setGroupsOpen(false)} />
            </div>
          )}
        </div>
        <div className="who" ref={whoRef}>
          <button
            className={`who-btn${identityOpen ? " active" : ""}`}
            title={isSsoHome() ? "You — rename yourself" : "You — rename yourself, or enter as someone else"}
            onClick={() => setIdentityOpen(!identityOpen)}
          >
            <span className={faceMarkClass(marks, actor)} style={faceMarkStyle(colors, actor)}>
              {faceMark(marks, actor)}
            </span>
            {actor.name}
          </button>
          {identityOpen && (
            <div className="identity-popover">
              <Suspense fallback={null}>
              <IdentityMenu
                actor={actor}
                /* No canvas here, so no pass to mint: escalation is onto one
                   canvas, and this page is about all of them. */
                canvasId={null}
                onIdentity={onIdentity}
                onClose={() => setIdentityOpen(false)}
              />
              </Suspense>
            </div>
          )}
        </div>
      </div>
      {/**
       * **Only when the list is big enough to need it — or when there is a
       * shelf.**
       *
       * Six canvases do not need a search box and a sort menu; a hundred are
       * unusable without them. Chrome that appears when it becomes useful is
       * the whole reason a home screen can serve both, and a filter above four
       * cards is furniture that makes a small canvas list look like an admin
       * console.
       *
       * The threshold is on the number the person HAS, not the number shown —
       * otherwise typing a query that matches three canvases would remove the
       * box you are typing into.
       *
       * **`browsing` is that threshold; `hasShelf` is a second, separate
       * reason for this row to exist** (#194), and it had to be split out
       * after watching it fail. `Archived` shipped INSIDE the size gate, so
       * on a home of eight or fewer canvases archiving one made it vanish
       * with no control anywhere in the app to bring it back — a visibility
       * change that was, on a small home, a one-way door. Nothing about "is
       * there a shelf" has anything to do with "is this list long", and
       * nesting the two made the smaller question inherit the larger one's
       * answer.
       */}
      {inboxOn && <Inbox actor={actor} />}
      <Suspense fallback={null}><HomeInbox actor={actor} canvases={canvases ?? []} /></Suspense>
      <h2 className="working-canvases-head">Your canvases</h2>
      {(browsing || hasShelf) && (
        <div className="canvas-browse">
          {browsing && (
            <input
              className="text-input canvas-filter"
              type="search"
              placeholder={`Filter ${canvases!.length} canvases…`}
              aria-label="Filter canvases by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {/**
            * **The ordering is one control, not three buttons.** A segmented
            * track, so the set reads as the set: three chips side by side said
            * "three separate things you can press" and nothing drew the fact
            * that choosing one un-chooses the others. `role="group"` labelled
            * `Order` is now true of everything inside it, which it was not
            * while `Archived` sat in here.
            */}
          {browsing && (
            <div className="canvas-sorts segmented" role="group" aria-label="Order">
              {CANVAS_SORTS.map((option) => (
                <button
                  key={option}
                  className={`btn quiet${option === sort ? " on" : ""}`}
                  aria-pressed={option === sort}
                  onClick={() => chooseSort(option)}
                >
                  {CANVAS_SORT_LABEL[option]}
                </button>
              ))}
            </div>
          )}
          {/**
            * **Show archived** (#194). Widens the list to everything rather
            * than swapping to the shelf alone: somebody hunting for one they
            * put away is usually not sure they did, and a view that hides
            * the live ones answers a question nobody asked. Offered only
            * when there is a shelf, so the control appears the day it means
            * something — and now on any home with one, however short its
            * list.
            *
            * Beside the ordering track rather than inside it: this widens what
            * is listed and the track chooses how it is sorted, and a fourth
            * segment would have said that turning the shelf on turns an
            * ordering off.
            */}
          {hasShelf && (
            <button
              className={`btn quiet canvas-archived${showArchived ? " on" : ""}`}
              aria-pressed={showArchived}
              onClick={() => setShowArchived((was) => !was)}
            >
              Archived
            </button>
          )}
        </div>
      )}
      {(browsing || activeChip !== "all" || filterCounts.needsYou > 0 || filterCounts.shared > 0) && (
        <div className="home-filter-chips" role="group" aria-label="Quick filters">
          {HOME_FILTERS.map((chip) => {
            const count =
              chip === "all"
                ? filterCounts.all
                : chip === "working"
                  ? filterCounts.working
                  : chip === "needs-you"
                    ? filterCounts.needsYou
                    : chip === "shared"
                      ? filterCounts.shared
                      : filterCounts.archived;
            const disabled = chip !== "all" && count === 0 && activeChip !== chip;
            const suffix = chip === "working" || chip === "needs-you" ? ` (${count})` : "";
            return (
              <button
                key={chip}
                type="button"
                className={`btn quiet home-filter-chip${activeChip === chip ? " on" : ""}`}
                aria-pressed={activeChip === chip}
                disabled={disabled}
                onClick={() => chooseChip(chip)}
              >
                {HOME_FILTER_LABEL[chip]}
                {suffix}
              </button>
            );
          })}
        </div>
      )}
      {recentStrip.length > 0 && (
        <section className="home-recent-section" aria-label="Recent canvases">
          <div className="canvas-space-head">
            <h2>Recent</h2>
            <span className="canvas-space-count">{recentStrip.length}</span>
          </div>
          <div className="canvas-grid">{recentStrip.map(card)}</div>
        </section>
      )}
      {/* Said out loud rather than left as an empty grid: a filter that matches
          nothing looks exactly like a home with no canvases, and one of those
          is somebody's whole afternoon missing. */}
      {query.trim() !== "" && shown.length === 0 && (
        <p className="canvas-none">
          Nothing matches “{query.trim()}”.{" "}
          <button className="btn quiet" onClick={() => setQuery("")}>
            Clear the filter
          </button>
        </p>
      )}
      {spaceNote && <p className="canvases-error">{spaceNote}</p>}
      {groups === null ? (
        <div className="canvas-grid">
          {/* **Making one comes first**, because an empty home is somebody's
              first screen and the one thing they need is the way in. It was
              last, after every canvas, behind a dashed border that made the
              only action on the page look like a placeholder. */}
        <form className="canvas-card create" onSubmit={create}>
          <input
            className="text-input"
            placeholder="Name a new canvas…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {birthSpacePicker}
          <button className="btn primary" type="submit" disabled={!title.trim() || creating}>
            {creating ? "Creating…" : "Create"}
          </button>
          {/* **Say what happened.** A create that lands at another home, or is
              refused outright, used to leave an empty field and no card — a
              button that reads as broken. */}
          {createNote && (
            <p className={`create-note${createNote.kind === "error" ? " bad" : ""}`}>
              {createNote.text}
              {createNote.kind === "elsewhere" && birthHome && (
                <>
                  {" "}
                  <a href={birthHome} target="_blank" rel="noreferrer">
                    Open {new URL(birthHome).host}
                  </a>
                </>
              )}
            </p>
          )}
        </form>
          {shown.map(card)}
        </div>
      ) : (
        <>
          <div className="canvas-grid">
        <form className="canvas-card create" onSubmit={create}>
          <input
            className="text-input"
            placeholder="Name a new canvas…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {birthSpacePicker}
          <button className="btn primary" type="submit" disabled={!title.trim() || creating}>
            {creating ? "Creating…" : "Create"}
          </button>
          {/* **Say what happened.** A create that lands at another home, or is
              refused outright, used to leave an empty field and no card — a
              button that reads as broken. */}
          {createNote && (
            <p className={`create-note${createNote.kind === "error" ? " bad" : ""}`}>
              {createNote.text}
              {createNote.kind === "elsewhere" && birthHome && (
                <>
                  {" "}
                  <a href={birthHome} target="_blank" rel="noreferrer">
                    Open {new URL(birthHome).host}
                  </a>
                </>
              )}
            </p>
          )}
        </form>
          </div>
          {/* A heading per space, and **No space** last. The heading is a
              drop target: dragging a card onto it is **Move to space…**. */}
          {groups.map(({ space, canvases: held }) => {
            const spaceKey = space?.id ?? "none";
            const isCollapsed = !filtering && collapsedSpaces.includes(spaceKey);
            const slice = slicePreviewGroup(held, {
              expanded: Boolean(expandedSpaces[spaceKey]),
              filtering,
              limit: HOME_SPACE_GRID_CAP,
            });
            return (
            <section
              key={spaceKey}
              className={`canvas-space${over === (space?.id ?? null) ? " over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(space?.id ?? null);
              }}
              onDragLeave={() => setOver(undefined)}
              onDrop={dropOn(space)}
            >
              <div className="canvas-space-head">
                <button
                  type="button"
                  className="btn quiet canvas-space-toggle"
                  aria-expanded={!isCollapsed}
                  aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${space ? space.name : "No space"}`}
                  onClick={() => toggleSpaceCollapse(spaceKey)}
                >
                  <span aria-hidden="true">{isCollapsed ? "▸" : "▾"}</span>
                </button>
                <h2>{space ? space.name : "No space"}</h2>
                <span className="canvas-space-count">
                  {held.length === 1 ? "1 canvas" : `${held.length} canvases`}
                </span>
                {space && (
                  <div className="identity-anchor" ref={sharing === space.id ? sharingRef : undefined}>
                    {/* The space's Share, from its heading: the same dialog
                        with a space scope (roles design). */}
                    <button
                      className={`btn quiet${sharing === space.id ? " active" : ""}`}
                      title="Who may enter every canvas in this space"
                      onClick={() => setSharing(sharing === space.id ? null : space.id)}
                    >
                      Share
                    </button>
                    {sharing === space.id && (
                      <div className="identity-popover share-popover">
                        <Suspense fallback={null}>
                        <ShareDialog
                          actor={actor}
                          space={space}
                          canvases={canvases ?? []}
                          onClose={() => setSharing(null)}
                        />
                        </Suspense>
                      </div>
                    )}
                  </div>
                )}
                {space && (
                  <button
                    className="btn quiet card-act danger"
                    disabled={!ownsSpace(space, actor.id)}
                    title={
                      ownsSpace(space, actor.id)
                        ? "Delete this space — every canvas stays, with its own sharing"
                        : "only the person who made this space can delete it"
                    }
                    onClick={() => void removeSpace(space)}
                  >
                    Delete space
                  </button>
                )}
              </div>
              {!isCollapsed && (
                <>
                  <div className="canvas-grid">{slice.visible.map(card)}</div>
                  {(slice.hiddenCount > 0 || expandedSpaces[spaceKey]) && !filtering && held.length > HOME_SPACE_GRID_CAP && (
                    <div className="canvas-space-more">
                      <button
                        type="button"
                        className="btn quiet"
                        onClick={() =>
                          setExpandedSpaces((prev) => ({ ...prev, [spaceKey]: !prev[spaceKey] }))
                        }
                      >
                        {expandedSpaces[spaceKey] ? "Show less" : `Show ${slice.hiddenCount} more`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
            );
          })}
        </>
      )}
      {canvases === null && <p className="canvases-loading">Loading…</p>}
      {/* An unreadable list is not an empty one, and must not render as one. */}
      {listError && <p className="canvases-error">{listError}</p>}
      <Suspense fallback={<p>Loading public canvases…</p>}><PublicCatalogue /></Suspense>
    </div>
  );
}
