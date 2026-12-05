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

import "./AgentDock.css";
import { useMemo, useState, type CSSProperties } from "react";
import { roster, type Actor } from "@isocan/core";
import { describeGcertStatus, type GcertStatusInput } from "@isocan/core/failures";

/** Row shape returned by `@isocan/core`'s `roster()`. */
export type AgentDockRow = ReturnType<typeof roster>[number];
import { useCanvasStore } from "../../stores/canvasStore.ts";
import {
  agentDockSideFor,
  usePanelGeometry,
  usePromptDockPreference,
  type PromptDock,
} from "./usePanelGeometry.ts";

/** Accordion section keys inside `AgentDock` (OS1 ADR 0256). */
export type AgentDockSection = "notifications" | "agents" | null;

/** LocalStorage key persisting `AgentDock` custom pointer-dragged geometry. */
export const AGENT_DOCK_GEOMETRY_KEY = "isocan.shell.agentDockGeometry.v1";

export interface AgentDockNotification {
  id: string;
  title: string;
  detail?: string;
  unread?: boolean;
}

export interface AgentDockProps {
  canvasId: string;
  actor: Actor;
  /** Optional canvas title override (defaults to `canvasStore.record.title`). */
  orientationTitle?: string;
  /** Initial open accordion section (`'notifications' | 'agents' | null`). */
  initialSection?: AgentDockSection;
  /** Optional prompt dock override; otherwise follows shared `PromptDock` preference. */
  promptDock?: PromptDock;
  /** Optional roster rows override (defaults to core `roster()`). */
  rows?: readonly AgentDockRow[];
  /** Optional notifications list shown in the Notifications accordion. */
  notifications?: readonly AgentDockNotification[];
  /** Called when a notification row is activated. */
  onSelectNotification?: (id: string) => void;
  /** Called when an agent row is activated (e.g. follow/focus). */
  onSelectAgent?: (actorId: string) => void;
  /** Optional corp-auth (`gcert`) health for `<2h` warnings & offline recovery popover (OS1 `fa11a206`). */
  gcertStatus?: GcertStatusInput;
  /** Callback triggered by "Check connection" inside the recovery popover. */
  onCheckConnection?: () => void;
  /** Hide the dock completely when idle (no agents, no notifications, no auth warning, no open section; OS1 ADR 0350 Q2). Defaults to `true`. */
  hideWhenIdle?: boolean;
  /** Force the dock visible even when idle (e.g. opened via toggle shortcut). */
  forceOpen?: boolean;
}

/** Pure idle predicate for `AgentDock` (OS1 ADR 0350 Q2). */
export function isAgentDockIdle(input: {
  rowCount: number;
  notificationCount: number;
  hasAuthWarning: boolean;
  openSection: AgentDockSection;
}): boolean {
  return (
    input.rowCount === 0 &&
    input.notificationCount === 0 &&
    !input.hasAuthWarning &&
    input.openSection === null
  );
}

/**
 * Single top-right Stitch anchor stacking an orientation header, notifications
 * section, and live agent roster accordion (`openSection: 'notifications' | 'agents' | null`),
 * docking opposite a side-docked prompt bar with pointer-captured geometry
 * persistence (OS1 ADR 0256).
 */
export function AgentDock(props: AgentDockProps) {
  const {
    actor,
    initialSection = null,
    rows: rowsOverride,
    notifications = [],
    gcertStatus,
    hideWhenIdle = true,
    forceOpen = false,
  } = props;
  const authHealth = useMemo(
    () => (gcertStatus ? describeGcertStatus(gcertStatus) : null),
    [gcertStatus],
  );
  const hasAuthWarning = Boolean(authHealth && authHealth.level !== "ok");
  const hasOtherSessions = useCanvasStore((s) =>
    rowsOverride ? false : s.sessions.some((x) => x.actor.id !== actor.id),
  );
  const hasRows = rowsOverride ? rowsOverride.length > 0 : hasOtherSessions;

  if (
    hideWhenIdle &&
    !forceOpen &&
    isAgentDockIdle({
      rowCount: hasRows ? 1 : 0,
      notificationCount: notifications.length,
      hasAuthWarning,
      openSection: initialSection,
    })
  ) {
    return null;
  }

  return <AgentDockBody {...props} authHealth={authHealth} />;
}

function AgentDockBody({
  actor,
  orientationTitle,
  initialSection = null,
  promptDock: promptDockOverride,
  rows: rowsOverride,
  notifications = [],
  onSelectNotification,
  onSelectAgent,
  authHealth,
  onCheckConnection,
  hideWhenIdle = true,
  forceOpen = false,
}: AgentDockProps & { authHealth: ReturnType<typeof describeGcertStatus> | null }) {
  const [storedPromptDock] = usePromptDockPreference();
  const promptDock = promptDockOverride ?? storedPromptDock;
  const dockSide = agentDockSideFor(promptDock);

  const [openSection, setOpenSection] = useState<AgentDockSection>(initialSection);
  const [authRecoveryOpen, setAuthRecoveryOpen] = useState(false);
  const record = useCanvasStore((s) => s.record);
  const canvas = useCanvasStore((s) => s.canvas);
  const sessions = useCanvasStore((s) => s.sessions);

  const rows = useMemo<readonly AgentDockRow[]>(() => {
    if (rowsOverride) return rowsOverride;
    return roster(sessions, canvas, Date.now()).filter(
      (row) => row.actorId !== actor.id,
    );
  }, [rowsOverride, sessions, canvas, actor.id]);

  const panel = usePanelGeometry({
    storageKey: AGENT_DOCK_GEOMETRY_KEY,
    defaults: { x: 960, y: 64, width: 300, height: 320 },
    minWidth: 240,
    maxWidth: 480,
    minHeight: 140,
    maxHeight: 680,
  });

  const title = orientationTitle ?? record?.title ?? "Canvas";
  const workingCount = rows.filter((r) => r.state === "working").length;
  const unreadCount = notifications.filter((n) => n.unread !== false).length;
  const hasAuthWarning = Boolean(authHealth && authHealth.level !== "ok");

  if (
    hideWhenIdle &&
    !forceOpen &&
    isAgentDockIdle({
      rowCount: rows.length,
      notificationCount: notifications.length,
      hasAuthWarning,
      openSection,
    })
  ) {
    return null;
  }

  function toggleSection(section: Exclude<AgentDockSection, null>): void {
    setOpenSection((prev) => (prev === section ? null : section));
  }

  const customStyle: CSSProperties | undefined = panel.customized
    ? {
        left: panel.geometry.x,
        top: panel.geometry.y,
        width: panel.geometry.width,
        maxHeight: panel.geometry.height,
      }
    : undefined;

  return (
    <aside
      className="shell-agent-dock"
      aria-label="Agent dock"
      data-side={dockSide}
      data-open-section={openSection ?? "none"}
      data-custom-geometry={panel.customized ? "true" : "false"}
      style={customStyle}
    >
      <header
        className="shell-agent-dock-header"
        onPointerDown={panel.onDragPointerDown}
        title="Drag to reposition dock"
      >
        <div className="shell-agent-dock-orient">
          <span className="shell-agent-dock-title">{title}</span>
          <span className="shell-agent-dock-sub">
            {workingCount > 0
              ? `${workingCount} working · ${rows.length} agent${rows.length === 1 ? "" : "s"}`
              : `${rows.length} agent${rows.length === 1 ? "" : "s"} on canvas`}
          </span>
        </div>
        <div className="shell-agent-dock-actions">
          {panel.customized && (
            <button
              type="button"
              className="shell-agent-dock-reset"
              aria-label="Reset dock position"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={panel.reset}
            >
              Reset
            </button>
          )}
        </div>
      </header>

      {authHealth && authHealth.level !== "ok" && (
        <div className="shell-agent-dock-section" aria-label="Corp authentication status">
          <button
            type="button"
            className="shell-agent-dock-trigger shell-auth-pill"
            data-level={authHealth.level}
            aria-expanded={authRecoveryOpen}
            onClick={() => setAuthRecoveryOpen((prev) => !prev)}
          >
            <span>{authHealth.headline}</span>
            <span aria-hidden="true">{authRecoveryOpen ? "▾" : "▸"}</span>
          </button>
          {authRecoveryOpen && (
            <div className="shell-agent-dock-body shell-auth-popover" role="dialog" aria-label="Corp authentication recovery">
              <p className="shell-auth-detail">{authHealth.detail}</p>
              <div className="shell-auth-cmd-row">
                <code>{authHealth.command}</code>
                {onCheckConnection && (
                  <button type="button" className="btn primary" onClick={onCheckConnection}>
                    Check connection
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <section className="shell-agent-dock-section" aria-label="Notifications">
        <button
          type="button"
          className="shell-agent-dock-trigger"
          aria-expanded={openSection === "notifications"}
          onClick={() => toggleSection("notifications")}
        >
          <span>{openSection === "notifications" ? "▾" : "▸"} Notifications</span>
          <span className="shell-agent-dock-badge">{unreadCount}</span>
        </button>
        {openSection === "notifications" && (
          <div className="shell-agent-dock-body" data-section="notifications">
            {notifications.length === 0 ? (
              <p className="shell-agent-dock-empty">Nothing waiting on you right now.</p>
            ) : (
              notifications.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  className="shell-agent-dock-row"
                  onClick={() => onSelectNotification?.(note.id)}
                >
                  <span className="shell-agent-dock-row-main">
                    <span className="shell-agent-dock-row-name">{note.title}</span>
                    {note.detail && <span className="shell-agent-dock-row-meta">{note.detail}</span>}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      <section className="shell-agent-dock-section" aria-label="Agent roster">
        <button
          type="button"
          className="shell-agent-dock-trigger"
          aria-expanded={openSection === "agents"}
          onClick={() => toggleSection("agents")}
        >
          <span>{openSection === "agents" ? "▾" : "▸"} Agents</span>
          <span className="shell-agent-dock-badge">{rows.length}</span>
        </button>
        {openSection === "agents" && (
          <div className="shell-agent-dock-body" data-section="agents">
            {rows.length === 0 ? (
              <p className="shell-agent-dock-empty">No agents parked on this canvas yet.</p>
            ) : (
              rows.map((row) => (
                <button
                  key={row.actorId}
                  type="button"
                  className="shell-agent-dock-row"
                  onClick={() => onSelectAgent?.(row.actorId)}
                >
                  <span className="shell-agent-dock-row-main">
                    <span className="shell-agent-dock-row-name">{row.name}</span>
                    {row.primary?.status && (
                      <span className="shell-agent-dock-row-meta">{row.primary.status}</span>
                    )}
                  </span>
                  <span className="shell-agent-dock-state" data-state={row.state}>
                    {row.state}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      <div
        className="shell-agent-dock-resizer"
        aria-hidden="true"
        onPointerDown={panel.onResizePointerDown}
      />
    </aside>
  );
}

export default AgentDock;
