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

import { describe, expect, it } from "vitest";
import type { UserModelSettings } from "@isocan/core/models";
import {
  createModelSettingsSyncController,
  pushModelSettings,
} from "../src/lib/modelSettingsSync.ts";
import { parseLeadingSlashCommand } from "../src/components/shell/PromptPill.tsx";

describe("modelSettingsSync (OS1 ADR 0329)", () => {
  it("pulls before pushing and never overwrites on 503 outage", async () => {
    const calls: Array<{ method: string; body?: string | undefined }> = [];
    const fakeFetch: typeof fetch = async (_url, init) => {
      calls.push({ method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : undefined });
      return new Response(JSON.stringify({ error: "unavailable" }), { status: 503 });
    };
    const ctrl = createModelSettingsSyncController({
      getLocal: () => ({ version: 1, models: { chat: "gemini-4-neon" } }),
      fetchImpl: fakeFetch,
      debounceMs: 10,
      retryDelayMs: 0,
    });
    const res = await ctrl.bootstrap();
    expect(res.status).toBe("unavailable");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    ctrl.dispose();
  });

  it("seeds with createOnly when server copy is absent and retries 5xx once (never 4xx)", async () => {
    const calls: Array<{ method: string; body?: string | undefined }> = [];
    let putCount = 0;
    const fakeFetch: typeof fetch = async (_url, init) => {
      const method = init?.method ?? "GET";
      calls.push({ method, body: typeof init?.body === "string" ? init.body : undefined });
      if (method === "GET") {
        return new Response(JSON.stringify({ modelSettings: null }), { status: 200 });
      }
      putCount += 1;
      if (putCount === 1) return new Response("err", { status: 502 });
      return new Response(JSON.stringify({ modelSettings: { version: 1, models: { chat: "gemini-4-neon" } } }), { status: 200 });
    };
    const local: UserModelSettings = { version: 1, models: { chat: "gemini-4-neon" } };
    const ctrl = createModelSettingsSyncController({
      getLocal: () => local,
      fetchImpl: fakeFetch,
      debounceMs: 10,
      retryDelayMs: 0,
    });
    const res = await ctrl.bootstrap();
    expect(res.status).toBe("absent");
    expect(putCount).toBe(2);
    expect(JSON.parse(calls[1]!.body!)).toMatchObject({ createOnly: true });
    ctrl.dispose();

    // 409 conflict is never retried
    let conflictPuts = 0;
    const conflictFetch: typeof fetch = async () => {
      conflictPuts += 1;
      return new Response(JSON.stringify({ code: "model-settings-exists" }), { status: 409 });
    };
    const conflictRes = await pushModelSettings(local, { createOnly: true, fetchImpl: conflictFetch, retryDelayMs: 0 });
    expect(conflictRes.ok).toBe(false);
    expect(conflictRes.status).toBe(409);
    expect(conflictPuts).toBe(1);
  });
});

describe("PromptPill slash command parsing (OS1 a43bfc1a)", () => {
  it("parses leading slash commands from pasted text", () => {
    expect(parseLeadingSlashCommand("/review-agent check this")).toEqual({
      command: "/review-agent",
      rest: "check this",
    });
    expect(parseLeadingSlashCommand("plain prompt")).toEqual({
      command: null,
      rest: "plain prompt",
    });
  });
});
