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

import { DesignRepairClientError } from "./design-repair-capability.ts";
import { supportsDesignRepairs } from "@isocan/core";
import { DesignDecisionClientError, designDecisionOperation } from "./design-decision-capability.ts";
import { supportsDesignDecisions } from "@isocan/core";
import { textAttention } from "@isocan/core";
import type { IncomingMessage, Server } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import type { Actor, Capability, ClientMessage, PresenceSession, RcPolicy, ServerMessage } from "@isocan/core";
import {
  CLIENT_FEATURES_PARAM,
  supportsCanvasGroups,
  atLeast,
  narrowed,
  newId,
  ownerOf,
  staleClientRefusal,
  WS_BAD_ORIGIN,
  WS_NO_BADGE,
  WS_BEHIND,
  WS_NO_CANVAS,
  WS_NOT_ADMITTED,
  WS_STALE_CLIENT,
  WS_CLOSE_REASON_BYTES,
  WITHDRAWN,
  TAKEN_DOWN,
  ENDED,
  REFUSED,
} from "@isocan/core";
import { Engine, CanvasNotFoundError } from "./engine.ts";
import { CanvasGroupsClientError, groupOperation, requireGroupClient } from "./canvas-groups.ts";
import { QuestionnaireClientError, questionnaireOperation, requireQuestionnaireClient } from "./questionnaire-capability.ts";
import { supportsQuestionnaires } from "@isocan/core";
import { supportsDesignRequests } from "@isocan/core";
import { DesignRequestClientError, designRequestOperation } from "./design-request-capability.ts";
import type { Desk } from "./desk.ts";
import { admissionIn, admittingGrant, heldCapability, heldRung } from "./grants.ts";
import { ensureProxyAttestation, resolveProxyPrincipal, type ProxyAuthConfig } from "./attest.ts";
import {
  isSecureRequest,
  originAllowed,
  presentedBadge,
  resolveBadge,
  resolveEnded,
} from "./badges.ts";
import { isContentRequest } from "./content.ts";
import { PresenceHub } from "./presence.ts";
import { type RcHolds, rcPoliciesOf } from "./rc-holds.ts";
import type { SweepHub } from "./sweep.ts";
import type { Refusals } from "./takedowns.ts";

/**
 * Per-canvas rooms. Server→client: snapshot on connect, op-applied per
 * mutation, presence rosters. Client→server (web only): presence updates —
 * the tab's clientId doubles as its presence session id.
 */
/** Returns a closer that terminates all live sockets — upgraded connections
 * are hijacked from the HTTP server, so Fastify's forceCloseConnections
 * cannot reach them and shutdown would hang otherwise. */
interface WebSocketOptions {
  /** The beat interval. 25 s in production (see `beatMs` below); a test that
   * has to see two beats sets it low rather than waiting a minute. */
  heartbeatMs?: number;
  /** Which build of the home this is — Cloud Run's revision, else the commit
   * — stamped on the hello and the heartbeat so a client can tell which
   * instance it is talking to (#85). Absent means "do not say". */
  revision?: string;
  /**
   * The sweep's outcomes, per badge (roles design, "Reaching an open
   * socket"). Subscribed to once, like `engine.onEvent`: a re-rooted badge's
   * sockets on the canvas are sent `standing`, an expelled badge's are
   * closed with `WS_NOT_ADMITTED` and the reason `withdrawn`. Absent means
   * nothing reaches an open socket, which is every test that attaches
   * sockets without a daemon.
   */
  sweeps?: SweepHub;
  /**
   * **The hosted content origin's host** (`ISOCAN_CONTENT_HOST`), or absent
   * on every shape that has none.
   *
   * A socket upgrade never passes through Fastify's hooks — it is hijacked
   * off the raw server — so the door hook's "this Host gets blob bytes and
   * nothing else" does not cover it, and invariant 4 would have a hole in
   * exactly the place nobody looks. A browser could not use it (no cookie
   * travels to that origin), but a bearer holder could, and "the content
   * origin answers nothing but blobs" must be true of every listener on it,
   * not of the routed half.
   */
  contentHost?: string | null;
  /**
   * **Where the room map lets itself be counted** (operator phase 1).
   *
   * `isocan operator show` prints how many sockets are open on a canvas right
   * now, and the rooms below are the only place that is known: presence
   * undercounts, because a socket below `read` never registers a face
   * (`atLeast(capability, "read")` further down), and a viewer watching a
   * canvas is exactly the kind of connection an abuse report is about.
   *
   * A census handed IN rather than a count handed out, because
   * `attachWebSockets` returns its closer and nothing else — one seam instead
   * of a second return value every existing caller would have to unpack.
   * Absent in every test that attaches sockets without a daemon, and then the
   * number is simply not available rather than wrong.
   */
  census?: SocketCensus;
  /**
   * **What this home refuses at the door** — takedowns (operator phase 2) and
   * home-scope refusals (operator phase 6), one registry read on every
   * upgrade. A socket on a canvas this home took down is closed `taken-down`,
   * and one from a badge that proved a refused address `refused`, both before
   * the door's admission check — a member is admitted and would short-circuit
   * past it. Absent in a test that attaches sockets without a daemon, and then
   * nothing is down and nobody is refused, which is that test's truth.
   */
  refusals?: Refusals;
  /** Trusted reverse-proxy identity header configuration (`ISOCAN_PROXY_EMAIL_HEADER`). */
  proxyAuth?: ProxyAuthConfig | null;
}

/**
 * **How many sockets are open on one canvas, at THIS instance.**
 *
 * The bound is stated rather than hidden: the hub is in-process, so a home
 * running two revisions during a rollout counts only the half that answered
 * the request — the same bound the sweep lives with (design, "What it
 * reaches"). A number that quietly meant "some of them" would be worse than
 * one the verb labels honestly, which is why the CLI prints it as *open here*.
 */
export class SocketCensus {
  private read: ((canvasId: string) => number) | null = null;
  private end: ((canvasId: string, code: number, reason: string) => number) | null = null;

  /** Registered once, by the socket layer, over its own room map. */
  servedBy(read: (canvasId: string) => number): void {
    this.read = read;
  }

  /** Open sockets on that canvas, or 0 when no socket layer is attached. */
  open(canvasId: string): number {
    return this.read?.(canvasId) ?? 0;
  }

  /**
   * **Registered beside `servedBy`, by the same socket layer** (operator phase
   * 2). It is the second thing the routes may do to a room, and it is here
   * rather than on a second seam because a second seam is a second thing
   * `daemon.ts` has to wire and a second thing a caller can find unwired.
   *
   * A census that can only count was the right shape while the only reader was
   * `isocan operator show`. A takedown is the first ACT a route performs on a
   * room, and it cannot be done through `engine.onEvent` the way a delete is:
   * a delete is an op and rides the log, and an operator act is deliberately
   * neither (design, "Not an op").
   */
  closedBy(end: (canvasId: string, code: number, reason: string) => number): void {
    this.end = end;
  }

  /**
   * **Close every socket on that canvas, and say how many** — the count the
   * takedown verb prints as *two tabs closed* (journey 3 step 2).
   *
   * The reason travels, which is the whole point of this method existing
   * rather than the room being closed the way a delete closes it: a delete
   * closes with no code at all and tells the client through the
   * `canvas-deleted` MESSAGE that arrived a line earlier, and that message
   * means *forget your copy*. A linked daemon must not forget its copy, so a
   * takedown must never reach a client as a delete — it reaches it as
   * `WS_NOT_ADMITTED` with `taken-down`, the shape every client here already
   * reads for `withdrawn`.
   */
  close(canvasId: string, code: number, reason: string): number {
    return this.end?.(canvasId, code, reason) ?? 0;
  }
}

/**
 * One socket in a room: whose it is, and what it may do. The room is a map
 * from socket to this — "a canvas's sockets, each knowing whose it is" — and
 * that is the whole index a rung change needs to find its person.
 */
interface Member {
  groupCapable: boolean;
  questionnaireCapable: boolean;
  designRequestCapable: boolean;
  designDecisionCapable: boolean;
  designRepairCapable: boolean;
  badgeId: string;
  /** Tell this connection its rung changed. */
  standing: (capability: Capability) => void;
}

export function attachWebSockets(
  server: Server,
  engine: Engine,
  desk: Desk,
  presence: PresenceHub,
  rc?: RcHolds,
  options: WebSocketOptions = {},
): () => void {
  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, Map<WebSocket, Member>>();
  // The one reader of the room map from outside this closure, and it can only
  // count — see `SocketCensus`.
  options.census?.servedBy((canvasId) => rooms.get(canvasId)?.size ?? 0);
  /**
   * **And the one act: close a room, with a reason** (operator phase 2). The
   * room is dropped as the delete path drops it, so a socket that arrives
   * between this and the next dial builds a fresh one and meets the door —
   * which now refuses it, because the canvas is taken down.
   */
  options.census?.closedBy((canvasId, code, reason) => {
    const room = rooms.get(canvasId);
    if (!room) return 0;
    let closed = 0;
    for (const socket of room.keys()) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      socket.close(code, reason);
      closed += 1;
    }
    rooms.delete(canvasId);
    return closed;
  });
  const revision = options.revision !== undefined ? { revision: options.revision } : {};

  /**
   * **The beat, and the reaping.**
   *
   * Two different jobs that happen on the same timer, for two different dead
   * sockets.
   *
   * `heartbeat` is for the CLIENT: a browser cannot see protocol pings or
   * pongs, so the only way a tab can tell a live-but-quiet connection from a
   * dead one is an ordinary message arriving on a schedule. Without it a
   * socket that died without a close frame — a lid closing, a wifi-to-cellular
   * hop, a proxy reaping an idle connection — leaves the tab reporting itself
   * live forever, showing a canvas that stopped updating. Reported exactly
   * that way: "nothing happened, I reloaded, and the agent had been working".
   *
   * `ping`/`isAlive` is for the SERVER, and is the mirror image: a room that
   * keeps a socket nobody is on the other end of goes on broadcasting into it
   * and holds a presence face up for somebody who left. `ws` answers pings
   * automatically at protocol level, so a client that is genuinely there stays
   * marked alive without doing anything, and a client that is not gets
   * terminated on the next sweep — which fires the same `close` handler a
   * clean disconnect does, so presence and rooms clean up by the existing
   * path rather than a second one.
   *
   * 25 seconds because the shortest idle timeout worth surviving in front of
   * this is a proxy's 30, and a beat that only just fits inside one is a beat
   * that is sometimes late.
   */
  const alive = new WeakSet<WebSocket>();
  const beatMs = options.heartbeatMs ?? 25_000;
  const bareBeat = JSON.stringify({ type: "heartbeat", ...revision } satisfies ServerMessage);
  /**
   * **The beat says how far the canvas has got** (#85), and where that number
   * comes from is the fix.
   *
   * It is read from the STORE, never counted along the broadcast path and —
   * since the root cause was found — never from the engine's cache either.
   * The failure it exists to catch is broadcasts stopping while the socket
   * stays up, and the shape that actually happened was a rollout: this
   * instance draining, holding every socket opened before the new revision
   * took the traffic, with a cache nothing would ever invalidate because
   * nothing wrote through it. A tip from that cache agreed with the frozen
   * tab. The store is what the other instance writes to. One small read per
   * room per beat.
   *
   * And when the read says this instance is behind, the engine drops its
   * cache and `onBehind` below hangs up on the room, so the tab is not the
   * one that has to notice.
   */
  const beat = async (): Promise<void> => {
    const beaten = new Set<WebSocket>();
    for (const [canvasId, room] of rooms) {
      const open = [...room.keys()].filter((s) => s.readyState === WebSocket.OPEN);
      if (open.length === 0) continue;
      const tip = await engine.tipSeq(canvasId);
      const payload =
        tip === null
          ? bareBeat
          : JSON.stringify({ type: "heartbeat", canvasId, tip, ...revision } satisfies ServerMessage);
      for (const socket of open) {
        socket.send(payload);
        beaten.add(socket);
      }
    }
    // A socket that has not joined a room yet still needs proof of life; it
    // has no canvas to be behind on, so it gets the beat without a tip.
    for (const socket of wss.clients) {
      if (beaten.has(socket) || socket.readyState !== WebSocket.OPEN) continue;
      socket.send(bareBeat);
    }
  };
  const beating = setInterval(() => {
    for (const socket of wss.clients) {
      if (!alive.has(socket)) {
        // Missed the whole window: no pong since the last sweep. Terminate
        // rather than close — a half-open socket will not answer a handshake
        // either, and `close()` on one waits for a reply that never comes.
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      if (socket.readyState !== WebSocket.OPEN) continue;
      socket.ping();
    }
    // Beats are async now (the tip is a read), so they are sent after the
    // reaping rather than inside it. A beat that cannot be produced is
    // skipped rather than thrown: the socket is fine, and a heartbeat that
    // raised would take down the one mechanism meant to be steady.
    void beat().catch(() => {});
  }, beatMs);
  // Never hold the process open for a heartbeat: a daemon whose last tab
  // closed should still exit.
  beating.unref?.();

  function broadcast(canvasId: string, message: ServerMessage): void {
    const room = rooms.get(canvasId);
    if (!room) return;
    const payload = JSON.stringify(message);
    for (const [socket, member] of room) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      // Cutover also reaches clients which connected before the feature
      // existed. Never send the first unknown operation before closing.
      if (!member.groupCapable && message.type === "op-applied" && groupOperation(message.entry.envelope.op)) {
        socket.close(WS_STALE_CLIENT, "Canvas groups require an updated isocan client");
        continue;
      }
      if (!member.questionnaireCapable && message.type === "op-applied" && (questionnaireOperation(message.entry.envelope.op) || message.entry.inverse && questionnaireOperation(message.entry.inverse))) {
        socket.close(WS_STALE_CLIENT, "Typed questionnaires require an updated isocan client");
        continue;
      }
      if (!member.designRepairCapable && message.type === "op-applied" && (message.entry.envelope.op.type === "design.repair" || message.entry.inverse?.type === "design.repair")) {
        socket.close(WS_STALE_CLIENT, new DesignRepairClientError().message); continue;
      }
      if (!member.designDecisionCapable && message.type === "op-applied" && (designDecisionOperation(message.entry.envelope.op) || message.entry.inverse && designDecisionOperation(message.entry.inverse))) {
        socket.close(WS_STALE_CLIENT, "This canvas now uses design decisions; update isocan."); continue;
      }
      if (!member.designRequestCapable && message.type === "op-applied" && (designRequestOperation(message.entry.envelope.op) || message.entry.inverse && designRequestOperation(message.entry.inverse))) {
        socket.close(WS_STALE_CLIENT, "Design requests require an updated isocan client");
        continue;
      }
      socket.send(payload);
    }
  }

  /**
   * **A change reaches the room** (roles design, "Reaching an open socket";
   * journey 2 step 1, journey 3 step 2). The sweep says what it did to each
   * badge; this finds that badge's sockets on the canvas — and only those —
   * and tells them. Raised or lowered: `standing`, and the page re-picks its
   * surface without a reload. Expelled: closed with the code the door uses
   * and the one word that makes it a different sentence, because the person
   * was inside.
   */
  options.sweeps?.on((canvasId, badgeId, outcome) => {
    const room = rooms.get(canvasId);
    if (!room) return;
    for (const [socket, member] of room) {
      if (member.badgeId !== badgeId) continue;
      if (outcome.outcome === "expelled") {
        if (socket.readyState === WebSocket.OPEN) socket.close(WS_NOT_ADMITTED, WITHDRAWN);
      } else {
        member.standing(outcome.capability);
      }
    }
  });

  /**
   * **The dead badge's own sockets, in every room** (operator phase 4; design,
   * "End a badge": *a kill is an outcome the sweep hub reports, so `ws.ts`
   * closes the dead badge's sockets with a reason*).
   *
   * The sweep above never reaches them: it reports the badges `badgesIn`
   * still returns, and a killed badge is out of every query by construction.
   * So until this listener a stolen laptop's tab stayed open and kept
   * receiving every broadcast after the phone had ended it. Closed with
   * `ended` — not `withdrawn`, because nobody removed this person from a
   * canvas, and the tab reads the difference — and counted, for the verb.
   */
  options.sweeps?.onEnded((badgeId) => {
    let sockets = 0;
    for (const room of rooms.values()) {
      for (const [socket, member] of room) {
        if (member.badgeId !== badgeId) continue;
        if (socket.readyState !== WebSocket.OPEN) continue;
        socket.close(WS_NOT_ADMITTED, ENDED);
        sockets += 1;
      }
    }
    return { sockets };
  });

  /**
   * **The instance hangs up on a room it has fallen behind on** (#85). Every
   * client redials — the tab and the replica daemons alike — through the load
   * balancer, which routes to the current instance; one that lands back here
   * is answered from the store, because the engine dropped the cache before
   * telling us. `WS_BEHIND` rather than a plain close so the client knows to
   * dial again at once rather than backing off from a failure it did not
   * cause.
   */
  engine.onBehind((canvasId) => {
    const room = rooms.get(canvasId);
    if (!room) return;
    for (const socket of room.keys()) {
      if (socket.readyState === WebSocket.OPEN) socket.close(WS_BEHIND, "behind the store — redial");
    }
  });

  engine.onEvent((canvasId, message) => {
    broadcast(canvasId, message);
    if (message.type === "canvas-deleted") {
      const room = rooms.get(canvasId);
      if (room) {
        for (const socket of room.keys()) socket.close();
        rooms.delete(canvasId);
      }
    }
  });

  // Coalesce roster broadcasts — cursor streams would otherwise flood.
  const pendingRoster = new Map<string, ReturnType<typeof setTimeout>>();
  /**
   * **A roster that cannot be read is skipped, and said once** (cleanup phase
   * 1, TS-2). The reads are the store's, so a store having a bad minute used
   * to reject out of a timer nothing was waiting on — and Node 24 ends the
   * process on that. The next presence change asks again; the line goes out
   * on the first failure and not again until one succeeds, because at cursor
   * rate a line per failure would bury everything else on stderr.
   */
  let rosterFailing = false;
  const scheduleRoster = (canvasId: string) => {
    if (pendingRoster.has(canvasId)) return;
    pendingRoster.set(
      canvasId,
      setTimeout(() => {
        pendingRoster.delete(canvasId);
        void Promise.all([
          engine.actorColors(),
          engine.actorNames(),
          engine.actorJoins(),
          engine.resolveSessions(presence.roster(canvasId)),
        ]).then(
          ([colors, names, joined, sessions]) => {
            rosterFailing = false;
            broadcast(canvasId, {
              type: "presence-roster",
              sessions,
              colors,
              names,
              joined,
            });
          },
          (err: unknown) => {
            if (rosterFailing) return;
            rosterFailing = true;
            console.error(`[isocan] could not build the presence roster for ${canvasId}; skipped until one can be:`, err);
          },
        );
      }, 40),
    );
  };

  // A chosen color repaints faces, cursors, pins, and outlines, and a new
  // name re-letters everything that actor ever said. Both belong to the
  // actor, not to one room — but not to every room either: this used to
  // repaint every open canvas on the home, which on a multi-tenant home is a
  // stranger's identity arriving in your room (mechanism 10). It now reaches
  // exactly the rooms where that actor appears — by history as well as by
  // presence, because a rename has to reach the comments they wrote before
  // it. On a solo home every room is one of theirs, so nothing changes.
  engine.onColors((_colors, actorId) => {
    void engine
      .appearances(actorId, [...rooms.keys()])
      .then((canvasIds) => {
        for (const canvasId of canvasIds) scheduleRoster(canvasId);
      })
      .catch(() => {});
  });
  presence.onChange((canvasId) => scheduleRoster(canvasId));

  /**
   * The upgrade carries the badge like every other request. A browser CANNOT
   * set headers on a WebSocket handshake at all, so the cookie is its only
   * carrier here — which is the other reason that cookie is `Path=/`. CLIs and
   * daemons set `Authorization`.
   *
   * The Origin check matters more here than anywhere: browsers do not enforce
   * CORS on WebSockets, so this is the one case the same-origin machinery does
   * not cover on its own.
   *
   * Refusal upgrades first and then closes with a code, rather than writing a
   * raw `HTTP/1.1 401`: it matches this file's existing 4400/4404/4500
   * convention, and the web client's reconnect loop can read it and go to the
   * door.
   */
  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/ws") return; // let other handlers (e.g. Vite HMR proxy) pass
    /**
     * The content origin has no socket, for the reason it has no API: it
     * holds nothing and answers "these bytes, or no". See `contentHost`
     * above for why this line exists here rather than in the door hook.
     *
     * Destroyed rather than upgraded-and-closed: the 4400-family close codes
     * are answers to a client of THIS home's socket, and there is no such
     * client on that origin to read one.
     */
    const host = Array.isArray(request.headers.host) ? request.headers.host[0] : request.headers.host;
    if (isContentRequest(host, options.contentHost ?? null)) {
      socket.destroy();
      return;
    }
    const canvasId = url.searchParams.get("canvasId");
    const since = parseCursor(url.searchParams.get("since"));
    /**
     * **`?projectId=` is a client older than this home** (phase 13.5), and it
     * is worth its own close code rather than the 4400 it would otherwise
     * get: "canvasId query parameter required" is true and useless to somebody
     * whose client believes it sent one.
     *
     * The socket carries the SHORT sentence — a close reason is capped at 123
     * bytes by the protocol and a longer one throws — but it names the same
     * cause and the same command as the HTTP body does, from the same place.
     */
    const stale = staleClientRefusal(url.searchParams);
    /**
     * **Nothing in here may reject into the void** (cleanup phase 1, TS-2).
     * Admission reads the desk and the store, either can fail — a Firestore
     * `UNAVAILABLE`, a desk mid-restart — and this promise is one nobody
     * awaits, so on Node 24 a rejection here was the whole instance going
     * down for one connection's bad luck. A failed admission is answered the
     * way `handleConnection` answers a failed snapshot: upgraded and closed
     * 4500, with the words, and the words on stderr too.
     */
    void (async () => {
      let badge: Awaited<ReturnType<typeof admitted>>;
      try {
        badge = stale
          ? { code: WS_STALE_CLIENT, reason: stale.closeReason }
          : await admitted(request, canvasId);
      } catch (err) {
        console.error(`[isocan] could not admit a socket for ${canvasId ?? "no canvas"}:`, err);
        badge = { code: 4500, reason: closeReason(String(err)) };
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        if ("code" in badge) {
          ws.on("error", () => {});
          ws.close(badge.code, badge.reason);
          return;
        }
        handleConnection(ws, canvasId, badge.badgeId, since, badge.bearer, badge.capability, url.searchParams.get(CLIENT_FEATURES_PARAM)).catch((err: unknown) => {
          console.error(`[isocan] a socket on ${canvasId} failed and was dropped:`, err);
          ws.terminate();
        });
      });
    })().catch((err: unknown) => {
      // The handshake itself threw. There is no socket to close with a code
      // yet, so the connection is dropped — and said.
      console.error(`[isocan] a socket upgrade for ${canvasId ?? "no canvas"} failed:`, err);
      socket.destroy();
    });
  });

  /**
   * The upgrade's own door check, plus mechanism 5's `canvasId ∈
   * admissions`: a socket is a canvas-scoped route that happens to stay
   * open, so it asks the door's test exactly like the HTTP routes do — the
   * same test, from `grants.ts`, because two copies of a policy is two
   * policies.
   *
   * The refusal is a close code rather than a status: this file's
   * 4400/4401/4404/4500 convention, and `WS_NOT_ADMITTED` is 4402 because
   * `WS_BAD_ORIGIN` already holds 4403. A reconnect loop that cannot tell
   * "your origin is wrong" from "you are not admitted here" is a reconnect
   * loop that retries the one it cannot fix.
   *
   * A canvas this daemon does not hold falls THROUGH the door rather than
   * being refused by it, exactly as in `http.ts`: `handleConnection` closes
   * 4404 a moment later, which is the true answer and the one `HomeLink`
   * already knows how to stop dialling on.
   */
  async function admitted(
    request: IncomingMessage,
    canvasId: string | null,
  ): Promise<
    | { badgeId: string; bearer: boolean; capability: Capability }
    | { code: number; reason: string }
  > {
    const presented = presentedBadge(request.headers);
    if (presented?.carrier !== "bearer") {
      const secure = isSecureRequest(
        request.headers,
        Boolean((request.socket as { encrypted?: boolean }).encrypted),
      );
      const address = server.address();
      const loopback =
        !!address &&
        typeof address !== "string" &&
        (address.address === "127.0.0.1" || address.address === "::1");
      const origin = Array.isArray(request.headers.origin)
        ? request.headers.origin[0]
        : request.headers.origin;
      if (!originAllowed(origin, { host: request.headers.host, secure }, { loopback })) {
        return { code: WS_BAD_ORIGIN, reason: "origin" };
      }
    }
    let badge = await resolveBadge(desk, presented);
    if (!badge && !presented) {
      const proxyResolved = await resolveProxyPrincipal(
        desk,
        engine,
        request.headers,
        options.proxyAuth ?? null,
      );
      if (proxyResolved?.kind === "ended") return { code: WS_NOT_ADMITTED, reason: ENDED };
      if (proxyResolved?.kind === "badge") badge = proxyResolved.badge;
    }
    if (!badge) {
      /**
       * **A dead badge dialling again is told so** (operator phase 4), not sent
       * to the door. `WS_NO_BADGE` means *get one*, and a tab hearing it knocks
       * and redials at once — which for an ended badge would quietly reopen
       * the canvas as a stranger under a page that a second ago said whose
       * surface this was. The same word the room closed it with, so the tab
       * that redialled reads the same sentence the tab that was closed does.
       */
      if (await resolveEnded(desk, presented)) return { code: WS_NOT_ADMITTED, reason: ENDED };
      return { code: WS_NO_BADGE, reason: "badge required" };
    }
    badge = await ensureProxyAttestation(desk, badge, request.headers, options.proxyAuth ?? null);
    await desk.touch(badge.badgeId, new Date().toISOString());
    /**
     * **Taken down: refused here, before the door, with its own reason**
     * (operator phase 2).
     *
     * Before the door and not inside it, because a badge that IS admitted
     * would otherwise short-circuit straight past and open a socket on a
     * canvas this home has stopped serving — and the people this matters most
     * for are the members, who are all admitted.
     *
     * `WS_NOT_ADMITTED` with `taken-down`, and **never a bare close**, which
     * is what a delete does. The reason is what makes a linked daemon keep its
     * copy: `home-link.ts` erases on `canvas-deleted` and keeps on a 4402, so
     * the difference between a takedown and a delete reaching a laptop is this
     * one string. The sentence does not fit in a close frame — 123 bytes,
     * which throws rather than truncating — so the word travels here and the
     * sentence is fetched by whoever wants to render it.
     */
    if (canvasId && options.refusals?.has(canvasId)) {
      return { code: WS_NOT_ADMITTED, reason: TAKEN_DOWN };
    }
    /**
     * **A badge that proved a refused address is turned away here** (operator
     * phase 6), with `refused` and before the door — a refused member is
     * admitted, and the whole point is that this home will not admit them.
     * The word travels on the close; the sentence is read off the 403 the
     * next HTTP request gets, the same way `taken-down` and `ended` are.
     */
    if (options.refusals?.refusingAttestation(badge.attestations ?? [])) {
      return { code: WS_NOT_ADMITTED, reason: REFUSED };
    }
    let capability: Capability = "edit";
    if (canvasId) {
      // The snapshot first, for the creator's floor: a canvas that is not
      // here at all falls through to `handleConnection`, which closes 4404.
      // A replica dialling a canvas its home has deleted takes this path,
      // and 4404 is what makes it stop dialling.
      const snapshot = await engine.getSnapshot(canvasId).catch(() => null);
      const [joined, kinds] = snapshot
        ? await Promise.all([engine.actorJoins(), engine.actorKinds()])
        : [undefined, undefined];
      const ownership = snapshot ? { joined, kinds } : undefined;
      if (!admissionIn(badge, canvasId)) {
        const answer = snapshot
          ? await admittingGrant(desk, canvasId, badge, snapshot.project.createdBy.id, desk, "entry", ownership)
          : null;
        if (answer) {
          // Provenance is revocation's grip: the grant that actually admitted
          // this socket (or the creator's floor), so phase 9's sweep can find
          // it. The capability rides with it (#88), because the door test
          // short-circuits on the admission ever after.
          capability = answer.capability;
          await desk.admit(badge.badgeId, canvasId, answer.provenance, capability);
        } else if (snapshot) {
          return { code: WS_NOT_ADMITTED, reason: "not admitted" };
        }
      } else {
        // Already admitted — the same re-ask an admission below edit gets at
        // the HTTP door, so a socket opened after proving an email connects as
        // the editor the invitation makes them (see `heldCapability`).
        capability =
          (await heldCapability(desk, canvasId, badge, snapshot?.project.createdBy.id ?? null, ownership)) ??
          "edit";
      }
      if (snapshot && !atLeast(capability, "own") && kinds?.[ownerOf(snapshot.project, joined)] === "agent") {
        if (await heldRung(desk, snapshot.project, badge, null, joined, kinds) === "own") {
          capability = "own";
        }
      }
    }
    return { badgeId: badge.badgeId, bearer: presented?.carrier === "bearer", capability };
  }

  async function handleConnection(
    ws: WebSocket,
    canvasId: string | null,
    badgeId: string,
    since: number,
    bearer: boolean,
    admittedAt: Capability,
    features: string | null,
  ): Promise<void> {
    /**
     * What this connection may do. Set by the admission on the way in and
     * MOVED by the sweep listener below (`Member.standing`) when a grant
     * changes under it — so a `view` socket raised to `read` starts accepting
     * beats, and a `read` one lowered to `view` stops, on the same socket.
     */
    let capability: Capability = admittedAt;
    // Without a listener, an abrupt client death (ECONNRESET) raises an
    // unhandled 'error' event on the EventEmitter and would crash the daemon.
    // 'close' always follows, which is where cleanup lives.
    ws.on("error", () => {});
    if (!canvasId) {
      ws.close(4400, "canvasId query parameter required");
      return;
    }
    try {
      const snapshot = await engine.getSnapshot(canvasId);
      requireGroupClient(features, snapshot.project);
      requireQuestionnaireClient(features, snapshot.canvas);
      /**
       * "I have through N" — the lid-close beat, and the reason this is worth
       * a branch at all: a tab (and, from phase 6, a local daemon's home
       * connection) that has been away for an evening does not need the whole
       * canvas back, it needs the evening. The tail is replayed through the
       * same reducer crash recovery replays, which is what makes this cheap to
       * be right about: there is no second application path to keep honest.
       *
       * The tail is read AFTER the snapshot on purpose. An op landing between
       * the two is not yet broadcast to this socket (it joins the room below),
       * so reading the log second means that op arrives in the tail rather
       * than falling into the gap between "what the snapshot knew" and "what
       * the room has broadcast since".
       */
      const tail = since > 0 ? await engine.getLog(canvasId, since) : [];
      requireGroupClient(features, snapshot.project, tail);
      requireQuestionnaireClient(features, snapshot.canvas, tail);
      /**
       * Four ways this is not servable, all of them ordinary rather than
       * exceptional:
       *
       * - `since > lastSeq` — the client is AHEAD of us. A home restored from
       *   a backup behind its own replicas produces exactly this, and it must
       *   answer with a snapshot rather than throw: the client is the one that
       *   has to be corrected, and a snapshot is the correction.
       * - the tail is not contiguous from `since + 1` — `Engine.gc` compacts
       *   the live log to an undo horizon, and `chooseRetained` keeps whatever
       *   undo/redo chains reach back to, so what survives compaction is a SET
       *   and not a suffix. A client whose cursor fell behind that horizon
       *   cannot be caught up from the live log at all.
       * - the tail does not REACH `lastSeq`, even when every entry in it is
       *   contiguous. Contiguity alone is not enough, and `every()` is the
       *   reason it looks like it is: it is vacuously true on an empty array,
       *   so a tail compacted away to nothing (`chooseRetained` returns `[]`
       *   for `keepOps <= 0`, straight off `POST /api/projects/:id/gc`) would
       *   pass the check and be answered `resumed` with a `lastSeq` of
       *   `since` — the client told it is current while missing every seq in
       *   `since + 1 … lastSeq`, with no event left to correct it once the
       *   canvas goes quiet. Completeness is the other half of the condition:
       *   the tail must carry at least `lastSeq - since` entries. `>=` and not
       *   `===` on purpose — an op landing between the two reads makes the
       *   tail legitimately run one past the snapshot (see above).
       * - `since === 0` or absent — no cursor, today's behaviour, untouched.
       *
       * The fallback is the other half of the contract, not a failure: every
       * client must handle either answer, which is also what lets a home
       * decline to resume for any reason a later backing invents.
       */
      const resumable =
        since > 0 &&
        since <= snapshot.lastSeq &&
        since + tail.length >= snapshot.lastSeq &&
        tail.every((entry, index) => entry.seq === since + index + 1);
      // The reader's one fact, on the hello (#88, widened by the roles
      // ladder): stated whenever it is not edit, so a client from before the
      // field reads the hello it always read.
      const rung = narrowed(capability) ? { capability } : {};
      const hello: ServerMessage = resumable
        ? {
            type: "resumed",
            ...revision,
            from: since,
            // Not `snapshot.lastSeq`: if an op landed while we were reading
            // the log, it is in the tail and the client will hold it.
            lastSeq: tail.length > 0 ? tail[tail.length - 1]!.seq : since,
            colors: snapshot.colors,
            names: snapshot.names,
            ...(snapshot.joined !== undefined ? { joined: snapshot.joined } : {}),
            ...rung,
          }
        : { type: "snapshot", ...revision, ...snapshot, ...rung };
      ws.send(JSON.stringify(hello));
      if (resumable) {
        for (const entry of tail) {
          const applied: ServerMessage = { type: "op-applied", entry };
          ws.send(JSON.stringify(applied));
        }
      }
      const roster: ServerMessage = {
        type: "presence-roster",
        sessions: await engine.resolveSessions(presence.roster(canvasId)),
        colors: snapshot.colors,
        names: snapshot.names,
        ...(snapshot.joined !== undefined ? { joined: snapshot.joined } : {}),
      };
      ws.send(JSON.stringify(roster));
    } catch (err) {
      // Every reason through `closeReason`: `ws` THROWS on one over 123 bytes,
      // and a long Firestore `UNAVAILABLE` here took down a Cloud Run
      // instance (cleanup phase 1, TS-1). The frame carries what fits; stderr
      // carries the rest of a 4500, which is this home failing, not the
      // client asking for something it cannot have.
      if (err instanceof CanvasGroupsClientError || err instanceof QuestionnaireClientError || err instanceof DesignRequestClientError || err instanceof DesignDecisionClientError || err instanceof DesignRepairClientError) ws.close(WS_STALE_CLIENT, closeReason(err.message));
      else if (err instanceof CanvasNotFoundError) ws.close(WS_NO_CANVAS, closeReason(String(err)));
      else {
        console.error(`[isocan] could not open ${canvasId} for a socket:`, err);
        ws.close(4500, closeReason(String(err)));
      }
      return;
    }
    // This connection's presence session, created lazily on its first
    // presence message and torn down with the socket.
    let sessionId: string | null = null;
    let presenceRevision = 0;
    let relayRevision = 0;
    let rcRelayRevision = 0;

    let room = rooms.get(canvasId);
    if (!room) {
      room = new Map();
      rooms.set(canvasId, room);
    }
    room.set(ws, {
      groupCapable: supportsCanvasGroups(features),
      questionnaireCapable: supportsQuestionnaires(features),
      designRequestCapable: supportsDesignRequests(features),
      designDecisionCapable: supportsDesignDecisions(features),
      designRepairCapable: supportsDesignRepairs(features),
      badgeId,
      standing: (next) => {
        if (next === capability) return;
        capability = next;
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({ type: "standing", capability } satisfies ServerMessage));
        // The presence session carries the rung it was made at, so a face
        // marked *reading* would go on saying so after the toolbar appeared.
        // Ended here; the next beat makes a new one at the new rung, which is
        // also what puts a raised viewer INTO presence and takes a lowered
        // reader out of it.
        if (sessionId !== null) {
          presence.endSession(canvasId, sessionId);
          sessionId = null;
        }
      },
    });
    /**
     * The actors this socket has already been shown to speak for.
     *
     * Relayed presence is checked PER ACTOR — one connection may carry
     * several, and each of them has to be in the badge's claims (mechanism
     * 5). Cursor beats arrive by the hundred under one unchanging actor, so
     * the answer is remembered: the check costs a desk read the first time an
     * actor appears on this socket and nothing after that. Switching persona
     * names a new actor, which is a new question.
     */
    const vouched = new Set<string>();

    /**
     * The key this socket's RELAYED roster is held under, if it relays one.
     *
     * A replica's whole local roster arrives on one connection, so the faces
     * belong to the connection rather than to a session of it — which is what
     * makes them go away together when it drops. `newId` rather than the badge
     * id: one badge may hold two connections (a daemon reconnecting before its
     * old socket has finished closing), and keying on the badge would let the
     * dying one wipe the live one's faces on its way out.
     */
    const relayOrigin = `relay:${newId("rel")}`;

    ws.on("message", (data) => {
      let message: ClientMessage;
      try {
        message = JSON.parse(String(data)) as ClientMessage;
      } catch {
        return;
      }
      /**
       * A `view` connection is fan-out and nothing up (#88). The deck sends
       * no beats, so anything arriving here is a client asserting a presence
       * its admission does not carry — dropped with the same forgiveness an
       * unvouched actor gets below, rather than a closed socket: the socket
       * is doing its legitimate job, which is watching. A `read` connection
       * is the one rung up and DOES appear in presence, marked as reading:
       * a person looking over your shoulder is a fact about the room (roles
       * journey 1).
       */
      if (!atLeast(capability, "read")) return;
      /**
       * A whole roster, from a daemon speaking for several people.
       *
       * **Bearer only.** A browser cannot set headers on a WS handshake, so a
       * cookie-carried socket is by definition a page — and a page must not be
       * able to publish a roster of faces it merely asserts. The carrier is
       * the honest discriminator here for the same reason the Origin check
       * exempts it above: an attacker's page cannot read a bearer token, so
       * nothing it can reach speaks with one.
       *
       * Every actor is checked against this badge's claims and the ones it
       * cannot vouch for are DROPPED rather than closing the socket —
       * mechanism 5's "a daemon's relayed presence, where one connection
       * carries several actors and each must be in the badge's claims", with
       * the same forgiveness the single-session path already has: a face that
       * cannot be vouched for simply does not go up.
       */
      if (message.type === "presence-relay") {
        if (!bearer || !Array.isArray(message.sessions)) return;
        const revision = ++relayRevision;
        void (async () => {
          const allowed: PresenceSession[] = [];
          for (const session of message.sessions) {
            if (!session?.sessionId || !session.actor?.id) continue;
            if (!vouched.has(session.actor.id)) {
              const ok = await engine.requireActor(badgeId, session.actor.id).then(
                () => true,
                () => false,
              );
              if (!ok) continue;
              vouched.add(session.actor.id);
            }
            allowed.push(session);
          }
          if (revision !== relayRevision || ws.readyState !== WebSocket.OPEN) return;
          presence.mirror(canvasId!, relayOrigin, allowed);
        })();
        return;
      }
      /**
       * The rc-liveness half of the daemon's beat (agent-custody mechanism
       * 1). Bearer only, for `presence-relay`'s reason. Each relayed actor id
       * is checked against the badge's claims the way relayed faces are —
       * "answerable" is a claim about who this machine may speak for, and an
       * id the badge cannot vouch is dropped, never mirrored. The mirror dies
       * with the socket, in the close handler below.
       */
      if (message.type === "rc-relay") {
        if (!bearer || !rc) return;
        const revision = ++rcRelayRevision;
        const parked = message.parked === true;
        const ids = Array.isArray(message.actorIds)
          ? message.actorIds.filter((id): id is string => typeof id === "string")
          : [];
        void (async () => {
          const allowed = new Set<string>();
          for (const actorId of ids) {
            if (!vouched.has(actorId)) {
              const ok = await engine.requireActor(badgeId, actorId).then(
                () => true,
                () => false,
              );
              if (!ok) continue;
              vouched.add(actorId);
            }
            allowed.add(actorId);
          }
          // Owners are checked like faces (owner-only summons): a policy is
          // a statement in its owner's name. Each policy is then re-made
          // with the vouched owner, for relayed agents only.
          const owners: Actor[] = [];
          for (const owner of Array.isArray(message.owners) ? message.owners : []) {
            if (!owner?.id || typeof owner.name !== "string") continue;
            if (!vouched.has(owner.id)) {
              const ok = await engine.requireActor(badgeId, owner.id).then(
                () => true,
                () => false,
              );
              if (!ok) continue;
              vouched.add(owner.id);
            }
            owners.push({ id: owner.id, name: owner.name });
          }
          const policies: Record<string, RcPolicy> = {};
          for (const [actorId, policy] of Object.entries(message.policies ?? {})) {
            const owner = owners.find((o) => o.id === policy?.owner?.id);
            if (!owner) continue;
            const made = rcPoliciesOf({ [actorId]: policy }, allowed, owner);
            if (made?.[actorId]) policies[actorId] = made[actorId];
          }
          if (revision !== rcRelayRevision || ws.readyState !== WebSocket.OPEN) return;
          rc.mirror(relayOrigin, canvasId!, {
            parked,
            actorIds: allowed,
            owners,
            policies,
            // The return path for an ask: down this socket, to become a local
            // ask at the daemon whose rc is actually parked.
            sendAsk: (ask) => {
              if (ws.readyState !== WebSocket.OPEN) return false;
              ws.send(
                JSON.stringify({
                  type: "rc-ask",
                  askId: ask.askId,
                  name: ask.name,
                  from: ask.from,
                  // The template half, already read by `askTemplate` at the door.
                  ...(ask.template ? { template: ask.template } : {}),
                  ...(ask.args ? { args: ask.args } : {}),
                }),
              );
              return true;
            },
          });
        })();
        return;
      }
      if (message.type === "paint.ack") {
        if (typeof message.seq === "number" && Number.isInteger(message.seq) && message.seq >= 0) {
          presence.recordPaintAck(canvasId!, message.seq);
        }
        return;
      }
      if (message.type !== "presence" || !message.sessionId || !message.actor?.id) return;
      const actor = message.actor;
      const revision = ++presenceRevision;
      const beat = async () => {
        const selectedText = message.textSelection
          ? textAttention(message.textSelection, Date.now(), (await engine.getSnapshot(canvasId!)).canvas) : null;
        if (revision !== presenceRevision || ws.readyState !== WebSocket.OPEN) return;
        if (sessionId === null) {
          sessionId = message.sessionId;
          // The rung rides the session from the admission, never from the
          // beat — see `PresenceSession.capability`.
          presence.createSession(canvasId!, actor, "web", { sessionId, capability });
        }
        presence.touch(canvasId!, sessionId, {
          // Every beat re-asserts who is holding the tab, so renaming
          // yourself or switching identities re-labels the face live (#43).
          actor,
          cursor: message.cursor,
          selection: Array.isArray(message.selection) ? message.selection : [],
          textSelection: selectedText,
          ...(message.signal !== undefined ? { signal: message.signal } : {}),
          // Every beat is the whole state, so a beat without a drag ends one.
          drag: message.drag ?? null,
          ...(message.viewport !== undefined ? { viewport: message.viewport } : {}),
        });
      };
      if (vouched.has(actor.id)) { void beat().catch(() => {}); return; }
      void engine
        .requireActor(badgeId, actor.id)
        .then(() => {
          vouched.add(actor.id);
          return beat();
        })
        // A beat naming an actor this badge does not claim is DROPPED, not a
        // closed socket: the tab is mid-claim, or its badge was replaced and
        // it is on its way back to the door. The face simply does not go up.
        .catch(() => {});
    });

    /* Marked alive at birth so the first sweep does not reap a socket that has
       simply not been asked yet, and on every pong thereafter. `ws` sends the
       pong itself, so a browser needs no cooperation to stay marked. */
    alive.add(ws);
    ws.on("pong", () => void alive.add(ws));

    ws.on("close", () => {
      room.delete(ws);
      if (room.size === 0) rooms.delete(canvasId);
      if (sessionId !== null) presence.endSession(canvasId, sessionId);
      // A dropped connection takes the faces it was relaying with it. Scene
      // 4's beat 7 is exactly this: Priya shuts the lid, her daemon's
      // connection dies, and "one presence-TTL later her face — AND ISAAC'S
      // RING — fade from Jordan's pile". A sleeping laptop's agent cannot
      // wake, so a ring that said "summonable" would lie.
      presence.dropMirror(relayOrigin);
      // And the rc liveness it relayed: home-side "answerable" dies the
      // instant the laptop's connection does (agent-custody mechanism 1).
      rc?.dropMirror(relayOrigin);
    });
  }

  return () => {
    clearInterval(beating);
    for (const timer of pendingRoster.values()) clearTimeout(timer);
    pendingRoster.clear();
    for (const socket of wss.clients) socket.terminate();
  };
}

/**
 * **A close reason the frame can carry** (cleanup phase 1, TS-1).
 *
 * The protocol caps a close reason at 123 BYTES and `ws` throws rather than
 * truncating, so every reason that is not a short constant goes through here.
 * Cut on a code-point boundary — a split one is not UTF-8, and a reason that
 * is not UTF-8 is a protocol error of its own — and marked with an ellipsis,
 * so whoever reads it knows there was more (stderr has it).
 */
export function closeReason(text: string): string {
  if (Buffer.byteLength(text) <= WS_CLOSE_REASON_BYTES) return text;
  const ellipsis = "…";
  const room = WS_CLOSE_REASON_BYTES - Buffer.byteLength(ellipsis);
  let cut = "";
  let bytes = 0;
  for (const char of text) {
    const size = Buffer.byteLength(char);
    if (bytes + size > room) break;
    cut += char;
    bytes += size;
  }
  return cut + ellipsis;
}

/**
 * `?since=N`, the seq a connecting client says it already holds.
 *
 * Anything that is not a whole number ≥ 0 means "no cursor" and gets today's
 * full snapshot — including `0` itself, which is what a client that has never
 * seen this canvas sends. Garbage in a query string must not be able to
 * produce a WRONG answer here: a snapshot is always correct, so every
 * unreadable cursor lands on it.
 */
function parseCursor(raw: string | null): number {
  if (raw === null) return 0;
  const since = Number(raw);
  return Number.isInteger(since) && since > 0 ? since : 0;
}
