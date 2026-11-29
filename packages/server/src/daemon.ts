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

import { promises as fs } from "node:fs";
import net from "node:net";
import Fastify, { type FastifyInstance } from "fastify";
import { DEFAULT_PORT, healthPath } from "@isocan/core";
import { Engine } from "./engine.ts";
import { registerRoutes } from "./http.ts";
import { ParkCursors } from "./park.ts";
import { RcHolds } from "./rc-holds.ts";
import { attachWebSockets, SocketCensus } from "./ws.ts";
import { Refusals } from "./takedowns.ts";
import { SweepHub } from "./sweep.ts";
import { buildStamp } from "./build.ts";
import { FileStore } from "./file-store.ts";
import type { Store } from "./store.ts";
import { FileDesk } from "./file-desk.ts";
import type { Desk } from "./desk.ts";
import { FileWorkstation } from "./file-workstation.ts";
import type { Workstation } from "./workstation.ts";
import { grantTheLinkOnOldCanvases } from "./migrations.ts";
import { PresenceHub } from "./presence.ts";
import { daemonFile, isocanHome, jobsFile } from "./paths.ts";
import { resolveHomeUrl } from "./config.ts";
import {
  resolveAuth,
  resolveProxyAuth,
  type AuthConfig,
  type ProxyAuthConfig,
  type SigningKeys,
} from "./attest.ts";
import { resolveOperators } from "./operator.ts";
import { startBlobKeeper } from "./blobkeeper.ts";
import { gcIntervalFromEnv, startGcSweeper } from "./gc.ts";
import type { HomeLinks } from "./home-links.ts";
import { contentPorts, registerContentRoutes } from "./content.ts";
import { contentTtl } from "./content-auth.ts";
import type { JudgmentOptions } from "./judgment.ts";
import type { KeyRouteOptions } from "./key-routes.ts";
import { UserKeyStore, type DaemonUserKeyOptions } from "./user-keys.ts";
import { UserModelSettingsStore } from "./user-model-settings.ts";
import type { SummaryOptions } from "./summaries.ts";
import type { TextOptions } from "./text.ts";
import type { ModuleSeams } from "./module-routes.ts";
import { JobManager, type JobDaemonOptions } from "./jobs.ts";
import { LeaseManager } from "./leases.ts";

export interface DaemonOptions {
  port?: number;
  home?: string;
  /** Optional Store override (tests inject a separate backing directory). */
  store?: Store;
  /** Optional Desk override (tests inject a separate backing directory). */
  desk?: Desk;
  /** The WebSocket heartbeat interval; tests only. Production beats every
   * 25 s (`ws.ts`), and a test that has to watch a beat find an instance
   * behind the store should not have to wait one. */
  heartbeatMs?: number;
  /**
   * Which interface to listen on. Loopback unless told otherwise, which is the
   * only safe default for a daemon that trusts localhost by name (`isOpen`'s
   * loopback clause, mechanism 5) — a local daemon that bound `0.0.0.0` by
   * accident would hand the whole machine's trust to the network.
   *
   * The hosted home is the one caller that wants the other answer, and it is
   * not a person typing a flag: Cloud Run's startup probe connects to the
   * container's port from outside the container, so a home that bound loopback
   * would fail to deploy with "the user-provided container failed to start and
   * listen on the port" — a message that reads like a crash and is not one.
   * `ISOCAN_BIND=0.0.0.0` is what the image sets, environment rather than
   * flag, for the same reason `ISOCAN_STORE` is: this is innkeeper
   * configuration, not a per-invocation choice an agent should be able to
   * reach for. `route-helpers.ts`'s `loopbackBound` already reads the bound address to
   * decide whether the localhost clause applies, so binding wide turns that
   * trust off by itself.
   */
  host?: string;
  /**
   * **A home that serves the world, said outright — tests only.** Production
   * derives this from `host` just below, and that is the only thing that sets
   * it in a running daemon.
   *
   * It exists because the behaviour it gates (`GET /api/projects` showing a
   * local caller everything this machine holds) is the difference between a
   * laptop and isocan.io, and a test cannot bind `0.0.0.0` to stand on the
   * other side of it: binding wide from a test opens a port to the network,
   * and `127.0.0.2` is not an address every machine has.
   */
  servesWorld?: boolean;
  /**
   * The content listener's port: a number pins it, `0` asks for an ephemeral
   * one, `"off"` disables it. Absent, `ISOCAN_CONTENT_PORT` is read, and
   * unset means the default plan — the main port's neighbour, then ephemeral
   * (`contentPorts` in content.ts carries the rules, including the hard one:
   * a wide-bound daemon never gets a content listener at all).
   */
  contentPort?: number | "off";
  /**
   * **The hosted content origin's host** — `isocan.store`, read from
   * `ISOCAN_CONTENT_HOST` when this is absent, and unset on every local
   * daemon.
   *
   * The local half of the split is a second listener; the hosted half cannot
   * be, because Cloud Run exposes one `$PORT`. So the hosted content origin
   * is a second registrable domain routed to this same service, recognized
   * here by Host header — the `githubusercontent.com` pattern, chosen and
   * provisioned on 5 September 2026 (`content-read-auth.md`).
   *
   * Setting it is what turns the hosted half ON, and it does three things at
   * once, which is why it is one variable and not three: item frames start
   * pointing at that origin, reads there start requiring a signature, and
   * this app starts refusing that Host everything but blob bytes. Unset —
   * the rollback — restores today exactly.
   */
  contentHost?: string;
  /**
   * **Where a canvas born on this machine, naming nothing, is born** —
   * `https://isocan.io`. Absent (the default, and every daemon in this repo
   * today) means a canvas born here stays here.
   *
   * Read from `ISOCAN_HOME_URL`, then `~/.isocan/config.json`'s `home`, by
   * `resolveHomeUrl` — environment and configuration rather than a flag, for
   * the same reason `ISOCAN_BIND` and `ISOCAN_STORE` are.
   *
   * **Phase 10.3 narrowed what this means, from destructive to harmless.** It
   * used to be "the home this daemon is a REPLICA of" — a whole-daemon
   * property that demoted every canvas on the disk at once, which is what
   * phase 7.5's scratch-home dance was self-defence against. It is now the
   * BIRTH DEFAULT and nothing else: it decides where the *next* canvas goes,
   * it re-points nothing that already exists, and which home an existing
   * canvas belongs to is a per-canvas row in `homes.json` (see
   * `HomeLinks`). That narrowing is what makes phase 14's shipped default
   * address safe to flip.
   *
   * The key it is read from was deliberately NOT renamed. An upgraded daemon
   * reading an old `config.json` for a `birthHome` key would find nothing,
   * silently birth new canvases locally, and report "home" to a person who
   * configured a replica — a silent behaviour change bought for nothing. The
   * boot migration freezes every canvas already held at that home, so upgrade
   * day behaves identically.
   *
   * **`isocan home <url>` (phase 7.5) is not a per-invocation override.** It
   * writes the configuration file and restarts the daemon so the file is read
   * exactly as it always was; the refusal of a `--home` FLAG stands, and phase
   * 10.3 is where somebody would reintroduce one — see `HomeLinks`, where that
   * refusal is written down beside the thing that would tempt them.
   */
  birthHome?: string | null;
  /**
   * The identity provider this home has borrowed, or null for none.
   *
   * Read from `ISOCAN_AUTH_PROJECT` + `ISOCAN_AUTH_API_KEY` by `resolveAuth`
   * — environment and configuration rather than a flag, for `homeUrl`'s
   * reason, and with no compiled-in default for the same reason: a daemon
   * with nothing configured has no attester, which is what every daemon in
   * this repo is, so the whole mechanism is invisible until an innkeeper
   * configures it. `undefined` means "nobody has said, go and look"; an
   * explicit `null` is a caller stating that this home has borrowed nothing,
   * which a test needs to be able to say on a machine whose environment has.
   */
  auth?: AuthConfig | null;
  /** Trusted reverse-proxy identity header configuration (`ISOCAN_PROXY_EMAIL_HEADER`). */
  proxyAuth?: ProxyAuthConfig | null;
  /**
   * **The addresses this home calls its operator**, or `[]` for none — which
   * is every daemon in this repo, and is not a defect (operator phase 1).
   *
   * Read from `ISOCAN_OPERATORS` by `resolveOperators`, beside the attester
   * and for exactly its reason: who can set a home's configuration is who
   * decides who its operator is, so this is configuration rather than a flag
   * and there is no compiled-in default. An explicit list is a test — or a
   * caller composing a home by hand — saying so on a machine whose
   * environment says otherwise.
   */
  operators?: string[];
  /** Where the public keys a presented ID token is checked against come from.
   * Defaults to Google's published endpoint; `SigningKeys` in `attest.ts`
   * carries the argument for why it is configuration at all. */
  signingKeys?: SigningKeys;
  /** How often the home connection re-reads which canvases to replicate.
   * A knob rather than a constant only because tests want it small and a
   * gentle innkeeper might want it large; see `HomeLink.sync`. */
  homePollMs?: number;
  /** How often each home connection re-asks its home which build it is
   * (auto-upgrade phase 2). An hour by default; a knob for the reason
   * `gcIntervalMs` is one — an hourly timer is not something a test can wait
   * for, and the proof that a MOVED home produces a second verdict has to be
   * able to run at millisecond scale against a real daemon. */
  homeProbeMs?: number;
  /**
   * **How often this home collects its own garbage** (phase 13.7), in
   * milliseconds. `0` never sweeps.
   *
   * Read from `ISOCAN_GC_INTERVAL_MS` by `gcIntervalFromEnv`, defaulting to an
   * hour — environment and configuration rather than a flag, for the same
   * reason `ISOCAN_BIND` and `ISOCAN_HOME_URL` are. It is a `DaemonOptions`
   * field for the reason `homePollMs` is: a sweep on the hour is not something
   * a test can wait for, and a proof that the timer FIRES has to be able to
   * run it at millisecond scale against a real daemon.
   */
  gcIntervalMs?: number;
  /**
   * **How often a replica checks its bytes reached the home**, and the same
   * kind of field as `gcIntervalMs` for the same reason: a test proving the
   * timer fires cannot wait ten minutes. Zero switches it off.
   */
  blobCheckIntervalMs?: number;
  /** When the FIRST byte check runs. The one that matters most — it looks at
   *  what fell behind while this daemon was not running. */
  blobCheckFirstMs?: number;
  /**
   * **When the first sweep runs**, in milliseconds after start. Defaults to
   * `firstSweepDelay` of the interval — a minute — and is here as its own
   * field because the two answer different questions: the interval is how
   * often garbage is worth collecting, this is how soon an instance that may
   * not live long must collect some.
   *
   * Deliberately NOT its own environment variable. An innkeeper configures a
   * rhythm, not a boot delay, and a second knob would be a second thing to get
   * wrong for no decision anybody wants to make.
   */
  gcFirstSweepMs?: number;
  /**
   * **The clock the refusals registry judges expiry against** (operator phase
   * 6). A `DaemonOptions` field for `gcIntervalMs`'s reason: the acceptance is
   * a `net:` refusal *gone on its own* at `--for 10m`, and a proof of that
   * cannot wait ten minutes — it hands the registry a clock and advances it.
   * The daemon uses the wall when this is absent, which is every real home.
   */
  refusalsNow?: () => number;
  /** The home's judge (`judgment.ts`) — tests hand it a key and a fake
   * transport; a running home reads `TYPESAFE_API_KEY`, else its
   * `keys.json`, per call. */
  judgment?: JudgmentOptions;
  /** The home's text model (`text.ts`) — tests hand it a key and a fake
   * transport; a running home reads `ISOCAN_TEXT_API_KEY`, else its
   * `keys.json`, per call. */
  text?: TextOptions;
  /** Semantic Zoom's summaries (`summaries.ts`) — tests hand it a clock and a quiet period; a running home reads `ISOCAN_SUMMARY_MODEL` and `ISOCAN_SUMMARY_QUIET_MS`. */
  summaries?: SummaryOptions;
  /** The talk module's Live tokens (its `./server` half, via `module-routes.ts`) — tests hand it a fake
   * Google; a running home reads `GEMINI_API_KEY`, else its `keys.json`. */
  liveToken?: ModuleSeams;
  /** The mood board's image model (its `./server` half, via `module-routes.ts`) — tests hand it a fake
   * Google and how `sharp` loads; a running home reads `GEMINI_API_KEY`, else its `keys.json`. */
  image?: ModuleSeams;
  /** Generic per-module seams keyed by module slug, forwarded to `ServerModuleEntry.seams`. */
  modules?: Readonly<Record<string, ModuleSeams>>;
  /** The settings area's key routes (`key-routes.ts`) — tests hand them an
   * environment and a fake provider; a running home reads its own. */
  keys?: KeyRouteOptions;
  /** Per-user BYOK sealed key store (`user-keys.ts`) — tests may override secret, env, or clock. */
  userKeys?: DaemonUserKeyOptions;
  /** Home-polled async jobs (`jobs.ts`, Open Stitch phase 0.2) — poll interval, clock, and test runners. */
  jobs?: JobDaemonOptions;
  /** Optional clock for ephemeral 30-second soft node leases (tests only). */
  leasesNow?: () => number;
}

export interface RunDaemonOptions extends DaemonOptions {
  /** Stop whatever daemon is already there and take the port. What `npm run
   * dev` wants: the daemon you just started must be the one being served. */
  takeover?: boolean;
  /** Where to narrate the takeover (default: stdout). */
  notify?: (message: string) => void;
}

export interface Daemon {
  app: FastifyInstance;
  engine: Engine;
  store: Store;
  /** The home's private ledgers. Two seams, side by side: canvas state
   * replicates through the store, the desk's ledgers never leave. */
  desk: Desk;
  /** The local workstation (`FileWorkstation`) on a personal machine, or `null`
   * on an authoritative hosted home (`ISOCAN_STORE=cloud` or `servesWorld: true`). */
  workstation: Workstation | null;
  port: number;
  /** The content origin this daemon actually stands behind — what
   * `GET /api/serving` advertises — or null when no content listener bound
   * (disabled, wide-bound, or every candidate port refused). */
  contentBase: string | null;
  /** Where a canvas born here, naming nothing, is born — or null when it stays
   * here. Recorded rather than merely acted on: a daemon that cannot say what
   * it would do next would be a daemon nothing could ask. */
  birthHome: string | null;
  /**
   * **Every home this daemon dials, and which canvas belongs to which**
   * (`workstation?.homes ?? null`).
   *
   * Present on a local workstation and `null` on a hosted home, which dials
   * nothing and cannot become a replica. Exposed so a test can reach one link
   * and ask what its last handshake actually was ("resumed from 241" versus
   * "re-snapshotted"), and, as importantly, what a link did NOT do.
   */
  homes: HomeLinks | null;
  /**
   * The sweep's outcomes (roles design, "Reaching an open socket"), exposed
   * for the reason `homes` is: a test that writes rows on the desk can run a
   * sweep that reports into the daemon's own hub, and watch what reached
   * the sockets.
   */
  sweeps: SweepHub;
  /**
   * The ephemeral plane, exposed for the same reason `homes` is: the questions
   * worth asking about presence are about what a daemon did NOT do. A test can
   * take a mirrored face down here — a dropped relay, a home that restarted —
   * and then assert that the replica puts it back with nothing having changed
   * on its own side, which is the whole of the level-triggered repair and is
   * not observable from outside.
   */
  presence: PresenceHub;
  /** The home's async job manager (`jobs.ts`, Open Stitch phase 0.2). */
  jobs: JobManager;
  /** Ephemeral 30-second soft node leases (`leases.ts`, Open Stitch phase 2A). */
  leases: LeaseManager;
  close: () => Promise<void>;
}

/**
 * Which disk this home runs on. Environment, not a flag, and deliberately:
 * Cloud Run passes env, an innkeeper on a VM sets env, and a `--store` flag
 * on `isocan serve` would be a surface an agent could reach for and misuse.
 * A home's backing is innkeeper configuration, not a thing anyone chooses per
 * invocation.
 *
 * The cloud backing arrives by DYNAMIC import, which is the whole reason the
 * CLI install stays at 81 packages: `@isocan/cloudstore` carries 156 packages
 * and ~43 MiB of Google client libraries, a git install resolves the root
 * manifest only, and `bin/workspace-loader.mjs` maps `@isocan/core` and
 * `@isocan/server` by path and nothing else. So an installed CLI could not
 * resolve this specifier even if something asked — which is exactly right,
 * because the only thing that asks is a hosted home built from the repo.
 *
 * And the specifier is deliberately NOT declared in this package's manifest.
 * `@isocan/cloudstore` depends on `@isocan/server`, never the reverse — that
 * is what lets the cloud backing compile against `store.ts` and `desk.ts` —
 * so declaring it here would make the dependency graph a cycle and would say,
 * in the one place people read to find out, that the server needs Google's
 * libraries. It does not. The workspace root resolves the name; nothing an
 * installed CLI can reach ever does. `test/packaging.test.ts` asserts both
 * halves of that arrangement rather than leaving it as folklore.
 *
 * The price, stated: a typo here is a runtime error at daemon start rather
 * than a compile error. `packages/cloudstore/test/daemon-composition.test.ts`
 * is the two-line test that buys it back.
 */
async function openBacking(home: string): Promise<{ store: Store; desk: Desk }> {
  if (process.env.ISOCAN_STORE !== "cloud") {
    return { store: new FileStore(home), desk: new FileDesk(home) };
  }
  const bucket = process.env.ISOCAN_BUCKET;
  if (!bucket) throw new Error("ISOCAN_STORE=cloud needs ISOCAN_BUCKET");
  const { openCloudBacking } = await import("@isocan/cloudstore");
  return openCloudBacking({
    bucket,
    ...(process.env.ISOCAN_GCP_PROJECT !== undefined
      ? // A Google Cloud project id, not a canvas id — `Storage`/`Firestore`
        // name this option `projectId` and always will.
        { projectId: process.env.ISOCAN_GCP_PROJECT }
      : {}),
  });
}

/**
 * **Fastify's logger, which this daemon did not have** — found in phase 14
 * while trying to settle a question phase 13.7 left open.
 *
 * `Fastify({})` with no `logger` key does not give you a quiet logger, it
 * gives you **`abstract-logging`**: `app.log.warn` is literally
 * `function noop () {}`. So every `app.log` call in `http.ts` had been writing
 * to nothing, on every home, since the day it was typed — including the one
 * phase 13.7 added on purpose as the instrument for its own worst failure
 * mode. That file says a home whose refusals climb while its distinct-key
 * count sits at 1 is a home keyed on its own load balancer, and that "**that
 * log line is how somebody at 3am sees it instead of concluding the limit
 * works**". There was no log line. Measured on the dev home: 21 mints, a
 * legible 429 at the door, and Cloud Logging holding only Google's own
 * request log — the container's stdout carried nothing at all.
 *
 * It is the house failure wearing new clothes: **an instrument can be
 * cheerful too.** Code that reads exactly like logging, next to a comment
 * that explains what the logging is for, and no bytes anywhere.
 *
 * **`warn` and not `info`**, so this is an instrument rather than a firehose.
 * Fastify logs a line per request and a line per response at `info`, and a
 * canvas under an ordinary editing session is hundreds of ops a minute — on a
 * laptop that is `~/.isocan/daemon.log` growing without bound, and on the
 * hosted home it is a duplicate of the request log Google already keeps and
 * bills for. What is wanted is the handful of lines the code writes
 * DELIBERATELY: refused mints, errors the handler swallowed. Those are all
 * `warn` and `error`. `ISOCAN_LOG_LEVEL` opens it up for somebody debugging.
 *
 * **The severity mapping is not decoration.** Cloud Logging reads a
 * `severity` field off a JSON line and ignores pino's numeric `level`, so
 * without this every deliberate warning would arrive labelled INFO — a
 * refusal that says nothing is wrong, which is the same bug one layer up. The
 * label is what a filter selects on, and `severity>=WARNING` is how anybody
 * would go looking.
 */
function serverLogging(): { level: string; formatters: { level: (label: string) => object } } {
  return {
    level: process.env.ISOCAN_LOG_LEVEL ?? "warn",
    formatters: {
      // pino's labels are already Google's names for every level this daemon
      // uses (warn -> WARNING is the one that differs, and pino calls it
      // "warn"), so the map is a lookup with an honest fallback rather than a
      // table nobody maintains.
      level: (label: string) => ({
        severity: { warn: "WARNING", error: "ERROR", fatal: "CRITICAL" }[label] ?? label.toUpperCase(),
      }),
    },
  };
}

export async function startDaemon(options: DaemonOptions = {}): Promise<Daemon> {
  const port = options.port ?? DEFAULT_PORT;
  const home = options.home ?? isocanHome();
  const host = options.host ?? process.env.ISOCAN_BIND ?? "127.0.0.1";
  // What the bind means, said once here rather than read off the socket at
  // every listing: anything but the loopback address is a daemon other
  // machines can reach, and the shelf and local workstation are off there.
  const servesWorld =
    options.servesWorld ?? !(host === "127.0.0.1" || host === "::1" || host === "localhost");
  const isCloud = process.env.ISOCAN_STORE === "cloud";
  // A hosted home (`isCloud` or `servesWorld`) has no local workstation and
  // no birth default — it never reads `config.json` from `home`. On a local
  // workstation, `undefined` means "go and look", and explicit `null` means a
  // caller (a test) stating this daemon is a home.
  const configuredBirthHome =
    isCloud || servesWorld
      ? null
      : options.birthHome !== undefined
        ? options.birthHome
        : await resolveHomeUrl(home);
  // The attester, resolved the same way and at the same moment as the home:
  // both are innkeeper configuration that decides what kind of daemon this is,
  // and an explicit value is a caller (a test) saying so on a machine whose
  // environment says otherwise.
  const auth = options.auth !== undefined ? options.auth : resolveAuth();
  const proxyAuth = options.proxyAuth !== undefined ? options.proxyAuth : resolveProxyAuth();
  /**
   * **Who runs this home**, read beside the attester and at the same moment,
   * because they are two halves of one capability: a list with no attester
   * cannot be proved and an attester with no list recognises nobody.
   * `undefined` means go and look; an explicit list is a test saying so on a
   * machine whose environment says otherwise. See `operator.ts`.
   */
  const operators = options.operators !== undefined ? options.operators : resolveOperators();
  /** Counted by the socket layer, read by the operator's `show`. Made here
   * because `registerRoutes` runs before `attachWebSockets` and both need the
   * same object. */
  const sockets = new SocketCensus();
  /**
   * **What this home refuses at the door** — takedowns (operator phase 2) and
   * home-scope refusals (operator phase 6), in ONE registry, shared by the
   * routes, the socket layer and the mint meter. One object rather than two,
   * because the design's shape for both is one shape — *loaded into memory at
   * boot on a single-instance home and re-read on write, so the door's cost is
   * a set lookup* — and three readers of one list must not become three
   * answers. `refusalsNow` is injectable for the acceptance's movable clock (a
   * `net:` refusal gone on its own at `--for 10m`); the daemon uses the wall.
   */
  const refusals = new Refusals(options.refusalsNow ? { now: options.refusalsNow } : {});

  // The composition root, and the ONE place any backing is named.
  const opened =
    options.store && options.desk
      ? { store: options.store, desk: options.desk }
      : await openBacking(home);
  const store = options.store ?? opened.store;
  const desk = options.desk ?? opened.desk;
  await store.init();
  await desk.init();
  await refusals.load(desk);
  // The desk-backed link-grants migration runs on every home (local or cloud),
  // recording its marker on `Desk` rather than in `home`.
  await grantTheLinkOnOldCanvases(store, desk);
  const presence = new PresenceHub();
  // Claims consult presence: a live face holds its name (see core/claims.ts).
  // And they consult the refusals: `actor.claim {as}` for a name the operator
  // refused is turned away with the home's sentence — the refuse-by-actor the
  // design puts here, which also closes operator phase 4's open finding that a
  // modified client could reclaim a name whose last holder was ended.
  const engine = new Engine(store, desk, {
    liveness: (canvasId) => presence.roster(canvasId),
    refusedActor: (actorId) => refusals.refusingActor(actorId),
  });

  // Op piggyback: an op bound to a session (clientId === sessionId) moves
  // that session's cursor to the op's locus — presence traces real work.
  engine.onEvent((canvasId, message) => {
    if (message.type !== "op-applied") return;
    void engine
      .getSnapshot(canvasId)
      .then((snapshot) =>
        presence.opApplied(
          canvasId,
          message.entry.envelope.clientId,
          message.entry.envelope.actor,
          message.entry.envelope.op,
          snapshot.canvas,
        ),
      )
      .catch(() => {});
  });

  // The rc hold registry (agent-custody): one instance shared by the routes
  // (holds and asks), the WS layer (mirrors of what members relay), and the
  // home-links (relaying this machine's own holds up).
  const rc = new RcHolds();
  /**
   * **The local workstation (`Workstation | null`).**
   *
   * Built ONLY when this daemon runs on a personal machine (`!isCloud && !servesWorld`),
   * and `null` on a hosted home — so a hosted home has no `HomeLinks` to become
   * a replica through, no `homes.json`, and no local `keys.json` or directory
   * roster to read. On a workstation, `init` runs the local disk migrations and
   * loads `homes.json` BEFORE the port is bound, so there is no window in which
   * a replicated canvas looks local.
   */
  const workstation: Workstation | null =
    isCloud || servesWorld
      ? null
      : new FileWorkstation({
          home,
          birthHome: configuredBirthHome,
          engine,
          presence,
          rc,
          ...(options.homePollMs !== undefined ? { homePollMs: options.homePollMs } : {}),
          ...(options.homeProbeMs !== undefined ? { homeProbeMs: options.homeProbeMs } : {}),
        });
  if (workstation) {
    await workstation.init(store, desk);
    engine.forwardTo(workstation.homes);
    engine.onEvent((canvasId, message) => {
      if (message.type !== "canvas-deleted") return;
      void workstation.homes.release(canvasId).catch(() => {});
    });
  }
  const homes = workstation?.homes ?? null;
  const birthHome = workstation?.birthHome ?? null;

  // forceCloseConnections: shutdown must not hang on a browser's idle
  // keep-alive sockets or a half-read blob stream.
  const app = Fastify({
    bodyLimit: 512 * 1024 * 1024,
    forceCloseConnections: true,
    logger: serverLogging(),
  });
  // One object, held: the content base is written onto it AFTER the content
  // listener stands (below), and the `/api/serving` route reads it at request
  // time — the advertisement is derived from a listener that exists, never
  // from configuration alone (content-origin plan, stage 2).
  // One hub for the sweep's outcomes (roles design, "Reaching an open
  // socket"): the routes report into it, the sockets listen to it.
  const sweeps = new SweepHub();

  /**
   * **The hosted content origin, or nothing** (content-origin plan, stage 4).
   *
   * One variable turns the whole hosted half on. When it is set, this app
   * answers for two origins: item frames point at that host, reads there
   * carry a signature the app origin minted, and every request bearing that
   * Host gets blob bytes or a 404 (see the door hook). When it is unset —
   * every local daemon, and the hosted home until it is deployed with one —
   * nothing here exists and the shape is byte-for-byte today's.
   *
   * The key is read once and cached by the desk; the TTL says how long a
   * minted URL lives, and therefore how long after an expulsion the bytes
   * stay readable. `content-auth.ts` carries that argument in full.
   */
  const contentHost = (options.contentHost ?? process.env.ISOCAN_CONTENT_HOST ?? "").trim() || null;
  const contentSigning = contentHost
    ? { key: () => desk.contentKey(), ttlSeconds: contentTtl(process.env.ISOCAN_CONTENT_TTL) }
    : null;

  const keysHome = workstation?.keysHome ?? null;
  const userKeys = new UserKeyStore({
    dataDir: home,
    hosted: isCloud || servesWorld,
    ...options.userKeys,
  });
  const userModelSettings = new UserModelSettingsStore({ dataDir: home });
  const jobs = new JobManager({
    engine,
    store,
    keysHome,
    userKeys,
    filePath: options.jobs?.filePath !== undefined ? options.jobs.filePath : jobsFile(home),
    ...(options.jobs ?? {}),
  });
  const leases = new LeaseManager(options.leasesNow ? { now: options.leasesNow } : {});
  const routeOptions = {
    workstation,
    userKeys,
    userModelSettings,
    auth,
    proxyAuth,
    operators,
    sockets,
    sweeps,
    refusals,
    contentBase: null as string | null,
    contentHost,
    contentSigning,
    // The durable park cursor (on-demand phase 1) — backed by `Desk`, so a
    // hosted home persists cursors in Firestore and never touches `/tmp`.
    park: new ParkCursors(desk),
    servesWorld,
    rc,
    jobs,
    leases,
    ...(options.signingKeys ? { signingKeys: options.signingKeys } : {}),
    // The two spenders read the workstation's `keys.json` (keys phase 1) on a
    // local daemon, and `null` (env-only) on a hosted home.
    judgment: { keysHome, ...options.judgment },
    text: { keysHome, ...options.text },
    ...(options.summaries ? { summaries: options.summaries } : {}),
    liveToken: { keysHome, ...options.liveToken },
    image: { keysHome, ...options.image },
    ...(options.modules ? { modules: options.modules } : {}),
    ...(options.keys ? { keys: options.keys } : {}),
  };
  registerRoutes(app, engine, store, desk, presence, routeOptions);
  await jobs.init();
  await app.listen({ port, host });

  /**
   * **The content origin's local half** (content-origin plan, stage 2): a
   * second loopback listener serving the content role and nothing else.
   * Badge-less on purpose, and acceptable for the tree's three facts —
   * loopback-bound, single-user home, hash-addressed — and `contentPorts`
   * refuses to plan any listener at all when this daemon is bound wide.
   *
   * No CSP on its responses yet: the app origin's `sandbox allow-scripts`
   * header would re-impose the opaque origin and defeat the storage the
   * split grants; what the content role should send instead is stage 3's
   * decision, made on measurement.
   *
   * A candidate port that will not bind degrades the ADDRESS (next
   * candidate, ephemeral last), never the split — and if nothing binds, the
   * daemon serves exactly as it did before stage 2: base null, frames on the
   * app origin. Failure here must never take the daemon down with it.
   */
  const bound = app.server.address();
  const mainPort = typeof bound === "object" && bound ? bound.port : port;
  workstation?.setLocalPort(mainPort);
  /**
   * **The hosted flip** (stage 4c), which is this one line and nothing else.
   *
   * Advertising the base is what moves item frames onto the content origin —
   * mechanically identical to stage 2's flip, still governed by invariant 2
   * (`itemFrame` grants `allow-same-origin` if and only if the src it built
   * is on this base). It is gated on the host being configured, which is
   * gated on the read auth beside it being real: 4a, 4b and 4c land
   * together or not at all.
   *
   * `https://` is not a guess. The hosted home sits behind a load balancer
   * whose port 80 does nothing but redirect, and a frame src that started
   * out `http://` would take that redirect on every load.
   */
  if (contentHost) routeOptions.contentBase = `https://${contentHost}`;
  const contentEnv =
    options.contentPort !== undefined ? String(options.contentPort) : process.env.ISOCAN_CONTENT_PORT;
  let contentApp: FastifyInstance | null = null;
  /**
   * A home has ONE content origin. A daemon told about a hosted content host
   * has it already, so it plans no second listener — otherwise a loopback
   * daemon configured with both would advertise whichever was written last,
   * and the two answer differently (one demands a signature, the other does
   * not).
   */
  for (const candidate of contentHost ? [] : contentPorts(host, contentEnv, mainPort)) {
    const attempt = Fastify({ forceCloseConnections: true, logger: serverLogging() });
    // `always`: every request this listener hears is the content role's, and
    // no signature is asked for — loopback-bound, single-user, hash-addressed.
    registerContentRoutes(attempt, { engine, store, homes }, { always: true, appCsp: null });
    try {
      await attempt.listen({ port: candidate, host: "127.0.0.1" });
      contentApp = attempt;
      const at = attempt.server.address();
      routeOptions.contentBase = `http://127.0.0.1:${typeof at === "object" && at ? at.port : candidate}`;
      break;
    } catch {
      await attempt.close().catch(() => {});
    }
  }
  // Dialling starts only once we are serving: the first thing that arrives
  // down a canvas socket is written through the engine, and an engine whose
  // daemon is still coming up is a race for no benefit.
  if (workstation) await workstation.start();
  // Which build this is, on the hello and the heartbeat (#85): Cloud Run's
  // revision when there is one, so a tab can say which instance it left and
  // which it reached across a rollout; the commit otherwise.
  const revision = process.env["K_REVISION"] ?? buildStamp().commit ?? undefined;
  const closeWebSockets = attachWebSockets(app.server, engine, desk, presence, rc, {
    ...(options.heartbeatMs !== undefined ? { heartbeatMs: options.heartbeatMs } : {}),
    ...(revision !== undefined ? { revision } : {}),
    sweeps,
    // The room map lets itself be counted, for `isocan operator show`, and
    // closed with a reason, for a takedown (operator phase 2).
    census: sockets,
    // Asked on every upgrade (one registry, operator phases 2 and 6): a socket
    // on a canvas this home has taken down is refused `taken-down`, and one
    // from a badge that proved a refused address is refused `refused` — both
    // before an admitted member short-circuits past the door.
    refusals,
    proxyAuth,
    // The content origin has no socket either — the upgrade is hijacked off
    // the raw server and never sees the door hook that refuses it everything
    // but blob bytes.
    contentHost,
  });

  /**
   * **The home's own housekeeping** (phase 13.7): every canvas the store
   * holds, swept a minute after boot and every interval after that, with
   * nobody at the door.
   *
   * A timer inside the process rather than a scheduler outside it, and that is
   * a decision rather than an expedient — `docs/architecture.md`'s GC line and
   * `infra/91-scheduler-gc.sh` both carry the argument in full. The short
   * form: the door admits BADGES, a cron cannot hold one, and the two ways to
   * give it one are a long-lived robot key in a secret store or a new kind of
   * caller at the door. Garbage accrues only while a home is in use, which is
   * exactly when this process is alive, so the instance is the right clock.
   *
   * **The boot sweep is what makes that clock real, and it is not a nicety.**
   * The instance is the clock, so the sweep has to fit inside the instance's
   * LIFE: dev runs `MIN_INSTANCES=0` and Cloud Run reaps an idle one after
   * about fifteen minutes, so a first tick an hour away belongs to a process
   * that no longer exists. `firstSweepDelay` carries the full reasoning.
   *
   * Started here, after `listen`, because it writes: a sweep compacts oplogs
   * and deletes blob bytes, and doing that while the engine is still coming up
   * would be racing the boot for no gain. That is also why the boot sweep is a
   * minute out rather than immediate — boot is the busiest the daemon gets.
   */
  /**
   * **Repair the stamp on canvases older than it**, once, in the background.
   *
   * Not awaited and not on the request path: it reads a log per canvas that
   * needs it, which is the very cost `lastOp` exists to keep off the home
   * screen. A daemon should answer its first request immediately and fix its
   * own history behind that.
   *
   * Not in the GC sweeper either, though that also walks every canvas — the
   * sweep compacts and deletes, this only corrects metadata, and folding a
   * repair into a job that removes things is how a repair becomes frightening
   * to reason about.
   */
  /**
   * **Tracked and stoppable, because a background writer that `close()` does
   * not cover is a write racing process exit.**
   *
   * This was `void`-ed and forgotten, and that is the third time this file has
   * paid for the same shape: the sockets, the writes `engine.settled()` exists
   * to catch, and now this. `backfillLastOp` walks the home rewriting
   * `project.json` through `writeFileAtomic`, which drops a `.tmp-*` beside
   * the file it is replacing — so a daemon that said it was shut was still
   * dropping files into `projects/<id>/` milliseconds later. Under test that
   * surfaced as `ENOTEMPTY … rmdir …/projects/prj_acme` from the teardown of
   * whichever test happened to be standing there (`replica.test.ts`, which
   * boots a SECOND daemon over a home that already holds canvases — the one
   * arrangement that gives the backfill anything to do). It is the same defect
   * the desk had, and it gets the same two-part answer the GC sweeper already
   * has: a flag that cuts the loop short at a canvas boundary, and a promise
   * `close()` can await.
   */
  let backfilling = true;
  const backfilled = Promise.resolve(store.backfillLastOp?.(() => backfilling) ?? 0)
    .then((fixed: number) => {
      if (fixed > 0) {
        app.log.info(`stamped last activity on ${fixed} canvas${fixed === 1 ? "" : "es"}`);
      }
    })
    .catch(() => {
      // A home that cannot repair its own metadata still serves it; the cards
      // read as they did yesterday rather than the daemon refusing to boot.
    });

  const sweeper = startGcSweeper({
    engine,
    canvases: () => store.listCanvases(),
    intervalMs: options.gcIntervalMs ?? gcIntervalFromEnv(),
    ...(options.gcFirstSweepMs !== undefined ? { firstSweepMs: options.gcFirstSweepMs } : {}),
  });

  /**
   * **The bytes, checked on a clock** — the other half of the GC's argument.
   *
   * The sweeper above removes what nothing names. This one sends what nothing
   * has: a blob is not an Operation, so it does not replicate, and anything
   * that stops `putBlob`'s hand-push leaves the op replicated and the bytes
   * behind in silence. `reconcileBlobs` could always find that; it just only
   * ever ran when somebody typed `isocan blobs`, which is to say only after a
   * teammate had already been shown "blob not found" under a screen.
   *
   * Same clock and same reasoning as the GC: the instance is the right one,
   * because bytes only fall behind while this daemon is writing. The first
   * sweep matters most and is the one that would have caught this — it looks
   * at what was lost while the daemon was NOT running.
   */
  const blobKeeper = workstation
    ? startBlobKeeper({
        engine,
        assignments: () => workstation.homes.assignments(),
        intervalMs: options.blobCheckIntervalMs ?? 10 * 60_000,
        ...(options.blobCheckFirstMs !== undefined ? { firstSweepMs: options.blobCheckFirstMs } : {}),
        log: (message: string) => app.log.info(message),
      })
    : null;

  await fs.mkdir(home, { recursive: true });
  await fs.writeFile(
    daemonFile(home),
    JSON.stringify({ pid: process.pid, port, startedAt: new Date().toISOString() }, null, 2),
  );

  const close = async () => {
    presence.close();
    // Drain active job polls and pending `jobs.json` writes before tearing down
    // the engine and store — same guarantee as the sweeper below.
    await jobs.close();
    // The sweeper first, and awaited: an interval that survives its daemon is
    // the shape of handle this file has already paid for twice (the sockets,
    // and the writes `engine.settled()` exists to catch). Stopping it before
    // anything else closes means no tick can enqueue work behind a store that
    // is on its way down; awaiting it means the tick already running has
    // finished asking for any.
    await sweeper.stop();
    // The blob keeper on the same terms: it UPLOADS, so shutdown may not race
    // past a sweep that is mid-push.
    if (blobKeeper) await blobKeeper.stop();
    // The metadata repair, on the same terms and for the same reason: it is a
    // writer, so shutdown may not race past it. Setting the flag first cuts it
    // short at the next canvas instead of making `close()` wait out a large
    // home; awaiting it means the canvas it was already on is finished and its
    // `.tmp-*` renamed away before anything below tears the store down.
    backfilling = false;
    await backfilled;
    // The home connections first, and before the store: they are the one thing
    // here that is still WRITING (an entry may be mid-apply), and a socket
    // left open is a process that never exits — which phase 4's finding
    // already paid for once. All of them, together: `workstation.close()` is
    // where `homeLink.close()` used to be, for the same reason.
    if (workstation) await workstation.close();
    closeWebSockets();
    // The content listener holds no writers — its whole route table is a
    // read — so it closes beside the main app with nothing to drain.
    if (contentApp) await contentApp.close();
    await app.close();
    /**
     * The writer, drained — and this is a shutdown GUARANTEE, not tidiness.
     *
     * `app.close()` stops the listener and (with `forceCloseConnections`)
     * destroys the sockets, but destroying a socket does not cancel the
     * handler that was already running behind it: a request that reached
     * `engine.claim` has its work sitting on the single-writer chain, and that
     * work writes to the desk and the store. Without this line `close()`
     * resolved while those writes were still to come, and they landed AFTER
     * `desk.close()` had drained — `FileDesk.setClaims` → `writeFileAtomic`
     * dropping a fresh `.tmp-*` into `desk/` on a daemon that had said it was
     * shut. Under test that surfaced as `ENOTEMPTY … rmdir …/desk`; in a
     * container it is a write racing process exit.
     *
     * `settled()` already exists for exactly this shape of question (the home
     * connection asks it before reading a seq cursor), and it is safe HERE
     * rather than earlier because the home connection is closed above: a
     * forwarded write holds the chain across an HTTP round trip, and
     * `HomeLink.close()`'s abort is what makes that round trip end now instead
     * of in thirty seconds.
     */
    await engine.settled();
    // Only remove the pidfile if it is still OURS — a stop-then-serve race
    // otherwise lets the dying daemon delete its replacement's pidfile.
    try {
      const current = JSON.parse(await fs.readFile(daemonFile(home), "utf8")) as { pid: number };
      if (current.pid === process.pid) await fs.rm(daemonFile(home), { force: true });
    } catch {
      // already gone or unreadable — nothing to clean
    }
    // Last, and after the sockets are shut: the backing flushes whatever it
    // was debouncing and closes whatever it holds open. A cloud home that
    // skipped this would lose the newest snapshot (harmless — the log is
    // truth, boot replays the tail) and keep a gRPC channel alive forever
    // (not harmless — the process never exits).
    await desk.close();
    await store.close();
  };

  return {
    app,
    engine,
    store,
    desk,
    workstation,
    presence,
    jobs,
    leases,
    port,
    birthHome,
    homes,
    sweeps,
    contentBase: routeOptions.contentBase,
    close,
  };
}

// ---------- stale daemons ----------
//
// A daemon that outlives the code it was started from is the worst bug this
// project has: everything answers, nothing errors, and you are talking to
// last week's server. So getting rid of one must never depend on a pidfile
// being right — we ask the port who it is, and believe that first.

/** The pid answering the health route on this port, or null if no daemon is
 * there. The path comes from `healthPath` rather than a literal — this one is
 * always loopback and so always gets `/healthz`, but a constant here is how
 * the next caller copies the wrong one. */
async function daemonPidOn(port: number): Promise<number | null> {
  const base = `http://127.0.0.1:${port}`;
  try {
    const res = await fetch(`${base}${healthPath(base)}`, {
      signal: AbortSignal.timeout(500),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { ok?: boolean; pid?: number };
    return body.ok === true && typeof body.pid === "number" ? body.pid : null;
  } catch {
    return null;
  }
}

async function readPidfile(home: string): Promise<{ pid: number; port: number } | null> {
  try {
    const raw = JSON.parse(await fs.readFile(daemonFile(home), "utf8")) as Record<string, unknown>;
    if (typeof raw.pid !== "number") return null;
    return { pid: raw.pid, port: typeof raw.port === "number" ? raw.port : DEFAULT_PORT };
  } catch {
    return null;
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Is anything at all bound here? Answers the case a healthz probe can't: a
 * daemon wedged badly enough that it holds the socket but not the route. */
function portTaken(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(true));
    probe.listen({ port, host: "127.0.0.1" }, () => probe.close(() => resolve(false)));
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitGone(pids: number[], timeoutMs: number): Promise<number[]> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const left = pids.filter(isAlive);
    if (left.length === 0 || Date.now() > deadline) return left;
    await sleep(25);
  }
}

/**
 * Stop every isocan daemon in the way and don't come back until they're
 * gone: the one answering on `port`, plus whatever this home's pidfile
 * names. SIGTERM first, SIGKILL for anything still breathing. Returns the
 * pids actually stopped.
 */
export async function stopDaemons(
  port: number,
  home: string,
  notify: (message: string) => void = () => {},
): Promise<number[]> {
  const targets = new Set<number>();
  const holder = await daemonPidOn(port);
  if (holder !== null && holder !== process.pid) targets.add(holder);

  // The pidfile is the weaker witness — a bare pid outlives its process and
  // the number gets reused — so only act on it when it corroborates: the
  // daemon still answers on its own recorded port, or something unidentified
  // is holding the port we want and this is our one explanation for it.
  const recorded = await readPidfile(home);
  if (recorded && recorded.pid !== process.pid && isAlive(recorded.pid)) {
    const answersItsOwnPort = (await daemonPidOn(recorded.port)) === recorded.pid;
    if (answersItsOwnPort || (holder === null && (await portTaken(port)))) {
      targets.add(recorded.pid);
    }
  }

  const pids = [...targets];
  for (const pid of pids) {
    notify(`stopping isocan daemon (pid ${pid})`);
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // already gone between the probe and the signal
    }
  }
  const stubborn = await waitGone(pids, 3000);
  for (const pid of stubborn) {
    notify(`daemon ${pid} ignored SIGTERM — killing it`);
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // ditto
    }
  }
  const undead = await waitGone(stubborn, 2000);
  if (undead.length > 0) {
    throw new Error(`could not stop isocan daemon${undead.length > 1 ? "s" : ""} ${undead.join(", ")}`);
  }

  // A pidfile naming nobody is how the next start gets confused; clear it
  // unless a live daemon we didn't touch still owns it.
  const left = await readPidfile(home);
  if (left && (pids.includes(left.pid) || !isAlive(left.pid))) {
    await fs.rm(daemonFile(home), { force: true });
  }
  return pids;
}

/**
 * Die with the process that had us started. A daemon is detached on purpose —
 * that is how it survives the `isocan` command that spawned it — and the price
 * is that nothing reaps one when a run ends the way runs actually end: the
 * terminal closes, the session goes away, someone SIGKILLs the lot. The
 * `afterEach` that would have called `stopDaemons` never gets to run, and the
 * daemon keeps answering on its port, out of a temp home that was deleted
 * hours ago, until you go looking in `ps`.
 *
 * So ISOCAN_DAEMON_GUARD_PID names a process this daemon has no business
 * outliving. Nothing sets it in normal use; the test setup file points it at
 * the vitest worker, and it reaches here for free because tests hand
 * `{ ...process.env }` to the CLI and `ensureDaemon` passes that on.
 */
function guardedBy(pid: number | undefined, stop: () => void): void {
  if (pid === undefined) return;
  const watch = setInterval(() => {
    if (!isAlive(pid)) stop();
  }, 1000);
  // Never the reason this process stays up — only ever the reason it goes down.
  watch.unref();
}

/** The pid to die with, if we were given a usable one. Our own doesn't count:
 * an in-process daemon already shares its fate. */
function guardPid(): number | undefined {
  const raw = process.env.ISOCAN_DAEMON_GUARD_PID;
  if (raw === undefined) return undefined;
  const pid = Number(raw);
  return Number.isInteger(pid) && pid > 0 && pid !== process.pid ? pid : undefined;
}

/** Long-running entrypoint with signal handling. */
export async function runDaemon(options: RunDaemonOptions = {}): Promise<Daemon> {
  const port = options.port ?? DEFAULT_PORT;
  const home = options.home ?? isocanHome();
  const notify = options.notify ?? ((message: string) => console.log(message));
  if (options.takeover) {
    const stopped = await stopDaemons(port, home, notify);
    if (stopped.length > 0) notify(`took over port ${port} from ${stopped.join(", ")}`);
  }
  let daemon: Daemon;
  try {
    daemon = await startDaemon({ ...options, port, home });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EADDRINUSE") throw err;
    // Name the squatter: another daemon that just won the race reads very
    // differently from a foreign process sitting on the port.
    const other = await daemonPidOn(port);
    throw new Error(
      other !== null
        ? `another isocan daemon (pid ${other}) already holds port ${port}`
        : `port ${port} is held by something that is not an isocan daemon — free it, or set ISOCAN_PORT to another port`,
    );
  }
  // Say the bound interface, not a guess at it: "listening on 127.0.0.1" out
  // of a container that is in fact wide open is the kind of log line that gets
  // believed for a year.
  const bound = daemon.app.server.address();
  const where = bound && typeof bound !== "string" ? bound.address : "127.0.0.1";
  console.log(`isocan daemon listening on http://${where}:${daemon.port}`);
  /**
   * What kind of daemon this is, said out loud at boot — and since phase 10.3
   * that is no longer one of two things. A daemon is the home of some canvases
   * and a replica for others, so what gets said is the birth default (where
   * the next canvas goes) and how many canvases are somewhere else.
   *
   * Still said, and still at boot, for the original reason: a daemon that
   * stopped serving pages for a canvas without saying so is a canvas that
   * "just stopped opening in the browser", and a design decision nobody is
   * told about reads as a bug.
   */
  if (daemon.birthHome !== null) {
    console.log(
      `isocan: canvases born here are born at ${daemon.birthHome} — serving ops to CLIs, and pages only for the canvases this daemon is the home of`,
    );
    // And whether that address is actually answering, said once, in the
    // background so a home that is down never delays a boot. A daemon pointed
    // at a typo'd address otherwise behaves exactly like one pointed at a home
    // that happens to be busy — every write refused, nothing on screen
    // explaining why. The probe goes through `healthPath`, so it asks a hosted
    // home the path Google's frontend will forward rather than the one it
    // swallows (phase 5's finding). This is why the birth default keeps an
    // open link even with no canvas assigned to it — see `HomeLinks.start`.
    void daemon.homes?.link(daemon.birthHome)?.reachable().then((up) => {
      console.log(
        up
          ? `home ${daemon.birthHome} is answering`
          : `WARNING: home ${daemon.birthHome} is NOT answering — reads work from the local copy, writes to canvases that live there will be refused until it does`,
      );
    });
  }
  /**
   * Exit, whatever `close()` does — and say so honestly if it went wrong.
   *
   * This used to be `close().then(() => process.exit(0))` with no catch, so a
   * rejection from `desk.close()` or `store.close()` left the process alive
   * with its handlers detached: a daemon that has stopped serving and will not
   * die. That is not a hypothetical shape. It is exactly the condition that
   * makes `stopDaemons` escalate to SIGKILL, and chasing a flake caused BY
   * that escalation is how this line got read at all.
   *
   * Exit 1 rather than 0 when the shutdown failed, because a close that could
   * not flush is not a clean shutdown and a process that reports success is a
   * process nobody investigates. The error goes to the log first: on a hosted
   * home that log line is the only witness.
   *
   * What this still does not cover, named rather than fixed: a `close()` that
   * never SETTLES hangs the same way. A watchdog that exits regardless after a
   * grace period is the answer if that is ever observed — it is not, today,
   * and a timer that kills a daemon mid-flush would be its own bug.
   */
  const shutdown = () => {
    void daemon
      .close()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error("isocan: shutdown failed to complete cleanly:", err);
        process.exit(1);
      });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
  guardedBy(guardPid(), shutdown);
  return daemon;
}
