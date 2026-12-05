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
import {
  modelFor,
  RETIRED_MODEL_ALIASES,
  resolveRetiredModelAlias,
  supportsThinking,
} from "../src/models.ts";
import {
  buildGeminiDecisionsBody,
  GEMINI_DECISIONS_URL,
  geminiDecisionsAnswerer,
  normalizeGeminiDecisionsResponse,
  type JevRequest,
} from "../src/jev.ts";
import {
  consumeFollowWorkTarget,
  createFollowWorkState,
  FOLLOW_WORK_RESUME_MS,
  pauseFollowWork,
  recordAgentPlacement,
  shouldFollowCanvasActor,
} from "../src/safe-viewport.ts";
import {
  computeResponsiveInterfaceViewport,
  MIN_HANDLE_SCREEN_PX,
  quantizeResponsiveZoomBand,
  SELECTION_ACCENT_COLOR,
  shouldLockNaturalHeight,
  shouldShowResizeHandles,
} from "../src/node-chrome.ts";
import {
  classifyCriticError,
  createCriticBreaker,
  goalStepLabel,
  recordCriticAnswer,
  recordCriticSkippedStep,
  recordCriticTransportFailure,
  shouldCallCritic,
} from "../src/failures.ts";

describe("OpenStitch 3 Dec sync — ADR 0341 retired aliases & thinking", () => {
  it("silently remaps retired and 404 preview model IDs at request time", () => {
    expect(RETIRED_MODEL_ALIASES["veo-3.1-fast-generate-preview"]).toBe("veo-3.1-fast-generate-001");
    expect(resolveRetiredModelAlias("gemini-4-argon")).toBe("gemini-4-neon");
    expect(resolveRetiredModelAlias("gemini-3.7-flash")).toBe("gemini-4-hydrogen");
    expect(resolveRetiredModelAlias("anthropic:claude-haiku-4-5-20251001")).toBe("gemini-4-neon");
    expect(resolveRetiredModelAlias("gemini-omni-1.1-flash")).toBe("gemini-omni-1.2-flash");
    expect(modelFor("video", { userSettings: { version: 1, models: { video: "veo-3.1-fast-generate-preview" } } }).id).toBe(
      "veo-3.1-fast-generate-001",
    );
    expect(modelFor("chat", { env: { ISOCAN_MODEL_CHAT: "gemini-4-argon" } }).id).toBe("gemini-4-neon");
    expect(supportsThinking("gemini-decision-1")).toBe(false);
    expect(supportsThinking("gemini-4-hydrogen")).toBe(true);
  });
});

describe("OpenStitch 3 Dec sync — ADR 0342 Gemini Decisions API", () => {
  const sampleReq: JevRequest = {
    model: "gemini-decision-1",
    state: { prompt: "make a storyboard" },
    questions: {
      mode: { type: "choice", instructions: "pick mode", criteria: { storyboard: "storyboard", none: "default" } },
      aside: { type: "noul", instructions: "is this an aside?" },
    },
  };

  it("builds POST /v1beta/decisions payload and normalizes usage tokens", () => {
    const body = buildGeminiDecisionsBody(sampleReq);
    expect(body.model).toBe("gemini-decision-1");
    expect(body.input).toBe(JSON.stringify(sampleReq.state));
    const norm = normalizeGeminiDecisionsResponse({
      answers: {},
      usage: { total_input_tokens: 120, total_output_tokens: 4 },
    }) as { usage: { input_tokens: number; output_tokens: number } };
    expect(norm.usage).toEqual({ input_tokens: 120, output_tokens: 4 });
  });

  it("calls Gemini Decisions with x-goog-api-key and validates answers", async () => {
    let seenUrl = "";
    let seenKey = "";
    const answerer = geminiDecisionsAnswerer({
      key: "fake-gemini-key",
      fetch: async (url, init) => {
        seenUrl = String(url);
        seenKey = (init?.headers as Record<string, string>)["x-goog-api-key"] ?? "";
        return new Response(
          JSON.stringify({
            model: "gemini-decision-1",
            answers: {
              mode: { type: "choice", choice: "storyboard", probabilities: { storyboard: 0.91, none: 0.09 } },
              aside: { type: "noul", noul: 0.05 },
            },
            usage: { total_input_tokens: 42, total_output_tokens: 0 },
          }),
          { status: 200 },
        );
      },
    });
    const answered = await answerer.answer(sampleReq);
    expect(seenUrl).toBe(GEMINI_DECISIONS_URL);
    expect(seenKey).toBe("fake-gemini-key");
    expect(answered.by).toBe("gemini-decision-1");
    expect(answered.response.usage).toEqual({ input_tokens: 42, output_tokens: 0 });
  });
});

describe("OpenStitch 3 Dec sync — ADR 0321 Follow the work", () => {
  it("only follows live new insertions by the viewer's own agent or goal", () => {
    expect(shouldFollowCanvasActor({ kind: "agent", accountId: "acct_1" }, "acct_1")).toBe(true);
    expect(shouldFollowCanvasActor({ kind: "goal", accountId: "acct_1", goalId: "g1" }, "acct_1")).toBe(true);
    expect(shouldFollowCanvasActor({ kind: "user", accountId: "acct_1" }, "acct_1")).toBe(false);
    expect(shouldFollowCanvasActor({ kind: "agent", accountId: "acct_2" }, "acct_1")).toBe(false);
    expect(shouldFollowCanvasActor({ kind: "agent", accountId: "acct_1" }, "acct_1", { isLiveDelta: false })).toBe(false);
    expect(shouldFollowCanvasActor({ kind: "agent", accountId: "acct_1" }, "acct_1", { isNewInsertion: false })).toBe(false);
    expect(shouldFollowCanvasActor({ kind: "agent", accountId: "acct_1" }, "acct_1", { isExcludedKind: true })).toBe(false);
  });

  it("coalesces bursts, pauses for 8s on user input, and frames the accumulated burst on resume", () => {
    let st = createFollowWorkState();
    st = pauseFollowWork(st, 1_000);
    st = recordAgentPlacement(st, [{ x: 0, y: 0, width: 100, height: 100 }], 2_000);
    st = recordAgentPlacement(st, [{ x: 120, y: 0, width: 100, height: 100 }], 3_000);
    expect(consumeFollowWorkTarget(st, 5_000).target).toBeNull();
    const resumed = consumeFollowWorkTarget(st, 1_000 + FOLLOW_WORK_RESUME_MS);
    expect(resumed.target).toEqual({ x: 0, y: 0, width: 220, height: 100 });
    expect(resumed.state.burstBoxes).toHaveLength(0);
  });
});

describe("OpenStitch 3 Dec sync — ADR 0339 selection handles & responsive zoom", () => {
  it("keeps resize handles visible at zoom >= 1 and hides only below 24px when zoomed out", () => {
    expect(SELECTION_ACCENT_COLOR).toBe("#0c8ce9");
    expect(MIN_HANDLE_SCREEN_PX).toBe(24);
    expect(shouldShowResizeHandles(80, 18, 1)).toBe(true);
    expect(shouldShowResizeHandles(80, 18, 1.5)).toBe(true);
    expect(shouldShowResizeHandles(40, 40, 0.5)).toBe(false);
    expect(shouldShowResizeHandles(60, 60, 0.5)).toBe(true);
  });

  it("quantizes zoom bands and clamps responsive interface viewports", () => {
    expect(quantizeResponsiveZoomBand(0.5)).toBe(0.5);
    expect(quantizeResponsiveZoomBand(1)).toBe(1);
    expect(quantizeResponsiveZoomBand(1.5)).toBe(1.5);
    expect(shouldLockNaturalHeight(0.8)).toBe(false);
    expect(shouldLockNaturalHeight(1.2)).toBe(false);
    expect(shouldLockNaturalHeight(0.75)).toBe(true);
    expect(shouldLockNaturalHeight(1.25)).toBe(true);
    expect(computeResponsiveInterfaceViewport(720, 0.25)).toEqual({ innerWidth: 360, cssScale: 2 });
    expect(computeResponsiveInterfaceViewport(1000, 2)).toEqual({ innerWidth: 1440, cssScale: 1000 / 1440 });
  });
});

describe("OpenStitch 3 Dec sync — ADR 0340 Critic degradation & step labels", () => {
  it("splits transport vs parse failures and runs the 2-failure / every-3rd-step breaker", () => {
    expect(classifyCriticError({ answeredCount: 0 })).toBe("critic_unavailable");
    expect(classifyCriticError({ answeredCount: 1, parseFailed: true })).toBe("critic_invalid_output");

    let b = createCriticBreaker();
    expect(shouldCallCritic(b)).toBe(true);
    b = recordCriticTransportFailure(b);
    expect(b.open).toBe(false);
    b = recordCriticTransportFailure(b);
    expect(b.open).toBe(true);
    expect(shouldCallCritic(b)).toBe(false);
    b = recordCriticSkippedStep(b);
    expect(shouldCallCritic(b)).toBe(false);
    b = recordCriticSkippedStep(b);
    expect(shouldCallCritic(b)).toBe(true); // 3rd step probes half-open
    b = recordCriticAnswer();
    expect(b.open).toBe(false);
  });

  it("maps step statuses to human labels including Done, not reviewed", () => {
    expect(goalStepLabel("done", { unverified: true })).toBe("Done, not reviewed");
    expect(goalStepLabel("done")).toBe("Done");
    expect(goalStepLabel("pending")).toBe("Not attempted");
    expect(goalStepLabel("pending", { goalStatus: "stopped" })).toBe("Stopped");
    expect(goalStepLabel("timed_out")).toBe("Timed out");
  });
});
