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

import { promises as fs, realpathSync } from "node:fs";
import { spawn } from "node:child_process";
import { existsSync, openSync } from "node:fs";
import path from "node:path";
import { packageBin, packageRoot } from "@isocan/core/packageroot";
import type { Agent, Dispatcher } from "undici";
import { isLoopbackBase, runWithRetryMark } from "@isocan/core";
import type { BadgeStore, SourceRequestContext } from "@isocan/core";
import { fileBadgeStore, gatewayBaseFor, homeAuthFor, paths, plausibleSha, upgradeVerdict } from "@isocan/server";
import { authHeaderFetch } from "./auth-helper.ts";
import { isBadgeUpstream } from "./identity.ts";
import { harnessSessions } from "./harness.ts";
import { DaemonRoutes, platformFetch, type Health } from "./routes.ts";

type UndiciModule = typeof import("undici");
let undiciPromise: Promise<UndiciModule> | null = null;

/**
 * Load `undici` lazily so commands that never talk over HTTP (e.g. `--version`,
 * `--help`) do not read and parse the ~1.4 MB undici bundle chunk at startup.
 */
function loadUndici(): Promise<UndiciModule> {
  if (!undiciPromise) {
    undiciPromise = import("undici").then((raw) => {
      // esbuild splits a dynamically imported CJS package behind `export default`,
      // while Node's native ESM loader exposes named exports alongside `default`.
      const mod =
        typeof raw.Agent === "function"
          ? raw
          : ((raw as unknown as { default?: UndiciModule }).default ?? raw);
      if (
        process.env.https_proxy?.trim() ||
        process.env.HTTPS_PROXY?.trim() ||
        process.env.http_proxy?.trim() ||
        process.env.HTTP_PROXY?.trim()
      ) {
        mod.setGlobalDispatcher(new mod.EnvHttpProxyAgent({ proxyTunnel: false }));
      }
      return mod;
    });
  }
  return undiciPromise;
}

const upstreamBadgeStore: BadgeStore = {
  upstream: true,
  async read() {
    return null;
  },
  async keep() {},
};

async function defaultSessionKey(home: string): Promise<string | null> {
  const present = await harnessSessions(home);
  const primary = present.find((s) => s.deliberate) ?? present[0];
  if (!primary || primary.harness.toLowerCase() === "agent") return null;
  return primary.key;
}

/**
 * The proxy URL configured in `env` for `base`, or `null` when none is set or
 * `NO_PROXY` / `no_proxy` excludes the target host and port.
 */
function proxyForBase(base: string, env: NodeJS.ProcessEnv = process.env): string | null {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return null;
  }
  const raw =
    url.protocol === "https:"
      ? (env.https_proxy ?? env.HTTPS_PROXY ?? env.http_proxy ?? env.HTTP_PROXY)
      : (env.http_proxy ?? env.HTTP_PROXY ?? env.https_proxy ?? env.HTTPS_PROXY);
  const proxy = raw?.trim();
  if (!proxy) return null;
  const noProxy = (env.no_proxy ?? env.NO_PROXY ?? "").trim();
  if (noProxy === "*") return null;
  if (noProxy) {
    const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    const port = Number.parseInt(url.port, 10) || (url.protocol === "https:" ? 443 : 80);
    for (const part of noProxy.split(/[,\s]+/)) {
      if (!part) continue;
      const m = /^(.+):(\d+)$/.exec(part);
      const entryHost = (m ? m[1]! : part)
        .replace(/^\*?\./, "")
        .replace(/^\[|\]$/g, "")
        .toLowerCase();
      const entryPort = m ? Number.parseInt(m[2]!, 10) : 0;
      if (entryPort && entryPort !== port) continue;
      if (host === entryHost || host.endsWith(`.${entryHost}`)) return null;
    }
  }
  return proxy;
}

/**
 * Plain HTTP/1.1 forward-proxy dispatcher for local sidecar proxies (`127.0.0.1` / `localhost`)
 * that originate the upstream TLS / client-certificate connection themselves (`proxyTunnel: false`).
 *
 * `undici`'s `EnvHttpProxyAgent({ proxyTunnel: false })` only skips `CONNECT` for `http:` targets
 * and still issues `CONNECT` for `https:` URLs (`shouldProxyTunnel` in `proxy-agent.js`). When a
 * loopback proxy terminates/originates TLS on the client's behalf, sending `CONNECT` + a second TLS
 * handshake fails with `ERR_SSL_WRONG_VERSION_NUMBER`; forwarding origin-form HTTP/1.1 with
 * `Host: <target-host>` over loopback lets the local proxy attach its client certificate and speak
 * TLS upstream.
 */
function originatingProxyDispatcher(mod: UndiciModule, proxyUrl: string): Dispatcher {
  return new mod.Pool(proxyUrl).compose((dispatch) => (opts, handler) => {
    const { host } = new URL(String(opts.origin));
    const headers =
      opts.headers && typeof opts.headers === "object" && !Array.isArray(opts.headers)
        ? { ...(opts.headers as Record<string, string | string[] | undefined>), host }
        : { host };
    return dispatch({ ...opts, headers }, handler);
  });
}

function proxyFetch(base: string, proxyUrl: string, proxyTunnel?: boolean): typeof fetch {
  if (proxyTunnel === false && (!isLoopbackBase(proxyUrl) || !proxyUrl.toLowerCase().startsWith("http://"))) {
    return async () => {
      throw new Error(
        `refusing proxyTunnel: false for non-loopback httpProxy ${proxyUrl} (for ${base})`,
      );
    };
  }
  let dispatcher: Dispatcher | null = null;
  return async (input, init) => {
    try {
      const mod = await loadUndici();
      dispatcher ??=
        proxyTunnel === false
          ? originatingProxyDispatcher(mod, proxyUrl)
          : new mod.EnvHttpProxyAgent({
              httpProxy: proxyUrl,
              httpsProxy: proxyUrl,
              noProxy: "",
              proxyTunnel: false,
            });
      return (await mod.fetch(input as Parameters<UndiciModule["fetch"]>[0], {
        ...(init as Parameters<UndiciModule["fetch"]>[1]),
        dispatcher,
      })) as unknown as Response;
    } catch (err) {
      if (err instanceof Error) {
        const cause = (err as { cause?: { code?: string; message?: string } }).cause;
        const detail = cause?.code ?? cause?.message ?? err.message;
        err.message = `could not reach proxy ${proxyUrl} (for ${base}): ${detail}`;
      }
      throw err;
    }
  };
}

function gatewayFetch(base: string, gatewayUrl: string): typeof fetch {
  return (input, init) => {
    const matchesBase =
      typeof input === "string" &&
      (input === base || input.startsWith(`${base}/`) || input.startsWith(`${base}?`));
    const rewritten = matchesBase ? `${gatewayUrl}${input.slice(base.length)}` : input;
    return platformFetch(rewritten, init);
  };
}

/**
 * **A SYN that goes nowhere costs a second, not eight** — the product half of
 * the flake family's 3 Sep fix (`docs/research/2026-08-29-the-flake-family.md`).
 *
 * A loopback connect is the kernel's own work: measured at 1ms even against a
 * daemon whose event loop is blocked for five seconds, because the kernel
 * completes the handshake and the process only accepts afterwards. So on this
 * machine a connect that takes longer than a moment is not a slow daemon, it
 * is a SYN that was dropped or parked — and the kernel's retransmit ladder
 * then holds it for ~7.8s, measured, past every budget the product has.
 * Nothing recovers it, because `request` makes one attempt: what a person
 * types gets `error: fetch failed` after eight seconds from a daemon that was
 * alive the whole time.
 *
 * **Why a retry here is safe when an abort would not be.** The rule is
 * `test/setup.ts`'s and it is the reason that fix was possible at all: a
 * retry is allowed only when nothing reached the server, and an `AbortError`
 * carries no syscall — it cannot tell a connect that never completed from a
 * POST already on the wire, so retrying on it would let an op land twice.
 * `Agent({ connect: { timeout } })` bounds the TCP connect ALONE and fails it
 * with `UND_ERR_CONNECT_TIMEOUT`, which by construction means no request was
 * ever written. That is the whole licence, and it is why the deadline is on
 * the connect and not on the request.
 *
 * **Why only loopback.** Over a network the same connect is an RTT away —
 * 34-45ms to the hosted homes, measured — and on a bad link it is seconds.
 * A deadline that is generous on this machine would refuse a slow link that
 * was working, and a remote base has no 7.8s ladder to escape in the first
 * place, so it keeps today's behaviour exactly: the platform's fetch, one
 * attempt, no deadline. `isLoopbackBase` is the same question `healthPath`
 * asks, asked once.
 *
 * **The numbers, and what they really are.** 1.2s per attempt inside a 3s
 * budget, the pair the suite proved. undici's connect deadline runs on its
 * own ~500ms timer wheel (`setupConnectTimeout` calls `setFastTimeout`, which
 * never takes the native path), so the deadline is quantized: 1.2s fires at
 * about 1.5s, and asking for less than a second buys nothing. Two or three
 * attempts fit the budget, and a connect that lands on the second returns in
 * ~1.6s where today it is a hard failure at 7.8s.
 */
const CONNECT_BUDGET_MS = 3000;
const CONNECT_ATTEMPT_MS = 1200;

let connectBounded: Agent | null = null;

/**
 * **A connect that TIMED OUT, and nothing else** — undici's own word for the
 * deadline above, plus the kernel's for the ladder it replaces. Both mean, by
 * construction, that no byte was written, which is what makes replaying the
 * request safe.
 *
 * `ECONNREFUSED` is deliberately NOT here, though `test/setup.ts` retries on
 * it. It is equally provable and equally safe — and it is also the answer for
 * a daemon that simply is not running, which is instant today and would
 * become three seconds of hopeful sleeping before the same failure. The suite
 * wants that (its daemons are always coming back); a person at a terminal
 * does not. The thing being bought here is the 7.8s ladder, so the predicate
 * is exactly the ladder.
 */
function neverLeftThisMachine(err: unknown): boolean {
  const cause = (err as { cause?: { syscall?: string; code?: string } }).cause;
  return (
    cause?.code === "UND_ERR_CONNECT_TIMEOUT" ||
    (cause?.syscall === "connect" && (cause.code === "ETIMEDOUT" || cause.code === "ECONNRESET")) ||
    (cause?.syscall === "write" && cause.code === "EPIPE")
  );
}

/*
 * **macOS 27 resets where macOS 26 dropped** (measured 6 Oct 2026, Darwin
 * 27.0). A full accept queue on a stopped or busy listener used to swallow
 * the SYN, which is the 7.8s ladder above. Darwin 27 answers it with a reset
 * instead: most attempts fail at once with `connect ECONNRESET`, and some
 * report connected and are reset a millisecond later, so the first write
 * fails with `EPIPE`. Neither reached the daemon — a reset connect never
 * completed, and an EPIPE is the kernel refusing the request's bytes, so the
 * daemon never held a whole request to act on. Both are the same licence as
 * the timeout, and without them the recovery this file exists for — a
 * connect that becomes possible inside the budget — fails on the first
 * attempt on every Mac that has updated. `read ECONNRESET` is deliberately
 * NOT here: by then the request may have been read.
 */

/**
 * The loopback fetch: connect-bounded, retried inside a clock budget, and —
 * when it does give up — carrying the sentence a person can act on.
 *
 * `TypeError: fetch failed` names no address, no syscall and no duration;
 * the flake family spent a week undifferentiated on that message alone, and
 * `error: fetch failed` is what the CLI prints today for every one of these.
 * What replaces it says which daemon, what happened to the connection, and
 * that it was tried more than once — so the next occurrence in somebody's
 * terminal is evidence rather than another sighting.
 */
function boundedFetch(base: string): typeof fetch {
  return async (input, init) => {
    init?.signal?.throwIfAborted();
    const mod = await loadUndici();
    connectBounded ??= new mod.Agent({ connect: { timeout: CONNECT_ATTEMPT_MS } });
    const started = Date.now();
    for (let attempt = 0; ; attempt++) {
      init?.signal?.throwIfAborted();
      try {
        const retriesLeft = Date.now() - started < CONNECT_BUDGET_MS ? 1 : 0;
        return (await runWithRetryMark(
          { attempt, retriesLeft, signal: init?.signal },
          () =>
            mod.fetch(input as Parameters<UndiciModule["fetch"]>[0], {
              ...(init as Parameters<UndiciModule["fetch"]>[1]),
              dispatcher: connectBounded!,
            }),
        )) as unknown as Response;
      } catch (err) {
        const spent = Date.now() - started;
        if (!neverLeftThisMachine(err) || spent >= CONNECT_BUDGET_MS) {
          if (neverLeftThisMachine(err)) {
            const cause = (err as { cause?: { code?: string } }).cause;
            (err as Error).message =
              `could not reach the daemon at ${base} — ` +
              (cause?.code === "EPIPE" ? "the connection was reset before the request was written " : "the connection was never made ") +
              `(${cause?.code ?? "?"}, ${attempt + 1} attempt${attempt === 0 ? "" : "s"} in ` +
              `${(spent / 1000).toFixed(1)}s). Nothing was sent, so nothing landed twice; ` +
              `"isocan status" says whether a daemon is there.`;
          }
          throw err;
        }
        // Lengthen the pause the way the suite's does: a machine that could
        // not answer a SYN now is likely to be busy a millisecond from now.
        await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
      }
    }
  };
}

/**
 * **The Node-only half of the client** — how a daemon comes to exist on this
 * machine, layered over the typed route surface it then speaks to.
 *
 * The split is `routes.ts`'s to explain (and `boundary.test.ts`'s to hold):
 * everything here may spawn processes and read the managed-install layout,
 * and nothing in `DaemonRoutes` may.
 */
export class DaemonClient extends DaemonRoutes {
  /** The client home directory: where this machine's badge, daemon log and
   * managed builds live. The route surface takes the badge store alone. */
  readonly home: string;
  /** True when this client speaks directly to a remote home with no local
   * daemon in front of it (`direct` mode). In that arrangement the remote
   * home's `/api/healthz` carries no `upgrade` field of its own, so
   * `probeHealth` computes the verdict against this CLI's build stamp. */
  direct = false;

  constructor(base: string, home: string, lifetime?: AbortSignal, sourceContext?: SourceRequestContext) {
    const homeAuth = homeAuthFor(base, home);
    super(
      base,
      isBadgeUpstream() || homeAuth !== null ? upstreamBadgeStore : fileBadgeStore(home, base),
      lifetime,
      sourceContext,
    );
    this.home = home;
    if (!isBadgeUpstream()) {
      this.useSessionKey(() => defaultSessionKey(this.home));
    }
    const gateway = gatewayBaseFor(this.base, this.home);
    if (gateway) {
      const via = gatewayFetch(this.base, gateway);
      this.fetcher = via;
      this.probeFetcher = via;
    } else {
      const proxy = homeAuth?.httpProxy ?? proxyForBase(this.base);
      if (proxy) {
        const via = proxyFetch(this.base, proxy, homeAuth?.httpProxy ? homeAuth.proxyTunnel : undefined);
        this.fetcher = via;
        this.probeFetcher = via;
      } else if (isLoopbackBase(this.base)) {
        this.fetcher = boundedFetch(this.base);
      }
    }
    if (homeAuth?.authHeaderCommand) {
      this.fetcher = authHeaderFetch(this.base, this.home, homeAuth, this.fetcher);
      this.probeFetcher = authHeaderFetch(this.base, this.home, homeAuth, this.probeFetcher);
    }
  }

  override async probeHealth(
    timeoutMs = 5_000,
  ): Promise<{ ok: true; health: Health } | { ok: false; why: string }> {
    const res = await super.probeHealth(timeoutMs);
    if (res.ok && this.direct && !res.health.upgrade) {
      const verdict = upgradeVerdict({
        url: this.base,
        commit: plausibleSha(typeof res.health.commit === "string" ? res.health.commit : undefined),
        builtAt: typeof res.health.builtAt === "string" ? res.health.builtAt : null,
      });
      if (verdict) return { ok: true, health: { ...res.health, upgrade: verdict } };
    }
    return res;
  }

  /**
   * **A blob, as the bytes Node code reads.** The route
   * surface answers a `Uint8Array`, because `isocan/rc` hands that surface to
   * hosts that have no `Buffer`; the CLI and the modules read what this
   * returns with `.toString("utf8")`, so the Node half wraps the same memory
   * — a view, not a copy.
   */
  override async downloadBlob(canvasId: string, blobHash: string, signal?: AbortSignal): Promise<Buffer> {
    const bytes = await super.downloadBlob(canvasId, blobHash, signal);
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  /**
   * **Which copy a daemon started from here should run** (auto-upgrade phase
   * 4). Normally this one — the process asking for a daemon is the obvious
   * candidate to provide it. On a MANAGED install it is `current` instead,
   * and that difference is one of the phase's three idle points: starting a
   * daemon is a fresh process either way, so it is a free moment to land on
   * whatever build the machine has since flipped to. It is also what makes a
   * parked agent's reconnect land on the new build, because `isocan wait`
   * calls `ensureDaemon` when its daemon goes away.
   *
   * Gated on this copy being managed, and that gate is the whole of the care
   * here. A CHECKOUT must keep starting the daemon it built, whatever
   * `~/.isocan/current` happens to point at — a developer whose daemon quietly
   * came up on a release build instead of their own working tree would spend
   * an afternoon on it. Same for a global install nobody has adopted.
   *
   * The bin named is the CLI's, from this package's sibling — the daemon is
   * `isocan serve`, and the packages travel together (iso-api phase 1 moved
   * this file one workspace over; the relative reach to the bin is the same in
   * a checkout and in an install, which is the workspace-loader's own
   * argument).
   */
  private daemonBin(): string {
    const root = packageRoot();
    const own = packageBin(root);
    if (shaOfRoot(this.home, root) === null) return own;
    const installed = path.join(paths.currentLink(this.home), "node_modules/isocan");
    const current = packageBin(installed);
    return existsSync(current) ? current : own;
  }

  /** Start the daemon detached if it isn't answering, then wait for healthz. */
  async ensureDaemon(): Promise<void> {
    this.lifetime?.throwIfAborted();
    if (await this.health()) return;
    this.lifetime?.throwIfAborted();
    const cliBin = this.daemonBin();
    await fs.mkdir(this.home, { recursive: true });
    this.lifetime?.throwIfAborted();
    const log = openSync(paths.daemonLogFile(this.home), "a");
    const port = new URL(this.base).port;
    spawn(process.execPath, [cliBin, "serve", "--foreground"], {
      detached: true,
      stdio: ["ignore", log, log],
      env: { ...process.env, ISOCAN_PORT: port, ISOCAN_HOME: this.home },
    }).unref();
    /**
     * **How long to wait for a daemon that is starting.**
     *
     * It was five seconds, and five seconds is a guess about a machine. On a
     * busy laptop — a test suite running, a build, several agents — a daemon
     * takes longer than that to answer, and every caller of this reads the
     * throw as "there is no daemon" and goes on to do less.
     *
     * `isocan setup` was the worst of them: it gates the whole command on
     * this, so a slow start meant no home written, no pass redeemed, nobody
     * admitted — and exit 0. Found through a test that was flaky because the
     * product was fragile, which is the useful kind of flaky.
     *
     * Costs nothing when a daemon is already there: `health()` answers on the
     * first pass and this loop never runs a second time. What it lengthens is
     * only the wait for one that is genuinely on its way, and the case it
     * makes slower — no daemon at all, ever — still fails, with the log path,
     * which is the trade this repo makes everywhere: a slow failure beats a
     * cheerful wrong answer.
     */
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      this.lifetime?.throwIfAborted();
      if (await this.health(1000)) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`daemon did not come up on ${this.base} — see ${paths.daemonLogFile(this.home)}`);
  }
}

/** `realpath`, falling back to `resolve` for a path that does not exist yet.
 * Shared with the CLI's `upgrade.ts` and `managed.ts`, which compare the same
 * kind of pair. */
export function resolved(target: string): string {
  try {
    return realpathSync(path.resolve(target));
  } catch {
    return path.resolve(target);
  }
}

/**
 * The build a path belongs to, or null when it is outside `builds/`.
 *
 * **Both sides are resolved through their symlinks first, and that is the
 * whole of the care here.** A daemon reports `buildStamp().root`, which node
 * has already realpath'd on its way to loading the module; `ISOCAN_HOME` is
 * whatever a person or a test typed. On macOS those two spellings differ for
 * every temporary directory in existence — `/tmp` is a symlink to
 * `/private/tmp`, `$TMPDIR` to `/private/var/folders/…` — so comparing them
 * literally answers "not one of ours" about a tree that plainly is, and the
 * consequence of that wrong answer is deleting a build out from under a
 * running daemon. Found by a test that started a real process and asked.
 *
 * It lives here rather than with the rest of the upgrade machinery in the
 * CLI's `managed.ts` because `daemonBin` above is a second reader — the one
 * piece of the managed layout the daemon-lifecycle half has to know.
 */
export function shaOfRoot(home: string, root: string): string | null {
  const relative = path.relative(resolved(paths.buildsDir(home)), resolved(root));
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  const sha = relative.split(path.sep)[0];
  return sha && sha.length > 0 ? sha : null;
}
