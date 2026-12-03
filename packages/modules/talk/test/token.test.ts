// @vitest-environment jsdom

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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LIVE_TOKEN_ROUTE } from "@isocan/core/keys";
import type { ComposerFacts, DialogFacts } from "@isocan/core";

/**
 * **Talk asks the home for a token per session, and keeps no key** (keys
 * phase 4). The ⌘K dialog is mounted for real; the home, Google's socket and
 * the microphone are fakes. What these pin: nothing that looks like a key is
 * ever written to localStorage; a key an older build left there is removed
 * and said; every start asks `POST /api/voice/token` for its own token and
 * opens the socket with it; a refusal from the home is said in its words and
 * opens nothing. That Google accepts the token is NOT proved here.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../src/audio.ts", () => ({
  capture: async () => ({ stop: () => undefined }),
  fromBytes: async () => new Float32Array(),
  Playback: class {
    push = async () => undefined;
    stopNow = () => undefined;
    close = () => undefined;
    level = () => 0;
  },
}));

class FakeSocket {
  static readonly OPEN = 1;
  static opened: FakeSocket[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  sent: string[] = [];
  constructor(readonly url: string) {
    FakeSocket.opened.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
  }
}

const OLD_KEY = "fake-gemini-acme-OLD-BROWSER-KEY-DO-NOT-KEEP";
let asked: { url: string; body: unknown }[];
let answer: () => Response;
let written: [string, string][];
let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  FakeSocket.opened = [];
  vi.stubGlobal("WebSocket", FakeSocket);
  asked = [];
  let n = 0;
  answer = () => new Response(JSON.stringify({ token: `auth_tokens/acme-${++n}`, expireTime: "2026-10-02T13:00:00Z", newSessionExpireTime: "2026-10-02T12:31:00Z" }), { status: 200 });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    asked.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return answer();
  });
  localStorage.clear();
  written = [];
  const setItem = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k: string, v: string) {
    written.push([k, v]);
    return setItem.call(this, k, v);
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // The rule: at no point did this browser store a key.
  for (const [k, v] of written) {
    expect(k).not.toBe("isocan:voice:key");
    expect(v).not.toContain("fake-gemini");
  }
  for (let i = 0; i < localStorage.length; i++) expect(localStorage.getItem(localStorage.key(i)!)).not.toContain("fake-gemini");
});

const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => await new Promise((r) => setTimeout(r, 0)));
};

async function mountDialog() {
  const { talkWeb } = await import("../src/web.tsx");
  const Dialog = talkWeb.dialogs![0]!.component;
  const facts = {
    canvasId: "prj_acme",
    canvas: { items: {}, threads: {}, trash: [], agents: {} },
    selection: [],
    canEdit: true,
    groupMode: "groups",
    host: { commands: () => [], send: async () => undefined },
  } as unknown as DialogFacts;
  await act(async () => root.render(h(Dialog, facts)));
  await flush();
}

const mic = () => container.querySelector<HTMLButtonElement>("button.talk-mic")!;
const said = () => container.textContent ?? "";

describe("talk: a token per session from the home, never a key in the browser", () => {
  it("asks the home for a token on each start and opens the socket with it", async () => {
    await mountDialog();
    // The dialog's door is a press: it started on open.
    expect(asked).toEqual([{ url: LIVE_TOKEN_ROUTE, body: { canvasId: "prj_acme" } }]);
    expect(FakeSocket.opened).toHaveLength(1);
    expect(FakeSocket.opened[0]!.url).toContain("BidiGenerateContentConstrained?access_token=auth_tokens/acme-1");
    expect(FakeSocket.opened[0]!.url).not.toContain("key=");
    // The provider says it is ready; the session is live.
    await act(async () => FakeSocket.opened[0]!.onmessage!({ data: JSON.stringify({ setupComplete: {} }) }));
    await flush();
    expect(said()).toContain("live");
    // Stop, start again: a second session is a second token.
    await act(async () => mic().click());
    await act(async () => mic().click());
    await flush();
    expect(asked).toHaveLength(2);
    expect(FakeSocket.opened[1]!.url).toContain("access_token=auth_tokens/acme-2");
    // No password field is left to paste a key into.
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(said()).toContain("Model keys");
  });

  it("removes a key an older build left in localStorage, and says so", async () => {
    localStorage.setItem("isocan:voice:key", OLD_KEY);
    written = [];
    await mountDialog();
    expect(localStorage.getItem("isocan:voice:key")).toBeNull();
    expect(said()).toContain("the Gemini key this browser used to keep has been removed");
    // …and it was not what the socket was opened with.
    for (const socket of FakeSocket.opened) expect(socket.url).not.toContain(OLD_KEY);
    for (const { body } of asked) expect(JSON.stringify(body)).not.toContain(OLD_KEY);
    // The leftover is gone, so the after-hook's scan is about what THIS build wrote.
  });

  it("a refusal from the home is said in its words, and no socket opens", async () => {
    answer = () => new Response(JSON.stringify({ code: "voice-owner-only", error: "Priya's keys pay only for Priya here — ask them to turn on sharing in Model keys, or use your own" }), { status: 403 });
    await mountDialog();
    expect(FakeSocket.opened).toHaveLength(0);
    expect(said()).toContain("no voice session — Priya's keys pay only for Priya here");
    expect(said()).toContain("refused");
  });
});

describe("ComposerMic: connecting and error feedback", () => {
  async function mountComposer() {
    const { talkWeb } = await import("../src/web.tsx");
    const Composer = talkWeb.composer![0]!.component;
    let active = false;
    const takeOvers: boolean[] = [];
    const render = async () => {
      const facts = {
        canvasId: "prj_acme",
        canvas: { items: {}, threads: {}, trash: [], agents: {} },
        selection: [],
        groupMode: "groups",
        theme: "light",
        active,
        takeOver: (on: boolean) => {
          takeOvers.push(on);
          active = on;
          root.render(h(Composer, { ...facts, active }));
        },
        host: {
          viewer: { id: "usr_acme", name: "Maya" },
          commands: () => [],
          send: async () => undefined,
        },
      } as unknown as ComposerFacts;
      await act(async () => root.render(h(Composer, facts)));
    };
    await render();
    await flush();
    return { takeOvers };
  }

  it("shows a connecting bar immediately on click and lets the user cancel", async () => {
    let resolveFetch!: (res: Response) => void;
    vi.stubGlobal("fetch", () => new Promise<Response>((r) => { resolveFetch = r; }));
    const { takeOvers } = await mountComposer();

    const btn = container.querySelector<HTMLButtonElement>("button.talk-composer-mic")!;
    expect(btn).not.toBeNull();
    await act(async () => btn.click());
    await flush();

    expect(takeOvers.at(-1)).toBe(true);
    expect(container.querySelector(".talk-bar-status")?.textContent).toContain("Connecting to voice");

    const cancel = container.querySelector<HTMLButtonElement>(".talk-bar-stop")!;
    await act(async () => cancel.click());
    await flush();

    expect(takeOvers.at(-1)).toBe(false);
    expect(container.querySelector("button.talk-composer-mic")).not.toBeNull();
    // Late response after cancel opens nothing.
    resolveFetch(answer());
    await flush();
    expect(FakeSocket.opened).toHaveLength(0);
  });

  it("surfaces token refusal errors in the composer row with Retry, Settings, and Dismiss", async () => {
    answer = () =>
      new Response(
        JSON.stringify({
          code: "voice-unavailable",
          error: "this home has no Gemini key — voice can't start here",
        }),
        { status: 503 },
      );
    const { takeOvers } = await mountComposer();

    const btn = container.querySelector<HTMLButtonElement>("button.talk-composer-mic")!;
    await act(async () => btn.click());
    await flush();

    expect(takeOvers.at(-1)).toBe(true);
    const alert = container.querySelector<HTMLElement>('.talk-bar-error[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert!.textContent).toContain("this home has no Gemini key");

    const dismiss = container.querySelector<HTMLButtonElement>(".talk-bar-dismiss")!;
    await act(async () => dismiss.click());
    await flush();

    expect(takeOvers.at(-1)).toBe(false);
    expect(container.querySelector("button.talk-composer-mic")).not.toBeNull();
  });

  it("surfaces a non-1000 provider socket close instead of silently snapping back to idle", async () => {
    const { takeOvers } = await mountComposer();

    const btn = container.querySelector<HTMLButtonElement>("button.talk-composer-mic")!;
    await act(async () => btn.click());
    await flush();
    expect(FakeSocket.opened).toHaveLength(1);

    await act(async () => FakeSocket.opened[0]!.onclose!({ code: 1008, reason: "model not found" }));
    await flush();

    expect(takeOvers.at(-1)).toBe(true);
    const alert = container.querySelector<HTMLElement>('.talk-bar-error[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert!.textContent).toContain("provider closed: 1008 — model not found");
  });
});
