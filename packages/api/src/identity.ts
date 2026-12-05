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
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import type { Actor, ActorBindingRecord, ActorClaimOp } from "@isocan/core";
import { agentOwnerMessage, BADGE_ENDED, elapsedLabel, harnessOf, isAgentHarness } from "@isocan/core";
import { adoptIdentity as adoptStoredIdentity, paths, writeIdentityActor, writeIdentityName } from "@isocan/server";
import { ApiError } from "./routes.ts";
import type { DaemonClient } from "./client.ts";
import { harnessSessions, harnessVarsFor } from "./harness.ts";

interface IdentityFile extends Actor {
  createdAt: string;
  /** The badges this machine holds, keyed by home address — filled in by
   * `DaemonClient`, which owns the door. Actor.id stays the stable key.
   *
   * Two things live in one file now, and they are not the same thing: the
   * human's name, and the MACHINE's credential. That is deliberate rather
   * than crowded — one badge per client home directory (per `~/.isocan`),
   * vouching for the person and every agent on the machine, so the
   * credential belongs beside the machine's person. It also means an
   * agent-only machine writes this file with no name in it; `readFrom`
   * returns null without `id`/`name`, so nothing mis-resolves. */
  auth?: Record<string, { badgeId: string; secret: string; at: string }>;
}

/**
 * A machine holds one person and any number of agents, and no two of them are
 * the same person.
 *
 * Two slots, most specific first. A SESSION identity is one agent, in
 * whatever directory it happens to work — and it lives in the DAEMON, not in
 * a file here: naming yourself is `actor.claim`, a mutation applied by the
 * single writer like every other mutation in isocan (#57), so two agents
 * claiming one name at the same moment serialize instead of racing. The HOME
 * identity (`~/.isocan/identity.json`) belongs to whoever owns the machine —
 * you. It is the one slot that stays a local file, because a person opening a
 * fresh terminal is the only party with no session and no transcript, and
 * their name has to work before any daemon exists.
 *
 * So an agent naming itself never renames the human, and the human's canvas
 * is never created under an agent's name. One slot per machine was the old
 * design, and the skill told agents to claim it — so the last agent to
 * introduce itself became the user. A DIRECTORY slot
 * (`<dir>/.isocan/identity.json`) came next and failed the mirrored way: a
 * directory has one identity file, so it handed its name to whoever walked in
 * next (#56). Sessions are the slot that is actually per-agent.
 */
export interface ResolvedIdentity {
  actor: Actor;
  /** "session" = this agent, whatever directory it is in. "home" = the
   * human's. "upstream" = a sandbox whose badge is injected upstream. */
  source: "session" | "home" | "upstream";
  /** Where the slot lives, for saying so. */
  file: string;
  /** The harness that named this session, when `source` is "session". */
  harness?: string;
  /** The session key this actor is claimed under — the harness conversation's
   * for an agent, the home slot's for the human. What a re-claim presents. */
  key: string;
}

/**
 * The session key the HUMAN's actor is claimed under.
 *
 * `~/.isocan/identity.json` is a local file, and until mechanism 5 it was
 * ASSERTED in every request body and claimed by nothing — so the moment the
 * membership check went live it would have been refused with
 * `not-your-actor`, for every solo human on every machine, at once. The fix
 * is not to grandfather asserted actors (that hole never closes); it is to
 * make the human's actor a real claim on the machine's badge, minted the
 * first time that machine speaks for them.
 *
 * It is a key like any other, so everything downstream already works: one
 * actor per key per badge, `whoami` can find it, and a rename is the same
 * rename an agent does. The prefix cannot collide with a harness key —
 * `harnessSessions` builds `<harness>:<conversation id>`, and no harness is
 * called "home".
 */
export const HOME_CLAIM_KEY = "home:person";

const BADGE_UPSTREAM_VAR = "ISOCAN_BADGE_UPSTREAM";
const ACTOR_ID_VAR = "ISOCAN_ACTOR_ID";
const ACTOR_NAME_VAR = "ISOCAN_ACTOR_NAME";
const UPSTREAM_CLAIM_KEY = "upstream:badge";

/**
 * **An agent that holds no secret** (first-minute phase 5, `no-secret-identity.md`).
 *
 * True when `ISOCAN_BADGE_UPSTREAM` says an upstream egress proxy holds the
 * badge outside this sandbox and attaches `Authorization` on the way out.
 */
export function isBadgeUpstream(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env[BADGE_UPSTREAM_VAR]?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}

function resolveUpstreamIdentity(env: NodeJS.ProcessEnv = process.env): ResolvedIdentity | null {
  if (!isBadgeUpstream(env)) return null;
  const id = env[ACTOR_ID_VAR]?.trim();
  const name = env[ACTOR_NAME_VAR]?.trim();
  if (!id || !name) {
    throw new Error(
      `${BADGE_UPSTREAM_VAR}=1 says an upstream proxy holds your badge, so ` +
        `${ACTOR_ID_VAR} and ${ACTOR_NAME_VAR} are both required to say who it vouches for`,
    );
  }
  return {
    actor: { id, name },
    source: "upstream",
    file: `${BADGE_UPSTREAM_VAR}=1`,
    key: UPSTREAM_CLAIM_KEY,
  };
}

async function readFrom(file: string): Promise<Actor | null> {
  try {
    const raw = JSON.parse(await fs.readFile(file, "utf8")) as IdentityFile;
    return raw.id && raw.name ? { id: raw.id, name: raw.name } : null;
  } catch {
    return null;
  }
}

export async function readIdentity(home: string): Promise<Actor | null> {
  return readFrom(paths.identityFile(home));
}

/* ── The session slot ────────────────────────────────────────────────────
 *
 * The daemon's registry maps `<harness>:<session id>` to the actor speaking
 * through it. The id is durable across resume — every harness names the
 * CONVERSATION, not the process — so a returning agent presents the same key
 * and is handed the same actor back. There is no lookup by name anywhere:
 * that is what made a returning Kenny indistinguishable from a second Kenny.
 * An agent whose conversation is truly gone comes back deliberately, with
 * `--as <actor id>`.
 */

/**
 * Who this process is, when it has said so before. Asks the daemon —
 * starting one if none answers, since the registry lives behind the single
 * writer now — but only when a harness session is in the environment at all:
 * a bare shell resolves the home identity offline, as it always has.
 *
 * A nested agent sees its own session id AND the ids of whatever launched
 * it, so several keys can be bound at once. The newest binding wins: an
 * agent names itself when it starts, so the most recently claimed session is
 * the closest one to this process.
 */
export async function findSessionIdentity(
  client: DaemonClient,
  home: string,
): Promise<{ actor: Actor; harness: string; key: string } | null> {
  const present = await harnessSessions(home);
  if (present.length === 0) return null;
  await client.ensureDaemon();
  const bindings = await legacyTolerant(client.actorBindings(present.map((s) => s.key)));
  if (!bindings) return null;
  const newest = [...bindings].sort((a, b) => b.boundAt.localeCompare(a.boundAt))[0];
  if (!newest) return null;
  const harness = present.find((s) => s.key === newest.key)?.harness ?? "unknown";
  client.useSessionKey(!isBadgeUpstream() && harness.toLowerCase() !== "agent" ? newest.key : null);
  return { actor: newest.actor, harness, key: newest.key };
}

export interface ClaimOptions {
  /** Explicit caller session; never changes or consults ambient harness variables. */
  identity?: ExplicitIdentity;
  /** Omitted: the daemon hands out the next free isocan name. */
  name?: string;
  /** Become a NEW actor even if the name is worn — a second Kenny on purpose. */
  fresh?: boolean;
  /** Resume an existing actor whose conversation (and session id) is gone. */
  as?: string;
  /** The canvas of the directory the claim is made from, when it is already
   * bound (#60) — recorded on the binding as informational scope. */
  canvasId?: string;
}

/**
 * Name the agent running this command: send `actor.claim` to the daemon and
 * be told who you are. Everything that used to be checked here — recency
 * windows, live faces, names remembered by canvases — is the reducer's
 * business now, checked atomically at the single writer.
 *
 * The key claimed is the deliberate one when there is one — `ISOCAN_SESSION_ID`
 * was exported on purpose, and a harness that also stamps its own variable
 * into its shells (pi does; an rc's summoned session sees both) must not
 * have the ambient key win. Otherwise an unclaimed one first: a nested agent
 * inherits the variables of the agent that launched it, and that one has
 * already taken its own key — so the key still free is this process's own.
 */
export async function claimSessionIdentity(
  client: DaemonClient,
  home: string,
  options: ClaimOptions = {},
): Promise<{ actor: Actor; harness: string }> {
  const present = options.identity
    ? [{ key: `${options.identity.harness ?? "isocan"}:${options.identity.session}`, harness: options.identity.harness ?? "isocan", deliberate: true }]
    : await harnessSessions(home);
  if (present.length === 0) {
    const looked = await harnessVarsFor(home);
    throw new Error(
      "no harness session in the environment — `--session` names the agent running this " +
        `command, and nothing here says which one that is (looked for ${looked.join(", ")}). ` +
        "Export ISOCAN_SESSION_ID yourself, or add your harness's variable to config.json as " +
        '`{"harnessVars": {"<name>": "<VAR>"}}`.',
    );
  }
  await client.ensureDaemon();
  client.useSessionKey(null);
  const bindings = await legacyTolerant(client.actorBindings(present.map((s) => s.key)));
  if (!bindings) {
    throw new Error(
      "the running daemon predates actor.claim and cannot name anyone — `isocan restart` " +
        "brings up this build's, then try again",
    );
  }
  const bound = new Set(bindings.map((b) => b.key));
  const session =
    present.find((s) => s.deliberate) ?? present.find((s) => !bound.has(s.key)) ?? present[0]!;
  const isHouseRoleClaim =
    typeof options.as === "string" &&
    !options.as.startsWith("usr_") &&
    options.as.trim().replace(/^@+/, "").toLowerCase() === "house";
  const op: ActorClaimOp = {
    type: "actor.claim",
    sessionKey: session.key,
    ...(isHouseRoleClaim
      ? { name: options.name ?? "house" }
      : {
          ...(options.name !== undefined ? { name: options.name } : {}),
          ...(options.as !== undefined ? { as: options.as } : {}),
        }),
    ...(options.fresh ? { fresh: true } : {}),
    ...(options.canvasId !== undefined ? { canvasId: options.canvasId } : {}),
  };
  const { envelope } = await client.claimActor(op);
  if (!isBadgeUpstream() && options.as === undefined && session.harness.toLowerCase() !== "agent") {
    client.useSessionKey(session.key);
  }
  return { actor: envelope.actor, harness: session.harness };
}

/**
 * GET /api/actors, asked of whatever daemon is running. A daemon from before
 * #57 has no such route — and no 404 either: its SPA fallback answers 200
 * with index.html for any unmatched GET, which parses to null. Either shape
 * means "this daemon has no registry", answered as null so the caller can
 * degrade while `warnIfStale` tells the user to restart.
 */
async function legacyTolerant<T>(request: Promise<T>): Promise<T | null> {
  try {
    const result = await request;
    return Array.isArray(result) ? result : null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/**
 * Why there is no identity here — the truthful version.
 *
 * "No identity configured" is right for a home nobody has ever named
 * themselves in, and WRONG for the case that actually happens: this machine's
 * badge was lost or wiped (a cleared `auth` block, a re-badged client, a home
 * that forgot), so the claims are still on the desk but on a badge nobody
 * holds. The identity IS configured; it is just not reachable from here. The
 * old message named neither the cause nor the way out, and pointed at
 * `--name`, which would mint a STRANGER and strand the history — the precise
 * mistake `--as` exists to prevent.
 *
 * Asked only about session keys this process already presents, so the answer
 * can only ever be "the conversation you are in belongs to that actor". A
 * message that listed the home's actors would be handing out a roster to
 * impersonate.
 *
 * Nothing is adopted. Coming back stays a deliberate act — `--as` — because a
 * badge that silently inherited whatever a session key pointed at would become
 * "anyone who learns a session key can take that actor" the moment claims
 * carry authorization.
 */
export async function noIdentityHere(client: DaemonClient, home: string): Promise<string> {
  const blank =
    'no identity configured — run `isocan identity --name "Your Name" --session` first, ' +
    `or set ${BADGE_UPSTREAM_VAR}=1 with ${ACTOR_ID_VAR} and ${ACTOR_NAME_VAR} when an upstream proxy holds your badge`;
  let orphaned: ActorBindingRecord[];
  try {
    const present = await harnessSessions(home);
    if (present.length === 0) return blank;
    orphaned = (await client.orphanedActors(present.map((session) => session.key))) ?? [];
  } catch {
    return blank; // a daemon that cannot answer is not a reason to say nothing
  }
  const mine = orphaned[0];
  if (!mine) return blank;
  const badgeId = await client.badgeId();
  return (
    `no identity here — this machine's badge (${badgeId ?? "none"}) holds no claims, but ` +
    `this home has an actor on another badge: ${mine.actor.name} (${mine.actor.id}), ` +
    `named ${elapsedLabel(mine.boundAt, new Date().toISOString())} ago. That is this ` +
    `conversation's own session key, so if it is you, ` +
    `come back with \`isocan identity --session --as ${mine.actor.id}\` — ` +
    "`--name` would make you somebody new and leave your history behind."
  );
}

async function realPathOrResolved(p: string): Promise<string> {
  try {
    return await fs.realpath(p);
  } catch {
    const resolved = path.resolve(p);
    const parent = path.dirname(resolved);
    if (parent !== resolved) {
      try {
        return path.join(await fs.realpath(parent), path.basename(resolved));
      } catch {
        return resolved;
      }
    }
    return resolved;
  }
}

/**
 * The directory identity files the deleted slot left behind (#56, #59). One
 * may be sitting in any checkout an agent ever named itself in — this repo
 * had the Kenny that caused #55. It no longer speaks for anyone, but it is
 * also the only local record of which actor id made that directory's
 * history, so it is renamed aside rather than deleted, with a one-time
 * notice saying what it was and the deliberate way back (`--as`).
 */
export async function retireStrandedIdentities(cwd: string, home: string): Promise<void> {
  if (isBadgeUpstream()) return;
  const isocanHome = await realPathOrResolved(home);
  const userHome = await realPathOrResolved(os.homedir());
  let dir = await realPathOrResolved(cwd);
  for (;;) {
    const dirIsocan = await realPathOrResolved(path.join(dir, ".isocan"));
    if (dir !== userHome && dirIsocan !== isocanHome) {
      const file = path.join(dir, ".isocan", "identity.json");
      const stranded = await readFrom(file);
      if (stranded) {
        try {
          await fs.rename(file, `${file}.retired`);
          console.error(
            `note: ${file} held a directory identity — "${stranded.name}" ` +
              `(${stranded.id}). A directory cannot tell one agent from another, so it no ` +
              `longer speaks for anyone; the file was renamed aside to keep the record. ` +
              `To be that actor again on purpose: isocan identity --as ${stranded.id} ` +
              `--name "${stranded.name}"`,
          );
        } catch {
          // Read-only checkout: leave it be. It resolves to nobody either way.
        }
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir || dir === userHome) return;
    dir = parent;
  }
}

/**
 * Who this command speaks as: an upstream-badged actor when declared, else
 * this agent, else the human. The session slot is path-independent by design,
 * so an agent that named itself keeps its name after it wanders into another
 * directory, and two agents sharing one directory stay two people.
 */
export async function resolveIdentity(
  client: DaemonClient,
  home: string,
): Promise<ResolvedIdentity | null> {
  const upstream = resolveUpstreamIdentity();
  if (upstream) {
    client.useSessionKey(null);
    client.reclaimWith(() => reclaimIdentity(client, upstream));
    return upstream;
  }
  const session = await findSessionIdentity(client, home);
  let resolved: ResolvedIdentity | null = session
    ? {
        actor: session.actor,
        source: "session",
        file: paths.actorsFile(home),
        harness: session.harness,
        key: session.key,
      }
    : await readIdentity(home).then((actor) =>
        actor
          ? ({
              actor,
              source: "home",
              file: paths.identityFile(home),
              key: HOME_CLAIM_KEY,
            } as const)
          : null,
      );
  if (!session) client.useSessionKey(null);
  if (!resolved && (await harnessSessions(home)).length === 0) {
    const bindings = await legacyTolerant(client.actorBindings([HOME_CLAIM_KEY])).catch((err) => {
      if (err instanceof ApiError && err.code === BADGE_ENDED && err.reason === "operator") {
        throw err;
      }
      return null;
    });
    const homeBound = bindings?.[0];
    if (homeBound) {
      resolved = {
        actor: homeBound.actor,
        source: "home",
        file: paths.actorsFile(home),
        key: HOME_CLAIM_KEY,
      };
    }
  }
  // Knowing who you are is knowing how to prove it: every caller that
  // resolves an identity gets the recovery wired, so no command has to
  // remember to. Registration only — nothing is sent until the home asks.
  if (resolved) client.reclaimWith(() => reclaimIdentity(client, resolved));
  return resolved;
}

/** A session named by the caller instead of found in the environment — what
 * `connect({ identity })` takes. The two fields are `ISOCAN_SESSION_ID` and
 * `ISOCAN_HARNESS`, spelled as an argument. */
export interface ExplicitIdentity {
  /** The stable session key — what `ISOCAN_SESSION_ID` would carry. */
  session: string;
  /** What set it, for `whoami` and presence. Defaults to "isocan", exactly
   * as the environment spelling does. */
  harness?: string;
}

/**
 * **A stated session key, resolved the way the ambient walk resolves one**
 * (iso-api phase 2). `connect({ identity })` is the environment surgery a
 * script used to perform — export `ISOCAN_SESSION_ID`, clear every harness
 * variable — expressed as an argument: one key, looked up in the same
 * registry, wired for the same reclaim. No fallback to the home identity,
 * deliberately: a script that names who it is must never quietly run as the
 * machine's person because the name was not claimed yet. Null says so, and
 * the caller owns the refusal sentence.
 */
export async function resolveExplicitIdentity(
  client: DaemonClient,
  home: string,
  identity: ExplicitIdentity,
): Promise<ResolvedIdentity | null> {
  const harness = identity.harness ?? "isocan";
  const key = `${harness}:${identity.session}`;
  client.useSessionKey(!isBadgeUpstream() && harness.toLowerCase() !== "agent" ? key : null);
  await client.ensureDaemon();
  const bindings = await legacyTolerant(client.actorBindings([key]));
  const bound = bindings?.[0];
  if (!bound) return null;
  const resolved: ResolvedIdentity = {
    actor: bound.actor,
    source: "session",
    file: paths.actorsFile(home),
    harness,
    key,
  };
  client.reclaimWith(() => reclaimIdentity(client, resolved));
  return resolved;
}

/**
 * Claim the actor this command speaks as — landmine one and landmine two,
 * both defused by one act.
 *
 * The home identity is a local file that nothing ever claimed, so the first
 * time a machine speaks for its person the home refuses with
 * `not-your-actor`; a badge replaced at the door holds no claims at all, so
 * the first act after any recovery is refused the same way. Both are answered
 * by claiming, and `DaemonClient` calls this on exactly those two refusals —
 * which is why it costs nothing at all on the commands that do not need it,
 * and one invisible round trip on the ones that do.
 *
 * `as` + the name is the right instrument and not a loophole. It is the same
 * claim a browser persona sends to resume itself, and it is still judged:
 * refused while the actor is visibly somebody else, refused if the name now
 * answers to another actor this badge can see. What it does NOT do is mint
 * anybody — the id in the file is the id that lands on the badge, so an
 * upgraded human keeps their history instead of quietly becoming new. And a
 * same-key claim on a dead badge never trips the claim-stands window, because
 * `reincarnate` excludes the caller's own session key.
 */
export async function reclaimIdentity(
  client: DaemonClient,
  identity: { actor: Actor; key: string },
): Promise<void> {
  await client.claimActor({
    type: "actor.claim",
    sessionKey: identity.key,
    as: identity.actor.id,
    name: identity.actor.name,
  });
}

/**
 * **The person a pass handed this machine** — Scene 5's `setup`, and the one
 * place an identity arrives from outside instead of being chosen here.
 *
 * `writeIdentity` cannot do this job: it takes a NAME and mints an id when it
 * finds none, which is precisely the wrong act. The actor id came from the
 * home, attached to a claim the redeeming badge now holds, and minting a
 * second Jordan beside the real one is the "quietly becomes new" failure the
 * whole `--as` apparatus exists to prevent.
 *
 * **It has to be written down at all because the redeem response is the only
 * announcement there will ever be.** A handoff row carries no session key by
 * design (nobody presented one), and `GET /api/actors` answers by session key
 * — so the identity a pass endowed is *unaskable* after the moment it is
 * handed over, even though the badge holds it and every op will be accepted
 * under it. Dropping the answer would strand the person on their own machine.
 *
 * **It never overwrites a person who is already here.** A machine has one
 * human, they chose their own name, and a command pasted out of a chat window
 * is not the gesture that renames them — so an identity file naming a
 * DIFFERENT actor is left exactly as it is and the caller says so. The same
 * actor is refreshed, which is how a rename at the home reaches a machine that
 * has been offline. Returns what the file says afterwards, and whether this
 * call is what put it there.
 */
export async function adoptIdentity(
  home: string,
  actor: Actor,
): Promise<{ actor: Actor; adopted: boolean }> {
  return adoptStoredIdentity(home, actor);
}

/**
 * **Make an actor this machine already speaks for its person** — `isocan
 * identity --home --as <actor id>`.
 *
 * `isocan setup <pass>` on a machine that already has a person hands the
 * pass's actor to the badge and leaves the default alone (`adoptIdentity`
 * refuses to overwrite), so the badge holds both and the CLI keeps speaking
 * as the first. This is the switch: re-point the home claim at the named
 * actor, then write the identity file from what the home answered (the
 * registry's name, not one asserted here). Nothing is folded and nobody is
 * renamed — the displaced person stays on the badge (`bindClaim` keeps a
 * home-key row it displaces), so the same command with their id switches back.
 *
 * The home decides whether this badge may be them: the claim is `as`, judged
 * at the single writer, and refused (`not-your-actor`, `name-taken`,
 * `unknown-actor`) for an actor the badge was never handed. The file is
 * written only after the home said yes. Same path through a local daemon and
 * in direct mode: either way the client's badge is the one holding the
 * handed-over row.
 */
export async function becomeHomePerson(
  client: DaemonClient,
  home: string,
  actorId: string,
): Promise<{ actor: Actor; previous: Actor | null }> {
  await client.ensureDaemon();
  client.useSessionKey(null);
  const { envelope } = await client.claimActor({
    type: "actor.claim",
    sessionKey: HOME_CLAIM_KEY,
    as: actorId,
  });
  const previous = await writeIdentityActor(home, envelope.actor);
  return { actor: envelope.actor, previous };
}

/** Rename in place — the actor id is the stable key, so your history stays
 * yours — unless `fresh`, which makes you a new person entirely. */
export async function writeIdentity(home: string, name: string, fresh = false): Promise<Actor> {
  return writeIdentityName(home, name, fresh);
}

/** First-run flow: prompt on a TTY, otherwise fail with instructions. */
export async function requireIdentity(client: DaemonClient, home: string): Promise<Actor> {
  const existing = await resolveIdentity(client, home);
  if (existing) return existing.actor;
  if (!process.stdin.isTTY) {
    // Nothing here is interactive, so this is an agent or a script: the name
    // it needs is its own, keyed by its session — unless its badge was lost,
    // in which case it has one already and needs telling.
    throw new Error(await noIdentityHere(client, home));
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  const name = (await rl.question("Welcome to isocan! What should we call you? ")).trim();
  rl.close();
  if (!name) throw new Error("a name is required");
  const actor = await writeIdentity(home, name);
  console.error(`Hi ${actor.name} — identity saved to ${paths.identityFile(home)}`);
  return actor;
}

/**
 * Resolve the human actor who owns rooms/spaces/groups created from this
 * machine or proxy badge. If `current` is already a person (or unknown to be an
 * agent), return `current`; if `current` is an agent, resolve `home:person` or
 * another person claim on the badge, or claim `identity.json` under `home:person`.
 */
export async function resolveOwnerActor(
  client: DaemonClient,
  home: string,
  current: Actor,
  noun: "canvas" | "space" | "group" = "canvas",
): Promise<Actor> {
  if (isBadgeUpstream()) return current;
  await client.ensureDaemon();
  const [kinds, bindings] = await Promise.all([
    client.actorKinds().catch(() => null),
    legacyTolerant(client.actorBindings()).catch(() => null),
  ]);
  const isAgent = kinds
    ? kinds[current.id] === "agent"
    : bindings?.some((b) => b.actor.id === current.id && isAgentHarness(harnessOf(b.key))) ?? false;
  if (!isAgent) return current;

  const homePerson = bindings?.find((b) => b.key === HOME_CLAIM_KEY && kinds?.[b.actor.id] !== "agent");
  if (homePerson) return homePerson.actor;
  const anyPerson = bindings?.find((b) => {
    const harness = harnessOf(b.key);
    return !isAgentHarness(harness) && harness?.toLowerCase() !== "replica" && kinds?.[b.actor.id] !== "agent";
  });
  if (anyPerson) return anyPerson.actor;

  const localPerson = await readIdentity(home);
  if (localPerson) {
    await reclaimIdentity(client, { actor: localPerson, key: HOME_CLAIM_KEY });
    return localPerson;
  }
  throw new Error(agentOwnerMessage(noun, current.name));
}
