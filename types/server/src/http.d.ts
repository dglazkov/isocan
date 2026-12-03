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
import type { JudgmentOptions } from "./judgment.js";
import type { SummaryOptions } from "./summaries.js";
import type { TextOptions } from "./text.js";
import type { ModuleSeams } from "./module-routes.js";
import type { JobManager } from "./jobs.js";
import { type KeyRouteOptions } from "./key-routes.js";
import type { UserKeyStore } from "./user-keys.js";
import type { UserModelSettingsStore } from "./user-model-settings.js";
import { LeaseManager } from "./leases.js";
import type { FastifyInstance } from "fastify";
import { Engine } from "./engine.js";
import { type AuthConfig, type ProxyAuthConfig, type SigningKeys } from "./attest.js";
import { Refusals } from "./takedowns.js";
import type { SocketCensus } from "./ws.js";
import { SweepHub } from "./sweep.js";
import type { Store } from "./store.js";
import type { BadgeRecord, Desk } from "./desk.js";
import { PresenceHub } from "./presence.js";
import type { ParkCursors } from "./park.js";
import { RcHolds } from "./rc-holds.js";
import { type ContentSigning } from "./content.js";
import type { Workstation } from "./workstation.js";
declare module "fastify" {
    interface FastifyRequest {
        /** The badge this request presented, resolved once by the door hook. */
        badge: BadgeRecord | null;
    }
}
/**
 * How a blob may be cached — and **`private` is phase 9's, not decoration.**
 *
 * A blob's bytes are immutable by construction (the URL is their hash), so a
 * year is the honest freshness. What changed is who may hold the copy. The
 * route now requires a badge and an admission, and the hosted home sits behind
 * a Cloud CDN backend running `--cache-mode=USE_ORIGIN_HEADERS`
 * (`infra/80-load-balancer.sh`) — which means *this header* is what decides
 * whether the edge keeps a copy. A shared cache holding a credentialed
 * response would hand a swept badge exactly the bytes it was just expelled
 * from, and it would do it without the request ever reaching the door: a
 * closed route with an open back gate.
 *
 * `private` keeps the browser cache, which is the one that matters for a
 * canvas full of images being panned around, and gives up the edge copy. That
 * is the cost of closing the route, paid in bandwidth rather than in
 * correctness, and it is the right way round.
 */
/**
 * **What the static file server calls each thing it serves.**
 *
 * Exported so its guard can import it rather than restate it: a test that
 * spells the map out a second time is a test of its own copy
 * (`docs/reviews/lessons.md` #5). `packages/server/test/statictypes.test.ts`
 * holds it to every extension under `packages/web/public/`.
 */
export declare const STATIC_TYPES: Record<string, string>;
export interface RouteOptions {
    /** The home's judge (`judgment.ts`): its key, rate and transport. Absent,
     * the key is `TYPESAFE_API_KEY`, else `keys.json`, read per call. */
    judgment?: JudgmentOptions;
    /** The home's text model (`text.ts`): its key, provider, rate and transport.
     * Absent, the key is `ISOCAN_TEXT_API_KEY`, else `keys.json`, read per call. */
    text?: TextOptions;
    /** Semantic Zoom's summaries (`summaries.ts`): the quiet period, the model, the bound and the clock. Absent, the production defaults. */
    summaries?: SummaryOptions;
    /** The talk module's Gemini Live tokens (its `./server` half, mounted by `module-routes.ts`): its key, rate and
     * transport. Absent, the key is `GEMINI_API_KEY`, else `keys.json`, read per call. */
    liveToken?: ModuleSeams;
    /** The mood board's image model (its `./server` half, mounted by `module-routes.ts`): its key, model, rate,
     * transport and how `sharp` loads. Absent, the key is `GEMINI_API_KEY`, else `keys.json`, read per call. */
    image?: ModuleSeams;
    /** Generic per-module seams keyed by module slug, forwarded to `ServerModuleEntry.seams`. */
    modules?: Readonly<Record<string, ModuleSeams>>;
    /** The machine-local key routes (`key-routes.ts`): the environment and the
     * provider transport they read. Absent, `process.env` and `fetch`. */
    keys?: KeyRouteOptions;
    /** Per-user BYOK sealed key store (`user-keys.ts`): serves `/api/me/keys` and overrides home keys per call. */
    userKeys?: UserKeyStore | null;
    /** Per-account mirrored model & thinking preferences (`user-model-settings.ts`; OS1 ADR 0329). */
    userModelSettings?: UserModelSettingsStore | null;
    /** The home's async job manager (`jobs.ts`, Open Stitch phase 0.2). */
    jobs?: JobManager;
    /** Ephemeral 30-second soft node leases (`leases.ts`, Open Stitch phase 2A). */
    leases?: LeaseManager;
    /**
     * **The local workstation seam** (`Workstation | null`).
     *
     * Holds single-user machine state (`keys.json`, `identity.json`, `google.json`,
     * `dirs.json`, `modules/`) and outbound replica state (`homes.json`, `HomeLinks`).
     * Present on a local daemon (`FileWorkstation`) and `null` on a hosted home
     * (`ISOCAN_STORE=cloud` or `servesWorld: true`), so a hosted home has no
     * object to become a replica through, spend local keys from, or bind local
     * directories in.
     */
    workstation?: Workstation | null;
    /**
     * Where a sweep's per-badge outcomes go (roles design, "Reaching an open
     * socket"): the daemon hands the same hub to `ws.ts`, which tells the
     * re-rooted their new rung and closes the expelled. Absent in a test that
     * constructs routes alone, in which case one is made and nobody listens.
     */
    sweeps?: SweepHub;
    /**
     * **Does this daemon serve the world?** What the bind says, stated rather
     * than sniffed: `daemon.ts` derives it from the address it was told to listen
     * on, and absent it the socket is read (`loopbackBound`).
     *
     * It decides whether discovery uses the machine's local trust or the
     * hosted boundary, and exists as an option because a test cannot bind
     * `0.0.0.0` to find out. Binding wide from a test opens a port to the
     * network, and with `SO_REUSEADDR` it can be handed a port another suite
     * already holds on `127.0.0.1`, after which the two daemons trade requests.
     */
    servesWorld?: boolean;
    /**
     * The content origin's base URL, or null/absent when none exists — which
     * is every daemon at stage 1 of the content-origin plan. The daemon sets
     * this from the content listener it actually started (stage 2), never from
     * configuration alone: an advertised base is a base that answers. It is
     * what `GET /api/serving` reports and nothing else reads it.
     */
    contentBase?: string | null;
    /**
     * **The hosted content origin's host** (`ISOCAN_CONTENT_HOST` —
     * `isocan.store`), or null/absent on every local shape, where the content
     * origin is a second listener instead.
     *
     * Cloud Run exposes one `$PORT`, so on the hosted shape this ONE app
     * answers for both origins and the Host header is the seam. Two things
     * read it: the door hook, which lets a content request past the badge and
     * refuses it everything but blob bytes; and the blob route itself, which
     * decides its CSP, its cache header and whether to demand a signature.
     */
    contentHost?: string | null;
    /**
     * **How a content read proves it may have these bytes** (stage 4b), or
     * null/absent where none is required — which is every local home, and the
     * hosted home until its content host is configured.
     */
    contentSigning?: ContentSigning | null;
    /**
     * **The attester this home has borrowed**, or null when it has borrowed
     * none — which is every local daemon and is not a defect.
     *
     * Configuration reaching the routes the way `homeUrl` does, and for the same
     * reason: what a home can VERIFY is innkeeper configuration, not a
     * per-invocation choice, and it must be answerable without a rebuild. It
     * decides three things: whether `email:` may be granted here, what the
     * browser is handed to sign in with, and which canvas a presented token is
     * checked against. See `attest.ts` for why that is one value and not a
     * boolean somebody could set wrongly.
     */
    auth?: AuthConfig | null;
    /** Trusted reverse-proxy identity header configuration (`ISOCAN_PROXY_EMAIL_HEADER`). */
    proxyAuth?: ProxyAuthConfig | null;
    /**
     * **The addresses this home calls its operator** (operator phase 1), or
     * absent/empty for none — which is every daemon in this repo.
     *
     * Configuration reaching the routes the way `auth` does, and inseparable
     * from it: a list with no attester cannot be proved, and an attester with no
     * list recognises nobody. `operatorAbsence` in `operator.ts` is the one
     * reader that holds both and says which is missing.
     */
    operators?: readonly string[];
    /**
     * **How many sockets are open on a canvas right now**, for the reach
     * `isocan operator show` prints. Absent in a caller that wired the routes
     * without a socket layer, and then the number is simply absent rather than
     * a confident zero — see `SocketCensus`.
     */
    sockets?: SocketCensus;
    /**
     * Where the public keys a presented token is checked against come from.
     * Defaults to Google's published endpoint; see `SigningKeys` in `attest.ts`
     * for why this is configuration and what it buys.
     */
    signingKeys?: SigningKeys;
    /**
     * The durable park cursor (on-demand phase 1) — one row per actor per
     * canvas, adopted by the newest park. Absent only in a caller that wired
     * the routes by hand; the daemon always supplies one, and the park routes
     * answer 501 without it rather than inventing a home directory to write in.
     */
    park?: ParkCursors;
    /**
     * The rc hold/ask registry (agent-custody). Shared with the WS layer (which
     * mirrors what member daemons relay) and the home-links (which relay this
     * daemon's own holds up) — so the daemon supplies one instance; a caller
     * that wires routes by hand gets a private registry, which is the same
     * behavior the inline map gave it.
     */
    rc?: RcHolds;
    /**
     * **What this home refuses at the door** — takedowns (operator phase 2) and
     * home-scope refusals (operator phase 6), in one registry read on every
     * canvas-scoped request, every upgrade, and every mint.
     *
     * Shared with the WS layer and the mint meter, so the daemon supplies one
     * instance and three readers of one list cannot come to three answers. A
     * caller that wires routes by hand gets a private, empty one — nothing is
     * down and nobody is refused, which is the truth about a home that has no
     * operator.
     */
    refusals?: Refusals;
}
export declare function registerRoutes(app: FastifyInstance, engine: Engine, store: Store, desk: Desk, presence: PresenceHub, options?: RouteOptions): void;
