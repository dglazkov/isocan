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
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Canvas } from "@isocan/core";
import { GROUND_MAX_BYTES, GROUND_PROP, THEME_ANCHOR_PROP, THEME_PROP } from "@isocan/core";
import { type Daemon } from "@isocan/server";
import { startDaemon, stopDaemons } from "@isocan/server/daemon";
import { mintTestBadge } from "./badge.ts";
import { reservePort } from "../../../test/ports.ts";
import { runCli, type Run } from "./cli.ts";

/**
 * **`isocan canvas background`** — the seeded grounds (#195) and a picture of
 * your own (#204 phase 2).
 *
 * The command had no test at all: the parses and patches were held in
 * `core/test/theme.test.ts` and nothing ran the verb, which is how a picture
 * came to leave `themeAnchor: window` behind on the NEXT ground somebody
 * chose. That bug lived entirely in the sequence — each patch was correct on
 * its own — so the case it needs is two commands in a row and the properties
 * read back, which is what most of this file is.
 *
 * Direct mode, for `shelf.test.ts`'s reason: a scratch home over HTTP with no
 * daemon and no replica, cheap enough to run on every push.
 */

const picture = fileURLToPath(new URL("../../../docs/built-on-a-canvas.jpg", import.meta.url));

let homeDaemon: Daemon;
let homeStore: string;
let homePort: number;
let homeUrl: string;
let machine: string;
let work: string;
/** Never bound here — direct mode must start no daemon — but taken from the
 *  registry because `stopDaemons` kills whoever answers (`test/ports.ts`). */
let directPort: number;

beforeEach(async () => {
  homeStore = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-ground-home-"));
  machine = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-ground-machine-"));
  work = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-ground-work-"));
  await fs.writeFile(
    path.join(machine, "identity.json"),
    JSON.stringify({ id: "usr_nico", name: "Nico", createdAt: new Date().toISOString() }),
  );
  homeDaemon = await startDaemon({ port: 0, home: homeStore });
  const address = homeDaemon.app.server.address();
  homePort = typeof address === "object" && address ? address.port : 0;
  homeUrl = `http://127.0.0.1:${homePort}`;
  directPort = await reservePort();
  await mintTestBadge(homeUrl);
  await isocan("identity", "--name", "Sonia");
  expect((await isocan("canvas", "create", "Ground")).code).toBe(0);
});

afterEach(async () => {
  await homeDaemon.close();
  await stopDaemons(homePort, homeStore).catch(() => {});
  await stopDaemons(directPort, machine).catch(() => {});
  for (const dir of [homeStore, machine, work]) {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

function isocan(...args: string[]): Promise<Run> {
  return runCli(args, {
    cwd: work,
    env: {
      ...process.env,
      ISOCAN_HOME: machine,
      ISOCAN_PORT: String(directPort),
      ISOCAN_DIRECT: homeUrl,
      CLAUDE_CODE_SESSION_ID: "sonia-ground",
      CI: "",
    },
  });
}

/** What the canvas is actually wearing, read back from the home. */
async function props(): Promise<Record<string, string>> {
  const shown = await isocan("--json", "canvas", "show", "Ground");
  expect(shown.code, shown.stderr).toBe(0);
  return (JSON.parse(shown.stdout) as Canvas).properties ?? {};
}

describe("the ground a canvas stands on", () => {
  it("says what it is wearing when asked nothing", async () => {
    const bare = await isocan("canvas", "background", "--canvas", "Ground");
    expect(bare.code, bare.stderr).toBe(0);
    // The refusal-shaped answer names every way out, including the new one:
    // a person who types the bare command should not have to find --picture.
    expect(bare.stdout).toContain("none");
    expect(bare.stdout).toContain("--picture");
  });

  it("wears a seeded ground, and takes it off leaving nothing", async () => {
    await isocan("canvas", "background", "galaxy", "--canvas", "Ground");
    expect(await props()).toEqual({ [THEME_PROP]: "galaxy" });
    await isocan("canvas", "background", "none", "--canvas", "Ground");
    expect(await props()).toEqual({});
  });

  it("wears a living ground through the same verb, and says it moves", async () => {
    /* Living grounds phase 1: Meadow is a theme like any other — one
       `project.update`, one undo — and the CLI is where an agent learns it
       is a ground that answers cursors, its own included. */
    const help = await isocan("canvas", "background", "--help");
    expect(help.stdout).toContain("meadow");
    expect(help.stdout).toMatch(/living ground/);
    const set = await isocan("canvas", "background", "meadow", "--canvas", "Ground");
    expect(set.code, set.stderr).toBe(0);
    expect(set.stdout).toMatch(/wears meadow — a living ground/);
    expect(await props()).toEqual({ [THEME_PROP]: "meadow" });
  });

  it("stands on a picture, and says the weight it just added", async () => {
    const set = await isocan("canvas", "background", "--picture", picture, "--canvas", "Ground");
    expect(set.code, set.stderr).toBe(0);
    // The size is said because it is a real cost: everybody on this canvas
    // downloads it on every cold load, forever.
    expect(set.stdout).toMatch(/\d+kB/);
    const wearing = await props();
    expect(wearing[GROUND_PROP]).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.keys(wearing)).toEqual([GROUND_PROP]);
  });

  it("leaves no pinning behind on the ground somebody chooses next", async () => {
    /**
     * The bug this file exists for. `groundPatch` used to write
     * `themeAnchor: window` beside the hash — true of the picture, and then
     * still there when the picture was gone. Set a picture, choose Space
     * Galaxy, and the galaxy was pinned by a choice nobody made and nothing
     * said. Two correct patches, one wrong sequence.
     */
    await isocan("canvas", "background", "--picture", picture, "--canvas", "Ground");
    await isocan("canvas", "background", "galaxy", "--canvas", "Ground");
    expect(await props()).toEqual({ [THEME_PROP]: "galaxy" });
  });

  it("keeps a pin somebody actually chose", async () => {
    // The other half: only the IMPLICIT choice is refused a home. Switching
    // between seeded grounds must not silently un-pin one.
    await isocan("canvas", "background", "galaxy", "--canvas", "Ground");
    await isocan("canvas", "background", "--pinned", "--canvas", "Ground");
    await isocan("canvas", "background", "ocean", "--canvas", "Ground");
    expect(await props()).toEqual({ [THEME_PROP]: "ocean", [THEME_ANCHOR_PROP]: "window" });
  });

  it("is one ground at a time, in both directions", async () => {
    await isocan("canvas", "background", "galaxy", "--canvas", "Ground");
    await isocan("canvas", "background", "--picture", picture, "--canvas", "Ground");
    expect(Object.keys(await props())).toEqual([GROUND_PROP]);
    await isocan("canvas", "background", "none", "--canvas", "Ground");
    expect(await props()).toEqual({});
  });

  it("refuses to let a picture travel with the canvas", async () => {
    // #204 D2: a ground that repeats shows its own seams, and an unseamless
    // photograph is a grid of its own edges. Phase 4 opens this.
    await isocan("canvas", "background", "--picture", picture, "--canvas", "Ground");
    const moves = await isocan("canvas", "background", "--moves", "--canvas", "Ground");
    expect(moves.code).not.toBe(0);
    expect(moves.stderr).toContain("seams");
  });

  it("refuses a file that is not an image, and one that is too heavy", async () => {
    const notAPicture = path.join(work, "notes.md");
    await fs.writeFile(notAPicture, "# not a picture\n");
    const wrong = await isocan("canvas", "background", "--picture", notAPicture, "--canvas", "Ground");
    expect(wrong.code).not.toBe(0);
    expect(wrong.stderr).toContain("image");

    const heavy = path.join(work, "heavy.png");
    await fs.writeFile(heavy, Buffer.alloc(GROUND_MAX_BYTES + 1));
    const big = await isocan("canvas", "background", "--picture", heavy, "--canvas", "Ground");
    expect(big.code).not.toBe(0);
    // The refusal says the number AND why there is one — a limit with no
    // reason beside it reads as an arbitrary wall.
    expect(big.stderr).toContain(`${GROUND_MAX_BYTES / 1_000_000}MB`);
    expect(big.stderr).toContain("cold load");
    expect(await props(), "and it changed nothing").toEqual({});
  });

  it("refuses a picture and a named ground in one breath", async () => {
    const both = await isocan("canvas", "background", "galaxy", "--picture", picture, "--canvas", "Ground");
    expect(both.code).not.toBe(0);
    expect(both.stderr).toContain("pick one");
    expect(await props()).toEqual({});
  });
});

/**
 * **What a ground means for ink** (smart contrast phase 4). The tone is core's
 * `toneOfGround`, derived and never stored; the CLI is where an agent about
 * to write on the canvas learns it — from bare `canvas background`, from
 * `canvas show --json`, and from a hex warned about against the ground the
 * canvas actually has rather than the app's two.
 */
describe("the ground says which ink it takes", () => {
  async function bare(): Promise<string> {
    const said = await isocan("canvas", "background", "--canvas", "Ground");
    expect(said.code, said.stderr).toBe(0);
    return said.stdout.trim();
  }
  async function tone(): Promise<string | undefined> {
    const shown = await isocan("--json", "canvas", "show", "Ground");
    expect(shown.code, shown.stderr).toBe(0);
    return (JSON.parse(shown.stdout) as { groundTone?: string }).groundTone;
  }

  it("names the tone on a seeded ground, Desert's plate, and a picture's worst case", async () => {
    await isocan("canvas", "background", "night", "--canvas", "Ground");
    expect(await bare()).toBe("night (moves with the canvas) — a dark ground: ink on it is light");
    expect(await tone()).toBe("dark");
    await isocan("canvas", "background", "snow", "--canvas", "Ground");
    expect(await bare()).toMatch(/— a light ground: ink on it is dark$/);
    expect(await tone()).toBe("light");
    await isocan("canvas", "background", "desert", "--canvas", "Ground");
    expect(await bare()).toMatch(/— a mid ground: no ink reads on it alone, so names sit on a plate$/);
    expect(await tone()).toBe("mid");
    await isocan("canvas", "background", "--picture", picture, "--canvas", "Ground");
    expect(await bare()).toMatch(/pinned — a picture, dark under its scrim: ink on it is light$/);
    expect(await tone()).toBe("dark");
  });

  it("says nothing new on the dot grid, whose tone is the app's", async () => {
    const said = await bare();
    expect(said).toMatch(/^none — /);
    expect(said).not.toMatch(/ink/);
    expect(await tone()).toBeUndefined();
  });

  it("warns about a hex against the ground the canvas has, and only there", async () => {
    // Night: #333333 on #0a0d10 is 1.54, and the warning names the ground.
    await isocan("canvas", "background", "night", "--canvas", "Ground");
    const night = await isocan("text", "Acme on Night", "--color", "#333333", "--canvas", "Ground");
    expect(night.code, night.stderr).toBe(0);
    expect(night.stderr).toContain("warning: #333333 measures 1.54:1 on Night — body text needs 4.5");
    expect(night.stderr).not.toMatch(/theme/);
    // Snow: 8.74 — nothing to say, though the dark app's ground would fail it.
    await isocan("canvas", "background", "snow", "--canvas", "Ground");
    const snow = await isocan("text", "Acme on Snow", "--color", "#333333", "--canvas", "Ground");
    expect(snow.code, snow.stderr).toBe(0);
    expect(snow.stderr).not.toMatch(/warning/);
    // The dot grid: exactly as before — both app grounds, the dark one fails.
    await isocan("canvas", "background", "none", "--canvas", "Ground");
    const grid = await isocan("text", "Acme on the grid", "--color", "#333333", "--canvas", "Ground");
    expect(grid.code, grid.stderr).toBe(0);
    expect(grid.stderr).toContain("warning: #333333 measures 1.52:1 on the ground in the dark theme — body text needs 4.5");
  });
});
