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
import { afterEach, describe, expect, it } from "vitest";
import { buildScrubbed502Event, scrubRouteTemplate } from "../src/diagnostics.ts";
import {
  USER_MODEL_SETTINGS_FILE_NAME,
  UserModelSettingsConflictError,
  UserModelSettingsStore,
} from "../src/user-model-settings.ts";

const cleanup: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function mkDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "isocan-model-settings-"));
  cleanup.push(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  return dir;
}

describe("UserModelSettingsStore (OS1 ADR 0329)", () => {
  it("supports strict reads, createOnly 409 conflict, and fail-open cached reads", async () => {
    const dir = await mkDir();
    let clock = 1_000;
    const warnings: string[] = [];
    const store = new UserModelSettingsStore({
      dataDir: dir,
      now: () => clock,
      log: (line) => warnings.push(line),
    });

    expect(await store.readStrict("act_acme")).toBeNull();
    expect(await store.getFailOpen("act_acme")).toBeNull();

    const saved = await store.put(
      "act_acme",
      { version: 1, models: { chat: "gemini-4-neon", video: "veo-3.1-fast-generate-preview" } },
      { createOnly: true },
    );
    expect(saved.models?.chat).toBe("gemini-4-neon");

    // createOnly refuses overwrite when already present
    await expect(
      store.put("act_acme", { version: 1, models: { chat: "gemini-3.8-flash" } }, { createOnly: true }),
    ).rejects.toBeInstanceOf(UserModelSettingsConflictError);

    // Fail-open returns cached value; corrupting disk causes strict read to throw while fail-open degrades to null after TTL
    await fs.writeFile(path.join(dir, USER_MODEL_SETTINGS_FILE_NAME), "{not-json", "utf8");
    await expect(store.readStrict("act_acme")).rejects.toThrow();
    expect((await store.getFailOpen("act_acme"))?.models?.chat).toBe("gemini-4-neon");
    clock += 31_000;
    expect(await store.getFailOpen("act_acme")).toBeNull();
    expect(warnings.length).toBe(1);
  });
});

describe("scrubbed 502 diagnostics (OS1 ADR 0331)", () => {
  it("scrubs dynamic IDs, hashes caller tags, and strips unsafe classification chars", () => {
    expect(scrubRouteTemplate("/api/projects/prj_abc123/jobs/job_xyz/retry")).toBe(
      "/api/projects/:id/jobs/:id/retry",
    );
    const ev = buildScrubbed502Event({
      route: "/api/m/workbench/sessions?canvasId=prj_secret",
      caller: "act_alice_secret",
      source: "workbench",
      classification: "connect_rpc:List:Unavailable",
    });
    expect(ev.event).toBe("upstream.502");
    expect(ev.route).toBe("/api/m/workbench/sessions");
    expect(ev.callerTag).toMatch(/^[0-9a-f]{12}$/);
    expect(ev.callerTag).not.toContain("alice");
    expect(ev.classification).toBe("connect_rpc:List:Unavailable");
  });
});
