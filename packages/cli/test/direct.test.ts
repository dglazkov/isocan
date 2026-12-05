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

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { Canvas } from "@isocan/core";
import { type Daemon } from "@isocan/server";
import { startDaemon, stopDaemons } from "@isocan/server/daemon";
import { mintTestBadge, type TestBadge } from "./badge.ts";
import { reservePort } from "../../../test/ports.ts";
import { runCli, type Run } from "./cli.ts";

/**
 * **Direct mode: a machine with no daemon of its own** (phase 11, Scene 6).
 *
 * The scene is an agent in an empty ephemeral directory working the canvas
 * with no replica and nothing to lose. What stands in for the cloud workspace
 * here is a scratch `ISOCAN_HOME` that has never held anything, pointed at a
 * daemon started by the test — which IS a home, because a home is an ordinary
 * daemon at a different address. That substitution is the whole reason the
 * scene can be proved without a cloud: the CLI cannot tell the difference, and
 * if it ever could, that would itself be the bug.
 *
 * The assertion that matters most is the negative one — **no daemon is ever
 * started on the direct machine**. A test that only checked commands succeed
 * would pass just as well if `ensureDaemon` quietly spawned one and everything
 * worked through a replica, which is the exact failure this mode exists to
 * prevent.
 */

/** The home: a real daemon, at an address that is not this machine's. */
let homeDaemon: Daemon;
let homeStore: string;
let homePort: number;
let homeUrl: string;
/** For the raw pokes at the home: seeding a canvas, reading the roster. The
 * CLI gets its own badge at the door, which is what these tests assert stays
 * invisible. */
let badge: TestBadge;

/** The direct machine: a scratch `~/.isocan` that must stay empty of a store,
 * and a working directory that has never seen a canvas. */
let machine: string;
let work: string;

/**
 * The port the direct machine would use if it ever started a daemon. Nothing
 * in this file ever binds it, and that is the point: `daemonStarted()` asks
 * whether anything answers here, and the answer must always be no.
 *
 * It still comes from the registry rather than being picked, because a port
 * has two readers and only one of them is this file. `afterEach` hands it to
 * `stopDaemons`, which kills whoever answers on the number it is given — so a
 * literal outside a worker's slice is a way to end another worker's daemon and
 * fail an unrelated file, whether or not anything here ever listens on it
 * (`test/ports.ts`).
 */
let directPort: number;

beforeEach(async () => {
  homeStore = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-direct-home-"));
  machine = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-direct-machine-"));
  work = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-direct-work-"));
  homeDaemon = await startDaemon({ port: 0, home: homeStore });
  const address = homeDaemon.app.server.address();
  homePort = typeof address === "object" && address ? address.port : 0;
  homeUrl = `http://127.0.0.1:${homePort}`;
  directPort = await reservePort();
  badge = await mintTestBadge(homeUrl);
});

afterEach(async () => {
  await homeDaemon.close();
  await stopDaemons(homePort, homeStore).catch(() => {});
  // Whatever a test may have started on the direct machine, so a leak fails
  // the next test rather than this one.
  await stopDaemons(directPort, machine).catch(() => {});
  for (const dir of [homeStore, machine, work]) {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

function isocan(args: string[], env: Record<string, string> = {}): Promise<Run> {
  return runCli(args, {
    cwd: work,
    env: {
      ...process.env,
      ISOCAN_HOME: machine,
      ISOCAN_PORT: String(directPort),
      // Scene 6's agent claims its own actor against its harness session id,
      // which is also what lets a non-TTY process have an identity at all.
      CLAUDE_CODE_SESSION_ID: "sonia-1",
      // Inherited `CI=true` on a CI runner would make the guess fire in tests
      // that are asserting what happens when nobody has declared. Every test
      // that wants the guess sets it back on for itself.
      CI: "",
      ...env,
    },
  });
}

/** Did anything come up on the direct machine's port? The negative assertion
 * this whole file is built around. */
async function daemonStarted(): Promise<boolean> {
  const res = await fetch(`http://127.0.0.1:${directPort}/healthz`, {
    signal: AbortSignal.timeout(500),
  }).catch(() => null);
  return res?.ok ?? false;
}

/** A store on disk is the other half of "no replica" — `canvases/` is where a
 * daemon puts one, and on a direct machine it must never appear. */
async function hasStore(): Promise<boolean> {
  return fs
    .readdir(path.join(machine, "canvases"))
    .then((entries) => entries.length > 0)
    .catch(() => false);
}

describe("declaring the mode", () => {
  it("ISOCAN_DIRECT=<url> works the canvas with no daemon and no replica", async () => {
    const person = await isocan(["identity", "--home", "--name", "Nico"], {
      ISOCAN_DIRECT: homeUrl,
      CLAUDE_CODE_SESSION_ID: "",
    });
    expect(person.code, person.stderr).toBe(0);

    // `--name` without `--session`: naming the agent, not binding the
    // directory. `identity --session` in a fresh directory would CREATE a
    // canvas, and this test is about the one it makes on purpose.
    const named = await isocan(["identity", "--name", "Sonia"], { ISOCAN_DIRECT: homeUrl });
    expect(named.code, named.stderr).toBe(0);

    const made = await isocan(["canvas", "create", "Acme redesign", "--json"], {
      ISOCAN_DIRECT: homeUrl,
    });
    expect(made.code, made.stderr).toBe(0);

    // `--all`, because `canvas list` scopes to the directory's own canvas —
    // and naming the agent bound this directory to one of its own.
    const listed = await isocan(["canvas", "list", "--all", "--json"], {
      ISOCAN_DIRECT: homeUrl,
    });
    expect(listed.code, listed.stderr).toBe(0);
    expect(listed.stdout).toContain("Acme redesign");

    // The canvas is really at the home, not in some local store the CLI made.
    const atHome = (await fetch(`${homeUrl}/api/projects`, { headers: badge.headers }).then((r) =>
      r.json(),
    )) as Canvas[];
    expect(atHome.map((canvas) => canvas.title)).toContain("Acme redesign");

    expect(await daemonStarted()).toBe(false);
    expect(await hasStore()).toBe(false);
  });

  it("ISOCAN_DIRECT=1 takes the address from the directory's marker", async () => {
    // What a cloned repo carries: the committed marker naming the canvas and
    // the home, which is the whole of how Scene 6's workspace knows where to
    // go with nothing but a variable set.
    const seeder = { id: "usr_priya", name: "Priya" };
    await badge.speakAs(seeder);
    const seeded = await fetch(`${homeUrl}/api/ops`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({
        canvasId: null,
        actor: seeder,
        op: { type: "project.create", canvasId: "prj_acme", title: "Acme redesign" },
      }),
    });
    expect(seeded.ok, await seeded.clone().text()).toBe(true);
    await fs.mkdir(path.join(work, ".isocan"), { recursive: true });
    await fs.writeFile(
      path.join(work, ".isocan", "project.json"),
      JSON.stringify({ projectId: "prj_acme", home: homeUrl }),
    );

    const listed = await isocan(["canvas", "list", "--json"], { ISOCAN_DIRECT: "1" });
    expect(listed.code, listed.stderr).toBe(0);
    expect(listed.stdout).toContain("Acme redesign");
    expect(await daemonStarted()).toBe(false);
  });

  it("refuses when direct is on and nothing says which home", async () => {
    const listed = await isocan(["canvas", "list"], { ISOCAN_DIRECT: "1" });
    expect(listed.code).not.toBe(0);
    // Names all three places it looked, so the fix is readable off the
    // refusal rather than guessable.
    expect(listed.stderr).toContain("ISOCAN_DIRECT");
    expect(listed.stderr).toMatch(/config\.json/);
    expect(listed.stderr).toContain("project.json");
    // And above all: it did NOT quietly fall back to a daemon.
    expect(await daemonStarted()).toBe(false);
  });

  it("ISOCAN_DIRECT=0 puts a configured machine back on its daemon for one shell", async () => {
    await fs.writeFile(
      path.join(machine, "config.json"),
      JSON.stringify({ direct: homeUrl }),
    );
    const shown = await isocan(["direct", "--json"], { ISOCAN_DIRECT: "0" });
    expect(shown.code, shown.stderr).toBe(0);
    expect(JSON.parse(shown.stdout).mode).toBe("daemon");
  });
});

describe("arriving on a pass, the way the cloud dialog sends you", () => {
  it("saves a named pass on the direct machine and leaves the remote machine's identity alone", async () => {
    const person = { id: "usr_priya", name: "Priya" };
    await badge.speakAs(person);
    await fetch(`${homeUrl}/api/ops`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({
        canvasId: null, actor: person,
        op: { type: "project.create", canvasId: "prj_acme", title: "Acme redesign" },
      }),
    });
    const { token } = await fetch(`${homeUrl}/api/projects/prj_acme/passes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({ actorId: person.id }),
    }).then((r) => r.json()) as { token: string };
    const remoteFile = path.join(homeStore, "identity.json");
    const before = await fs.readFile(remoteFile, "utf8").catch(() => null);
    const arrived = await isocan(["setup", `${homeUrl}/p/prj_acme#${token}`, "--direct", "--no-install", "--no-open"]);
    expect(arrived.code, arrived.stderr).toBe(0);
    expect(JSON.parse(await fs.readFile(path.join(machine, "identity.json"), "utf8"))).toMatchObject(person);
    expect(await fs.readFile(remoteFile, "utf8").catch(() => null)).toBe(before);
    const minted = await isocan(["pass", "--json"], { CLAUDE_CODE_SESSION_ID: "" });
    expect(minted.code, minted.stderr).toBe(0);
    expect(JSON.parse(minted.stdout).actor).toMatchObject(person);
    expect(await daemonStarted()).toBe(false);
  });

  /**
   * **The bug this file did not catch, and why.**
   *
   * Every test above writes its own marker or lets a canvas be born. Neither
   * goes through `setup <address>`, which is the ONE path that writes `home`
   * into a marker — and that turned out to be the path where direct mode broke
   * completely: the home answers `null` for its own canvases, meaning "the
   * daemon you are talking to is its home", and `refuseHomeDisagreement` read
   * that as "a local canvas on this machine" and refused. Every command after
   * a successful `setup` failed, including the `identity --session` the agent
   * runs next.
   *
   * It was found by walking Scene 6 by hand, which is the argument for walking
   * scenes: fifteen green tests and an unusable product.
   */
  it("leaves a machine where the NEXT command works", async () => {
    const seeder = { id: "usr_priya", name: "Priya" };
    await badge.speakAs(seeder);
    await fetch(`${homeUrl}/api/ops`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({
        canvasId: null,
        actor: seeder,
        op: { type: "project.create", canvasId: "prj_acme", title: "Acme redesign" },
      }),
    });
    const { token } = (await fetch(`${homeUrl}/api/projects/prj_acme/passes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({}), // admission-only: the agent names itself
    }).then((r) => r.json())) as { token: string };

    const arrived = await isocan(["setup", `${homeUrl}/p/prj_acme#${token}`, "--direct"]);
    expect(arrived.code, arrived.stderr).toBe(0);
    expect(arrived.stdout).toContain("direct");
    // The marker the arrival wrote names the home — which is the input that
    // used to poison every command after it.
    const marker = JSON.parse(
      await fs.readFile(path.join(work, ".isocan", "project.json"), "utf8"),
    ) as { home?: string };
    expect(marker.home).toBeTruthy();

    // The next command, and it is the one the agent actually runs: the pass
    // admitted it and named nobody, so naming itself is step one of the lap.
    // This is the command that failed in the walk.
    const named = await isocan(["identity", "--session"]);
    expect(named.code, named.stderr).toBe(0);
    expect(named.stderr).not.toContain("cannot both be true");

    const next = await isocan(["ls"]);
    expect(next.code, next.stderr).toBe(0);
    expect(next.stderr).not.toContain("cannot both be true");

    expect(await hasStore()).toBe(false);
    expect(await daemonStarted()).toBe(false);
  });
});

/**
 * **A machine with a person, handed a second one by a pass** (15 Oct 2026).
 *
 * keel publishes through direct mode as the machine's person. On a machine
 * that already had a person ("Admiral One"), `setup <pass>` admitted the
 * owner's actor but kept the default — so the badge could speak as the owner
 * and the CLI never would, short of `--join`, which folds one into the other
 * for good. `identity --home --as` is the switch, and it has to switch back.
 */
describe("switching the machine's person", () => {
  it("`identity --home --as` makes a pass-admitted actor the person, switches back, and refuses an actor the badge was never handed", async () => {
    const noSession = { ISOCAN_DIRECT: homeUrl, CLAUDE_CODE_SESSION_ID: "" };
    const first = await isocan(["identity", "--home", "--name", "Admiral One"], noSession);
    expect(first.code, first.stderr).toBe(0);
    const admiral = /\((usr_[^)]+)\)/.exec(first.stdout)![1]!;

    const owner = { id: "usr_acme_owner", name: "Acme Owner" };
    await badge.speakAs(owner);
    await fetch(`${homeUrl}/api/ops`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({
        canvasId: null, actor: owner,
        op: { type: "project.create", canvasId: "prj_acme", title: "Acme redesign" },
      }),
    });
    const { token } = await fetch(`${homeUrl}/api/projects/prj_acme/passes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({ actorId: owner.id }),
    }).then((r) => r.json()) as { token: string };
    const arrived = await isocan(
      ["setup", `${homeUrl}/p/prj_acme#${token}`, "--direct", "--no-install", "--no-open"],
      { CLAUDE_CODE_SESSION_ID: "" },
    );
    expect(arrived.code, arrived.stderr).toBe(0);
    // The reported situation: admitted, not made default.
    expect(arrived.stdout).toContain("already answers to Admiral One");
    expect(arrived.stdout).toContain(`isocan identity --home --as ${owner.id}`);
    expect((await isocan(["whoami"], noSession)).stdout).toContain(`Admiral One (${admiral})`);

    const switched = await isocan(["identity", "--home", "--as", owner.id], noSession);
    expect(switched.code, switched.stderr).toBe(0);
    expect(switched.stdout).toContain(`this machine's person is now Acme Owner (${owner.id})`);
    expect(switched.stdout).toContain(`isocan identity --home --as ${admiral}`);
    expect(JSON.parse(await fs.readFile(path.join(machine, "identity.json"), "utf8"))).toMatchObject(owner);
    expect((await isocan(["whoami"], noSession)).stdout).toContain(`Acme Owner (${owner.id})`);
    const said = await isocan(
      ["comment", "add", "from the owner", "--at", "0,0", "--canvas", "prj_acme"],
      noSession,
    );
    expect(said.code, said.stderr).toBe(0);
    const snapshot = (await (
      await fetch(`${homeUrl}/api/projects/prj_acme/canvas`, { headers: badge.headers })
    ).json()) as { canvas: { threads: Record<string, { createdBy: { id: string } }> } };
    expect(Object.values(snapshot.canvas.threads).map((t) => t.createdBy.id)).toEqual([owner.id]);

    // Reversible, both ways, and nothing folded: each keeps its own id.
    const back = await isocan(["identity", "--home", "--as", admiral], noSession);
    expect(back.code, back.stderr).toBe(0);
    expect((await isocan(["whoami"], noSession)).stdout).toContain(`Admiral One (${admiral})`);
    const again = await isocan(["identity", "--home", "--as", owner.id], noSession);
    expect(again.code, again.stderr).toBe(0);
    expect((await isocan(["whoami"], noSession)).stdout).toContain(`Acme Owner (${owner.id})`);

    // An actor this badge was never handed: the home refuses, the file stays.
    const stranger = { id: "usr_acme_stranger", name: "Acme Stranger" };
    await badge.speakAs(stranger);
    const refused = await isocan(["identity", "--home", "--as", stranger.id], noSession);
    expect(refused.code).not.toBe(0);
    expect(refused.stderr).toContain(`cannot make ${stranger.id} its person`);
    expect(JSON.parse(await fs.readFile(path.join(machine, "identity.json"), "utf8"))).toMatchObject(owner);
    expect(await daemonStarted()).toBe(false);
  });
});

describe("files, with nowhere to keep them", () => {
  /**
   * **The half of direct mode that was a hypothesis until it was driven.**
   *
   * "Blobs already travel over HTTP" was read off the code — `paths.canvasesDir`
   * having one caller — and reading is not proving. An agent's whole job is
   * files: `add` uploads bytes, `get` writes them back to disk, `edit` stacks a
   * version. Without a local store every one of those crosses the network, and
   * a break in any of them would make Scene 6's agent useless while every other
   * test in this file still passed.
   */
  it("uploads, downloads and re-versions a file with no local store", async () => {
    const person = await isocan(["identity", "--home", "--name", "Nico"], {
      ISOCAN_DIRECT: homeUrl,
      CLAUDE_CODE_SESSION_ID: "",
    });
    expect(person.code, person.stderr).toBe(0);
    await isocan(["identity", "--name", "Sonia", "--session"], { ISOCAN_DIRECT: homeUrl });
    const svg = (size: number) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"></svg>`;
    await fs.writeFile(path.join(work, "card.svg"), svg(10));

    const added = await isocan(["add", "card.svg"], { ISOCAN_DIRECT: homeUrl });
    expect(added.code, added.stderr).toBe(0);

    // Down again, into a file — the bytes made a full round trip to the home
    // and back rather than being read out of a replica that does not exist.
    const got = await isocan(["get", "card.svg", "out.svg"], { ISOCAN_DIRECT: homeUrl });
    expect(got.code, got.stderr).toBe(0);
    expect(await fs.readFile(path.join(work, "out.svg"), "utf8")).toBe(svg(10));

    // And a second version stacks, which is the op an agent's rebuild sends.
    await fs.writeFile(path.join(work, "card.svg"), svg(20));
    const edited = await isocan(["edit", "card.svg", "card.svg"], { ISOCAN_DIRECT: homeUrl });
    expect(edited.code, edited.stderr).toBe(0);
    expect(edited.stdout).toContain("2 total");

    expect(await hasStore()).toBe(false);
    expect(await daemonStarted()).toBe(false);
  });
});

describe("the daemon verbs", () => {
  for (const verb of ["serve", "restart", "stop"]) {
    it(`\`isocan ${verb}\` refuses on a direct machine, and starts nothing`, async () => {
      const out = await isocan([verb], { ISOCAN_DIRECT: homeUrl });
      expect(out.code).not.toBe(0);
      expect(out.stderr).toContain("this machine is direct");
      // The refusal names the way back, because every refusal here does.
      expect(out.stderr).toContain("isocan direct --clear");
      expect(await daemonStarted()).toBe(false);
    });
  }

  it("`isocan home` refuses — there is no birth default to hold", async () => {
    const out = await isocan(["home", homeUrl], { ISOCAN_DIRECT: homeUrl });
    expect(out.code).not.toBe(0);
    expect(out.stderr).toContain("no birth default");
  });

  it("`isocan status` describes the home instead of reporting a missing daemon", async () => {
    const out = await isocan(["status"], { ISOCAN_DIRECT: homeUrl });
    expect(out.code, out.stderr).toBe(0);
    expect(out.stdout).toContain("direct");
    expect(out.stdout).toContain(homeUrl);
    // The sentence a broken machine gives must not be the sentence a working
    // direct machine gives.
    expect(out.stdout).not.toContain("not running");
  });

  it("`isocan status --json` computes an upgrade verdict against a direct home", async () => {
    const remote = http.createServer((_req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          pid: 1,
          startedAt: "2026-08-25T10:00:00.000Z",
          commit: "deadbeef",
          builtAt: "2099-01-01T00:00:00.000Z",
        }),
      );
    });
    await new Promise<void>((resolve) => remote.listen(0, "127.0.0.1", resolve));
    const addr = remote.address();
    const remoteUrl = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    try {
      const out = await isocan(["status", "--json"], {
        ISOCAN_DIRECT: remoteUrl,
        ISOCAN_BUILD_SHA: "aaaaaaa",
      });
      expect(out.code, out.stderr).toBe(0);
      const body = JSON.parse(out.stdout);
      expect(body.upgrade).toMatchObject({
        available: true,
        home: remoteUrl,
        homeCommit: "deadbee",
        mine: "aaaaaaa",
      });
    } finally {
      await new Promise<void>((resolve) => remote.close(() => resolve()));
    }
  });

  it("`isocan status` and `isocan direct` route health probes through configured gateways and reject 200 OK HTML login walls", async () => {
    const loginWall = http.createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<!doctype html><html><body>Sign in</body></html>");
    });
    await new Promise<void>((resolve) => loginWall.listen(0, "127.0.0.1", resolve));
    const wallAddr = loginWall.address();
    const wallPort = typeof wallAddr === "object" && wallAddr ? wallAddr.port : 0;
    const loginWallUrl = `http://127.0.0.1:${wallPort}`;

    try {
      // Without a gateway, the 200 OK HTML login page is rejected rather than
      // mistaken for a healthy daemon or throwing an uncaught JSON parse error.
      const refusedDirect = await isocan(["direct", loginWallUrl]);
      expect(refusedDirect.code).not.toBe(0);
      expect(refusedDirect.stderr).toContain("without a health payload");

      const unroutedStatus = await isocan(["status", "--json"], { ISOCAN_DIRECT: loginWallUrl });
      expect(unroutedStatus.code, unroutedStatus.stderr).toBe(0);
      expect(unroutedStatus.stdout).toContain("NOT ANSWERING");

      // With ISOCAN_HOME_GATEWAYS mapping the canonical URL to the real home,
      // both `isocan direct <url>` and `isocan status --json` route through the gateway.
      const gatewayEnv = {
        ISOCAN_HOME_GATEWAYS: JSON.stringify({ [loginWallUrl]: homeUrl }),
      };
      const setDirect = await isocan(["direct", loginWallUrl], gatewayEnv);
      expect(setDirect.code, setDirect.stderr).toBe(0);

      const statusJson = await isocan(["status", "--json"], gatewayEnv);
      expect(statusJson.code, statusJson.stderr).toBe(0);
      expect(JSON.parse(statusJson.stdout)).toMatchObject({ ok: true });
    } finally {
      await new Promise<void>((resolve) => loginWall.close(() => resolve()));
    }
  });
});

describe("isocan direct", () => {
  it("sets, shows and clears the mode", async () => {
    const set = await isocan(["direct", homeUrl]);
    expect(set.code, set.stderr).toBe(0);
    expect(JSON.parse(await fs.readFile(path.join(machine, "config.json"), "utf8")).direct).toBe(
      homeUrl,
    );

    const shown = await isocan(["direct", "--json"]);
    expect(JSON.parse(shown.stdout)).toMatchObject({ mode: "direct", direct: homeUrl });

    const cleared = await isocan(["direct", "--clear"]);
    expect(cleared.code, cleared.stderr).toBe(0);
    const after = JSON.parse(await fs.readFile(path.join(machine, "config.json"), "utf8"));
    expect(after.direct).toBeUndefined();
  });

  it("refuses an address that does not answer — there is no replica to fall back on", async () => {
    // Deliberately different from `isocan home`, which warns and continues: a
    // bad birth default costs you the next canvas, a bad direct address costs
    // you every command.
    const out = await isocan(["direct", "http://127.0.0.1:9"]);
    expect(out.code).not.toBe(0);
    expect(out.stderr).toContain("no local");
    const config = await fs.readFile(path.join(machine, "config.json"), "utf8").catch(() => "{}");
    expect(JSON.parse(config).direct).toBeUndefined();
  });

  it("refuses to write the file when the environment would win over it", async () => {
    const out = await isocan(["direct", homeUrl], { ISOCAN_DIRECT: "0" });
    expect(out.code).not.toBe(0);
    expect(out.stderr).toContain("wins over the config file");
  });
});

describe("nothing is ever guessed", () => {
  /**
   * **The guard on the bug that turned main red.**
   *
   * There used to be a guess: `CI` set, nothing on a terminal, an address in
   * hand. CI is exactly where it fired — `pass.test.ts` spawns `isocan setup
   * <address>` with `CI=true` inherited and no TTY, so four tests that have
   * nothing to do with this feature quietly began asserting against a direct
   * machine. Green locally, red on CI.
   *
   * So these assert the ABSENCE of inference, which is the only thing that
   * keeps a feature like this from reaching somebody who never asked for it.
   */
  it("stays on a daemon in CI, which is where the guess used to fire", async () => {
    const shown = await isocan(["direct", "--json"], { CI: "true" });
    expect(JSON.parse(shown.stdout).mode).toBe("daemon");
  });

  it("`setup` in CI does not quietly make a machine direct", async () => {
    // The exact shape of the failure: a spawned `setup` with an address, no
    // TTY, and CI set. It must leave an ordinary daemon-backed machine, and
    // must not write `direct` into the config file.
    const out = await isocan(["setup", `${homeUrl}/p/prj_nope`], { CI: "true" });
    expect(out.stdout).not.toContain("mode");
    const config = await fs.readFile(path.join(machine, "config.json"), "utf8").catch(() => "{}");
    expect(JSON.parse(config).direct).toBeUndefined();
  }, 45_000);

  it("says daemon when nobody has said anything at all", async () => {
    const shown = await isocan(["direct", "--json"]);
    expect(JSON.parse(shown.stdout).mode).toBe("daemon");
  });
});

describe("an agent that holds no secret (first-minute phase 5)", () => {
  it("succeeds through an auth-injecting proxy with an empty HOME, writes no identity.json, and names the proxy when it is down", async () => {
    const priya = { id: "usr_priya", name: "Priya" };
    await badge.speakAs(priya);
    await fetch(`${homeUrl}/api/ops`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...badge.headers },
      body: JSON.stringify({
        canvasId: null,
        actor: priya,
        op: { type: "project.create", canvasId: "prj_acme", title: "Acme redesign" },
      }),
    });

    let proxiedCount = 0;
    const seenClientAuth: (string | undefined)[] = [];
    const proxy = http.createServer(async (req, res) => {
      proxiedCount++;
      seenClientAuth.push(req.headers.authorization);
      const target = new URL(req.url ?? "/", homeUrl);
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
      const forwardHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === "string" && k.toLowerCase() !== "host" && k.toLowerCase() !== "proxy-connection") {
          forwardHeaders[k] = v;
        }
      }
      Object.assign(forwardHeaders, badge.headers);
      const upstream = await fetch(`${homeUrl}${target.pathname}${target.search}`, {
        method: req.method ?? "GET",
        headers: forwardHeaders,
        ...(body && body.length > 0 ? { body } : {}),
      });
      res.statusCode = upstream.status;
      upstream.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "transfer-encoding") res.setHeader(key, value);
      });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    });
    await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
    const proxyAddress = proxy.address();
    const proxyPort = typeof proxyAddress === "object" && proxyAddress ? proxyAddress.port : 0;
    const proxyUrl = `http://127.0.0.1:${proxyPort}`;

    const sandboxEnv = {
      HOME: machine,
      ISOCAN_HOME: machine,
      ISOCAN_DIRECT: homeUrl,
      ISOCAN_BADGE_UPSTREAM: "1",
      ISOCAN_ACTOR_ID: priya.id,
      ISOCAN_ACTOR_NAME: priya.name,
      HTTPS_PROXY: proxyUrl,
      NO_PROXY: "",
      no_proxy: "",
      CLAUDE_CODE_SESSION_ID: "",
    };

    try {
      const added = await isocan(["text", "hello", "--title", "Hero card", "--canvas", "prj_acme"], sandboxEnv);
      expect(added.code, added.stderr).toBe(0);

      const listed = await isocan(["ls", "--canvas", "prj_acme"], sandboxEnv);
      expect(listed.code, listed.stderr).toBe(0);
      expect(listed.stdout).toContain("Hero card");
      expect(proxiedCount).toBeGreaterThan(0);
      expect(seenClientAuth.every((header) => header === undefined)).toBe(true);

      const whoami = await isocan(["whoami"], sandboxEnv);
      expect(whoami.code, whoami.stderr).toBe(0);
      expect(whoami.stdout).toContain("Priya (usr_priya) — upstream badge");

      // Nothing written to identity.json in the empty HOME.
      await expect(fs.access(path.join(machine, "identity.json"))).rejects.toThrow();
      expect(await daemonStarted()).toBe(false);
    } finally {
      await new Promise<void>((resolve) => proxy.close(() => resolve()));
    }

    // With the proxy down, the refusal names the proxy rather than the home.
    const down = await isocan(["ls", "--canvas", "prj_acme"], sandboxEnv);
    expect(down.code).not.toBe(0);
    expect(down.stderr).toContain(`could not reach proxy ${proxyUrl}`);
    await expect(fs.access(path.join(machine, "identity.json"))).rejects.toThrow();
  });

  it("refuses when ISOCAN_BADGE_UPSTREAM=1 is set without actor variables", async () => {
    const out = await isocan(["whoami"], {
      ISOCAN_DIRECT: homeUrl,
      ISOCAN_BADGE_UPSTREAM: "1",
      ISOCAN_ACTOR_ID: "",
      ISOCAN_ACTOR_NAME: "",
      CLAUDE_CODE_SESSION_ID: "",
    });
    expect(out.code).not.toBe(0);
    expect(out.stderr).toContain("ISOCAN_BADGE_UPSTREAM=1");
    expect(out.stderr).toContain("ISOCAN_ACTOR_ID");
    expect(out.stderr).toContain("ISOCAN_ACTOR_NAME");
  });
});

