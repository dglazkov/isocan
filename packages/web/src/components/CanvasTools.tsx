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

import "./touch-controls.css";
import "./canvas-tools.css";
import { selectCreatedItems } from "../lib/groupplacement.ts";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Actor, Placement } from "@isocan/core";
import { type Tool, useUiStore } from "../stores/uiStore.ts";
import { addFailure, addFiles } from "../lib/upload.ts";
import { placeableArea, revealIfOffscreen } from "../lib/spot.ts";
import { glideToBox } from "../lib/zoomactions.ts";
import { HistoryGlyph } from "./Glyphs.tsx";
// Address search and remote-document import are needed only after Add opens.
const AddPopover = lazy(() => import("./AddPopover.tsx").then((module) => ({ default: module.AddPopover })));
import { hideMenu, showMenu, useChromeHidden } from "../lib/chromemenu.tsx";
import { openContextMenu } from "../lib/contextmenu.ts";
import { screenToWorld } from "../lib/viewport.ts";
import { openReactionBar } from "../lib/reactionbar.ts";
import { setNotice, useCanvasStore } from "../stores/canvasStore.ts";
import { IDENTITY_COLORS, actorColorIn, useActorColors } from "../lib/colors.ts";
import { ToolGlyph, toolHint, useCanvasTools } from "../lib/tools.tsx";
import { postToMain } from "../lib/mainthread.ts";
import { useNavigate } from "react-router-dom";
import { modulePagePath } from "@isocan/core";
import { moduleProjectViews } from "../modules.ts";
import { DesignSystemsButton } from "./DesignSystemsButton.tsx";

const TOOL_RAIL_POS_KEY = "isocan.toolRail.pos";

function readToolRailPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(TOOL_RAIL_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
    if (typeof parsed.x === "number" && typeof parsed.y === "number" && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

function clampToolRailPos(x: number, y: number, w: number, h: number): { x: number; y: number } {
  const margin = 12;
  const maxX = Math.max(margin, window.innerWidth - w - margin);
  const maxY = Math.max(margin, window.innerHeight - h - margin);
  return {
    x: Math.min(Math.max(margin, Math.round(x)), maxX),
    y: Math.min(Math.max(margin, Math.round(y)), maxY),
  };
}

/**
 * The tool rail (right edge): the pointer's mode, Figma-style. Select is the
 * default (click + marquee); Hand pans on drag (also momentary while Space is
 * held); Pen draws freehand ink that settles into an item; Text puts words
 * straight onto the canvas; Comment drops pins. The active tool is the
 * store's `activeTool`; each answers to a letter — Select=V, Hand=H, Zoom=Z,
 * Pen=P, Text=T, Comment=C — and Esc returns to Select. (Version fan-out,
 * once on V, lives on an item's version badge.)
 *
 * Below a divider, one Add button opens the popover that brings anything not
 * drawn here onto the canvas — files, a site, a Google Doc, a canvas (see
 * AddPopover). It was three buttons and a hidden fourth.
 *
 * Picking up the Pen opens the ink well beside it: your identity color first —
 * the one your cursor and your face in the pile already wear, so ink is signed
 * by how it looks — then the rest of the palette.
 */

interface ToolDef {
  tool: Tool;
  label: string;
  /** The tip's first line: the name and its key. */
  hint: string;
  /** The tip's second line, when the key alone does not say how the tool
   *  behaves — a hold, a latch, where the ink goes. */
  more?: string;
  icon: ReactNode;
}

/** One string for `data-tip`: the CSS draws it `pre-line`, so a newline is a
 *  line, and a tip with nothing more to say stays one line. */
function tipText(hint: string, more?: string): string {
  return more ? `${hint}\n${more}` : hint;
}

const CURSOR = (
  <svg viewBox="0 0 16 16" width="17" height="17" aria-hidden>
    <path
      d="M3 2.5 12.5 8l-4.2 1-2 4z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinejoin="round"
    />
  </svg>
);

const HAND = (
  <svg viewBox="0 0 16 16" width="17" height="17" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
    <path d="M5 8V4.2a1 1 0 0 1 2 0V7m0 0V3.2a1 1 0 0 1 2 0V7m0 0V4.2a1 1 0 0 1 2 0V8m0-1.3a1 1 0 0 1 2 0V10c0 2.2-1.8 4-4 4H8.6c-1 0-2-.5-2.7-1.3L3 9.4a1 1 0 0 1 1.5-1.3L5.6 9.2" />
  </svg>
);

const COMMENT = (
  <svg viewBox="0 0 16 16" width="17" height="17" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M2.5 4.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7l-3 3v-3h-.5a2 2 0 0 1-2-2z" />
  </svg>
);

const ZOOM = (
  <svg viewBox="0 0 16 16" width="17" height="17" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
    <circle cx="7" cy="7" r="4.2" />
    <path d="M10.2 10.2 14 14M7 5.2v3.6M5.2 7h3.6" />
  </svg>
);

const PEN = (
  <svg viewBox="0 0 16 16" width="17" height="17" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
    <path d="M2.2 13.8l.9-2.9 7.4-7.4a1.3 1.3 0 0 1 1.9 0l.7.7a1.3 1.3 0 0 1 0 1.9l-7.4 7.4-2.9.9z" />
    <path d="M9.7 4.3l2.6 2.6" />
  </svg>
);

/**
 * A face, hollow when nothing on the canvas is marked and solid when
 * something is: the rail says whether there is anything in there before you
 * open it.
 *
 * It was a star, and it changed with the dock behind it. A star means one
 * thing — "favourite" — and the dock stopped meaning one thing the moment a
 * team could invent 👀 and 🚧 and ✅ for themselves. A face makes no claim
 * about WHICH marks are in there, which is the honest amount to promise from
 * a 17px icon.
 *
 * Its sibling is `SMILE_PLUS` in Reactions.tsx — a face with a verb (add a
 * mark) where this one is a face with a state. Two drawings on purpose; see
 * the note there.
 */
const marksGlyph = (filled: boolean) => (
  <svg
    viewBox="0 0 16 16"
    width="17"
    height="17"
    aria-hidden
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
  >
    <circle cx="8" cy="8" r="5.9" />
    {/* Drawn ON the fill, so the face still reads when the circle is solid. */}
    <g fill="none" stroke={filled ? "var(--panel)" : "currentColor"}>
      <path d="M5.5 9.4a3 3 0 0 0 5 0" />
      <path d="M6 6.2v.6M10 6.2v.6" />
    </g>
  </svg>
);

/* A capital T on a baseline — the same mark the kind icon uses, because it
   names the same thing from the other end: this makes them, that lists them. */
const TEXT = (
  <svg viewBox="0 0 16 16" width="17" height="17" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
    <path d="M3.5 4h9" />
    <path d="M8 4v8.5" />
  </svg>
);

const TOOLS: ToolDef[] = [
  { tool: "select", label: "Select", hint: "Select — V", icon: CURSOR },
  { tool: "hand", label: "Hand", hint: "Hand — H", more: "or hold Space", icon: HAND },
  { tool: "zoom", label: "Zoom", hint: "Zoom — Z", more: "tap to latch, hold to zoom a region", icon: ZOOM },
  {
    tool: "pen",
    label: "Pen",
    hint: "Pen — P",
    more: "draw in your color; ink lands as an item a moment after you lift",
    icon: PEN,
  },
  { tool: "text", label: "Text", hint: "Text — T", more: "click the canvas and type", icon: TEXT },
  { tool: "comment", label: "Comment", hint: "Comment — C", icon: COMMENT },
];

export function CanvasTools({ canvasId, actor }: { canvasId: string; actor: Actor }) {
  const [more, setMore] = useState(false);
  const navigate = useNavigate();
  const project = useCanvasStore((s) => s.record);
  const contents = useCanvasStore((s) => s.canvas);
  useUiStore((s) => s.modulesGeneration);
  const projectViews = project && contents ? moduleProjectViews(project, contents) : [];
  const colors = useActorColors();
  const activeTool = useUiStore((s) => s.activeTool);
  const adding = useUiStore((s) => s.adding);
  const setActiveTool = useUiStore((s) => s.setActiveTool);
  const inkColor = useUiStore((s) => s.inkColor);
  const marksOpen = useUiStore((s) => s.marksOpen);
  const tools = useCanvasTools(canvasId);
  const historyOpen = useUiStore((s) => s.historyOpen);
  const onHistory = useUiStore((s) => s.setHistoryOpen);
  const historyHidden = useChromeHidden("rail.history");
  const hasMarks = useCanvasStore((s) => {
    const items = s.canvas?.items;
    return items
      ? Object.values(items).some((item) => Object.keys(item.reactions ?? {}).length > 0)
      : false;
  });
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Keep native file picking independent of the address popover's download.
    if (adding !== "file") return;
    fileInput.current?.click();
    useUiStore.getState().setAdding(null);
  }, [adding]);
  const mine = actorColorIn(colors, actor.id);
  const ink = inkColor ?? mine;

  /** Not `chosen`, either way: beside the selection or the middle of the
   *  window is a spot found for the file, not one somebody pointed at, so
   *  the daemon may tidy it clear (`Placement.chosen`). */
  function createPlacement(): Placement {
    const { selectedItemIds, viewport } = useUiStore.getState();
    return selectedItemIds.length === 1
      ? { anchorItemId: selectedItemIds[0]! }
      : screenToWorld(viewport, window.innerWidth / 2, window.innerHeight / 2);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    // A file that cannot be added offline is phase 10's deferred scope, and
    // the one thing that was not deferred with it is saying so — the error
    // carries the sentence (see `uploadBlob`), this puts it where it can be
    // read. An unhandled rejection in a console is not a person being told.
    // Not `chosen` — `createPlacement` finds a spot for the file; see it.
    const ids = await addFiles(canvasId, actor, files, createPlacement()).catch((err: unknown) => {
      // "2 of 5 added — <why>", and the two are selected below (#51).
      const { landed, notice } = addFailure(err, files.length, "That file could not be added.");
      setNotice(notice);
      return landed;
    });
    if (ids.length > 0 && selectCreatedItems(canvasId, ids)) {
      const canvas = useCanvasStore.getState().canvas;
      const landed = canvas ? ids.map((id) => canvas.items[id]).filter(Boolean) : [];
      revealIfOffscreen(
        useUiStore.getState().viewport,
        landed as Parameters<typeof revealIfOffscreen>[1],
        placeableArea(),
        glideToBox,
      );
    }
  }

  const railRef = useRef<HTMLDivElement>(null);
  const [railPos, setRailPos] = useState<{ x: number; y: number } | null>(() => readToolRailPos());

  const dragCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    dragCleanupRef.current?.();
  }, []);

  const onGripPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const rail = railRef.current;
    if (!rail) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    const pointerId = e.pointerId;
    try {
      target.setPointerCapture?.(pointerId);
    } catch {
      // Ignore synthetic events in tests.
    }
    const rect = rail.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = rect.left;
    const originY = rect.top;
    let latest = { x: originX, y: originY };

    const onMove = (ev: PointerEvent) => {
      latest = clampToolRailPos(originX + (ev.clientX - startX), originY + (ev.clientY - startY), rect.width, rect.height);
      setRailPos(latest);
    };
    dragCleanupRef.current?.();
    const onEnd = () => {
      dragCleanupRef.current = null;
      try {
        target.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore if already released.
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      try {
        localStorage.setItem(TOOL_RAIL_POS_KEY, JSON.stringify(latest));
      } catch {
        // Ignore storage errors.
      }
    };
    dragCleanupRef.current = () => {
      dragCleanupRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }, []);

  const resetRailPos = useCallback(() => {
    setRailPos(null);
    try {
      localStorage.removeItem(TOOL_RAIL_POS_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const railStyle: CSSProperties | undefined = railPos
    ? { position: "fixed", left: railPos.x, top: railPos.y, right: "auto", bottom: "auto", margin: 0 }
    : undefined;

  return (
    <div
      ref={railRef}
      className={`tool-rail floats${more ? " tools-expanded" : ""}`}
      style={railStyle}
      role="toolbar"
      aria-label="Canvas tools"
      aria-orientation="vertical"
      // Chrome you can turn off, door 2: the rail's gap offers back what was
      // hidden from it (only when something is).
      onContextMenu={(e) => showMenu(e, "the rail")}
    >
      <div
        className="tool-rail-grip"
        role="separator"
        aria-label="Drag to move toolbar (double-click to reset)"
        title="Drag to move toolbar · double-click to reset"
        onPointerDown={onGripPointerDown}
        onDoubleClick={resetRailPos}
      />
      {TOOLS.map((t) => (
        <div key={t.tool} className="tool-slot" data-tool={t.tool}>
          <button
            className={`tool-btn${activeTool === t.tool ? " active" : ""}`}
            /* Drawn beside the button (`.tool-btn[data-tip]` in styles.css)
               rather than handed to `title`: the native tip waits about a
               second, lands at the pointer, and covers the buttons below the
               one it names. `aria-label` still carries the name for anyone
               not hovering.

               No tip while the ink well is open beside the Pen: it would land
               on the very thing the button opened. */
            data-tip={t.tool === "pen" && activeTool === "pen" ? undefined : tipText(t.hint, t.more)}
            aria-label={t.label}
            aria-pressed={activeTool === t.tool}
            onClick={() => setActiveTool(t.tool)}
            /* Right-click a tool for its own settings. Only Text has any: the
               pen's one choice is the ink-well below, and the rest have none,
               so the event falls through to the rail's own menu rather than
               growing an empty one. */
            onContextMenu={
              t.tool === "text"
                ? (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // The rows arrive with the right-click, as the canvas
                    // menus do: a deliberate gesture with a frame to spare.
                    const at = { x: e.clientX, y: e.clientY };
                    void import("../lib/textmenu.ts").then((m) => openContextMenu(at, m.textToolMenu()));
                  }
                : undefined
            }
          >
            {t.icon}
            {t.tool === "pen" && <span className="ink-chip" style={{ background: ink }} />}
          </button>
          {t.tool === "pen" && activeTool === "pen" && (
            <div className="ink-well" role="group" aria-label="Ink color">
              <button
                className={`ink-swatch mine${inkColor === null ? " active" : ""}`}
                style={{ background: mine }}
                title={`Your color — ${actor.name}`}
                aria-label={`Your color, ${actor.name}`}
                aria-pressed={inkColor === null}
                onClick={() => useUiStore.getState().setInkColor(null)}
              />
              <div className="ink-sep" />
              {IDENTITY_COLORS.filter((c) => c.value !== mine).map((c) => (
                <button
                  key={c.value}
                  className={`ink-swatch${inkColor === c.value ? " active" : ""}`}
                  style={{ background: c.value }}
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={inkColor === c.value}
                  onClick={() => useUiStore.getState().setInkColor(c.value)}
                />
              ))}
            </div>
          )}
        </div>
      ))}
      <button className="tool-btn tool-more" data-tip="More tools" aria-label="More tools" aria-expanded={more} onClick={() => setMore(!more)}>⋯</button>
      <div className="tool-sep" />
      <DesignSystemsButton canvasId={canvasId} actor={actor} compact />
      <button
        className={`tool-btn${marksOpen ? " active" : ""}`}
        data-tip={hasMarks ? "Reactions — the canvas by its marks" : "Reactions — nothing marked yet"}
        aria-label="Reactions"
        aria-pressed={marksOpen}
        onClick={() => openReactionBar(canvasId, !marksOpen)}
      >
        {marksGlyph(hasMarks)}
      </button>
      {/* Beside Reactions, because both are ways of LOOKING at the canvas
          rather than adding to it — one asks what people marked, the other
          asks what it was. */}
      {/* Hideable (chrome you can turn off): right-click says how to get it
          back — ⌘K "Open History" — before it goes. */}
      {!historyHidden && (
        <button
          className={`tool-btn${historyOpen ? " active" : ""}`}
          data-tip="History — the canvas as it was"
          aria-label="History"
          aria-pressed={historyOpen}
          onClick={() => onHistory(!historyOpen)}
          onContextMenu={(e) => hideMenu(e, "rail.history")}
        >
          <HistoryGlyph size={17} />
        </button>
      )}
      {projectViews.map((view) => (
        <button
          key={view.segment}
          className="tool-btn"
          data-tip={view.label}
          aria-label={view.label}
          onClick={() => navigate(modulePagePath(canvasId, view.segment))}
        >
          <span aria-hidden>{view.glyph}</span>
        </button>
      ))}
      {/* The canvas's OWN tools, below everything the app ships, because that
          is the boundary: above the line is isocan, below it is what this
          canvas brought. A tool wears its own label and never the app's — the
          reserved-name check is in core, so both surfaces refuse the same
          impersonation.

          Pressing one posts the ask as a comment, through the same door the
          composer uses, which is the design's whole sentence made literal:
          *an extension may only ask for what a person could ask for.* What
          follows is attributed and undoable per actor because it went through
          that door and not around it. */}
      {tools.length > 0 && <div className="tool-sep" />}
      {tools.map((t) => (
        <button
          key={t.itemId}
          className="tool-btn tool-ext"
          data-tip={toolHint(t)}
          aria-label={t.tool ? t.tool.label : `${t.title} — unavailable`}
          disabled={!t.tool}
          onClick={() => {
            if (!t.tool) return;
            void postToMain(canvasId, actor, t.tool.does, useUiStore.getState().selectedItemIds).catch(() => {
              setNotice("That could not be asked for just now.");
            });
          }}
        >
          {t.tool ? <ToolGlyph icon={t.tool.icon} /> : <span aria-hidden>·</span>}
          <span className="tool-ext-label">{t.tool ? t.tool.label : t.title}</span>
        </button>
      ))}
      {/* One door for everything brought onto the canvas that was not drawn
          here — files, a site, a Google Doc, a canvas. It was three buttons
          and a hidden fourth; the popover reads what it is given and says
          what it would do, so one field is enough. See AddPopover. */}
      {adding && adding !== "file" ? (
        <Suspense fallback={null}><AddPopover canvasId={canvasId} actor={actor} onFiles={() => fileInput.current?.click()} /></Suspense>
      ) : (
        <div className="add-door">
          <button
            className="tool-btn"
            data-tip="Add to the canvas — files, a site, a Google Doc, or a canvas"
            aria-label="Add"
            aria-pressed={false}
            onClick={() => useUiStore.getState().setAdding("any")}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M9 3v12M3 9h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        onChange={onPick}
        accept=".md,.markdown,.txt,.html,.htm,image/*,video/*"
      />
    </div>
  );
}
