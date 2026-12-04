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

import { isEmbedded, isEmbeddedChatHidden } from "@isocan/core";
import { useUiStore } from "../stores/uiStore.ts";
import { RAIL_PAN_MS, panForDockChange } from "./railpan.ts";
import { dockStateNow } from "./stage.ts";

const EMBED_SEARCH_KEY = "isocan:embedSearch";

/**
 * The query string this window was LOADED with, captured eagerly at boot and
 * persisted in `sessionStorage` while framed (`window.parent !== window`).
 * Being framed is a fact about how the host opened the window, not about the
 * route: landing on Home (`/?embed=1&chat=0`), clicking a tab (`/p/<id>`),
 * opening an item full screen (`/i/<item>`), or bouncing through an SSO
 * redirect drops the query, and the Chat dock must not come back — nor the
 * host bridge go quiet — inside a framing pane.
 */
function captureEmbedSearch(): string {
  if (typeof window === "undefined") return "";
  const live = window.location?.search ?? "";
  if (isEmbedded(live)) {
    try {
      window.sessionStorage?.setItem(EMBED_SEARCH_KEY, live);
    } catch { /* private mode */ }
    return live;
  }
  if (window.parent && window.parent !== window) {
    try {
      const saved = window.sessionStorage?.getItem(EMBED_SEARCH_KEY);
      if (saved && isEmbedded(saved)) return saved;
    } catch { /* private mode */ }
  }
  return live;
}

let loadedSearch: string | undefined = captureEmbedSearch();
function searchAtLoad(): string {
  if (!loadedSearch) loadedSearch = captureEmbedSearch();
  return loadedSearch;
}

/**
 * Whether a host pane framed this window (`?embed=1`,
 * `docs/projects/antigravity/design.md`) — the gate on the host bridge.
 */
export function embeddedNow(search = searchAtLoad()): boolean {
  return isEmbedded(search);
}

/**
 * Whether this window keeps its own Chat dock off because the host pane that
 * framed it already owns the conversation column (`?embed=1` without
 * `chat=on`).
 */
export function chatHiddenNow(search = searchAtLoad()): boolean {
  return isEmbeddedChatHidden(search);
}

/**
 * The left dock holds one panel at a time — the main thread or the files —
 * because two 320px panels leave a canvas that is mostly panel. Opening one
 * closes the other, and BOTH choices are remembered together: a stored "open"
 * for a panel that was pushed aside would fight the next reload.
 */

type BuiltinPanel = "main" | "files" | "agents" | "context" | "personas";
type ExtensionPanelKey = `panel:${string}`;
/** A built-in left-dock panel or a canvas-carried panel (`panel:<itemId>`). */
export type Panel = BuiltinPanel | ExtensionPanelKey;

/** The dock key for a canvas-carried panel item (`panel:<itemId>`). */
export function extensionPanelKey(itemId: string): ExtensionPanelKey {
  return `panel:${itemId}`;
}

function extensionPanelItemId(panel: Panel | null): string | null {
  return panel && panel.startsWith("panel:") ? panel.slice("panel:".length) : null;
}

const KEY: Record<BuiltinPanel, (canvasId: string) => string> = {
  main: (canvasId) => `isocan.mainpanel.${canvasId}`,
  files: (canvasId) => `isocan.filespanel.${canvasId}`,
  agents: (canvasId) => `isocan.agentspanel.${canvasId}`,
  context: (canvasId) => `isocan.contextpanel.${canvasId}`,
  personas: (canvasId) => `isocan.personaspanel.${canvasId}`,
};
const EXT_PANEL_KEY = (canvasId: string) => `isocan.extpanel.${canvasId}`;

/**
 * Widen or narrow the rail, and slide the canvas with it.
 *
 * The rail's own edge is the one under the hand, so the canvas has to track
 * it frame for frame — hence no easing here. Every way of changing the width
 * arrives through this one door: the drag, the arrow keys, Home, and the
 * double-click reset. The workbench's own column passes its own `onChange`
 * and is untouched, which is correct: it is a real column that reflows, not
 * a floating rail that borrows a pan.
 */
export function setRailWidth(width: number): void {
  const before = dockStateNow();
  useUiStore.getState().setPanelWidth(width);
  panForDockChange(before);
}

/**
 * Which panel is showing, or null for none.
 *
 * `pan` is false for exactly one caller: the mount restore. A rail that comes
 * back open on load has a viewport that is ALREADY correct — the stored
 * position was stored with the rail open — so panning it would scroll the
 * canvas sideways on every single load, and twice as far on the second one.
 * It is a parameter rather than a check inside here because "is this the
 * first render" is not a thing this function can honestly know.
 *
 * Inside a pane that hides the Chat (`chatHiddenNow`), asking for `"main"`
 * closes the dock instead, and is NOT remembered: nobody chose "closed", and
 * a stored one would outlive the pane — into the person's own tabs, in any
 * browser that does not partition a frame's storage.
 */
export function openPanel(canvasId: string, panel: Panel | null, pan = true, remember = true): void {
  const folded = panel === "main" && chatHiddenNow();
  // The Chat kept as a bar at the bottom (`chatplace.ts`): "open the Chat"
  // means show its messages there, and the dock — whatever it holds — is left
  // exactly as it is. The mount restore (the one caller that does not
  // remember) is not somebody asking: the dock comes back empty and the bar
  // starts minimized.
  if (panel === "main" && !folded && useUiStore.getState().chatAt === "bottom") {
    if (remember) return useUiStore.setState({ chatBarOpen: true });
    panel = null;
  }
  const next = folded ? null : panel;
  const extId = extensionPanelItemId(next);
  if (remember && !folded) {
    for (const which of ["main", "files", "agents", "context", "personas"] as const) {
      try {
        localStorage.setItem(KEY[which](canvasId), next === which ? "open" : "closed");
      } catch {
        // Private mode — the panels still work, they just forget.
      }
    }
    try {
      if (extId) localStorage.setItem(EXT_PANEL_KEY(canvasId), extId);
      else localStorage.removeItem?.(EXT_PANEL_KEY(canvasId));
    } catch {
      // Private mode — the panels still work, they just forget.
    }
  }
  const before = dockStateNow();
  const ui = useUiStore.getState();
  ui.setMainPanelOpen(next === "main");
  ui.setFilesPanelOpen(next === "files");
  ui.setAgentsPanelOpen(next === "agents");
  ui.setContextPanelOpen(next === "context");
  ui.setPersonasPanelOpen(next === "personas");
  ui.setExtensionPanelId(extId);
  ui.setExtensionPanelOpen(extId !== null);
  if (pan) panForDockChange(before, RAIL_PAN_MS);
}

/** What was showing last time, if anything was ever chosen here. */
export function storedPanel(canvasId: string): Panel | null | undefined {
  try {
    if (localStorage.getItem(KEY.main(canvasId)) === "open") return "main";
    if (localStorage.getItem(KEY.files(canvasId)) === "open") return "files";
    if (localStorage.getItem(KEY.agents(canvasId)) === "open") return "agents";
    if (localStorage.getItem(KEY.context(canvasId)) === "open") return "context";
    if (localStorage.getItem(KEY.personas(canvasId)) === "open") return "personas";
    const ext = localStorage.getItem(EXT_PANEL_KEY(canvasId));
    if (ext) return extensionPanelKey(ext);
    return localStorage.getItem(KEY.main(canvasId)) === null ? undefined : null;
  } catch {
    return undefined;
  }
}
