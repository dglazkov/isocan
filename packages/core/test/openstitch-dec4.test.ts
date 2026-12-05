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
import { extractCarefulWaitingToolCall, type CarefulWaitingToolCall } from "@isocan/core/careful";
import { clampLastError } from "@isocan/core/failures";
import {
  PRESENCE_NOTE_THROTTLE_MS,
  matchesAgentNameAddress,
  shouldEmitPresenceContextNote,
  type PresenceNoteTrackerState,
} from "@isocan/core/voice-choreography";

describe("OpenStitch 4 Dec rules — careful waiting-step extraction (489f52dc, 513829c9)", () => {
  it("falls back to step.generic.args when TruncateStepMetadata strips metadata.toolCall.argumentsJson", () => {
    const call: CarefulWaitingToolCall | null = extractCarefulWaitingToolCall({
      metadata: { toolCall: { id: "tc_1", name: "run_command" } },
      generic: { args: { CommandLine: "ls -la" } },
    });
    expect(call).toEqual({
      name: "run_command",
      toolCallId: "tc_1",
      args: { CommandLine: "ls -la" },
      malformed: false,
    });
  });

  it("wraps bare mcpTool steps as call_mcp_tool so empty serverName fails closed", () => {
    const call = extractCarefulWaitingToolCall({
      metadata: { toolCall: { id: "tc_2", name: "list_docs" } },
      mcpTool: { serverName: "", toolName: "list_docs", arguments: { q: "spec" } },
    });
    expect(call).toEqual({
      name: "call_mcp_tool",
      toolCallId: "tc_2",
      args: { ServerName: "", ToolName: "list_docs", Arguments: { q: "spec" } },
      malformed: false,
    });
  });

  it("extracts typed readUrlContent steps and preserves canonical toolCallId", () => {
    const call = extractCarefulWaitingToolCall({
      metadata: { modifiedToolCall: { id: "tc_3", name: "read_url_content" } },
      readUrlContent: { url: "https://example.com/doc" },
    });
    expect(call).toEqual({
      name: "read_url_content",
      toolCallId: "tc_3",
      args: { Url: "https://example.com/doc" },
      malformed: false,
    });
  });

  it("marks malformed inline argumentsJson as malformed: true instead of coercing to {}", () => {
    const call = extractCarefulWaitingToolCall({
      metadata: { toolCall: { id: "tc_4", name: "run_command", argumentsJson: "{broken" } },
    });
    expect(call).toEqual({
      name: "run_command",
      toolCallId: "tc_4",
      args: {},
      malformed: true,
    });
  });
});

describe("OpenStitch 4 Dec rules — clampLastError (a06fce98)", () => {
  it("scrubs secrets and clamps long error messages", () => {
    const clamped = clampLastError(new Error(`failed with key sk-ant-secret1234567890 ${"x".repeat(300)}`), 60);
    expect(clamped).not.toContain("sk-ant-secret");
    expect(Array.from(clamped).length).toBeLessThanOrEqual(60);
    expect(clamped.endsWith("…")).toBe(true);
    expect(clampLastError(null)).toBe("");
  });
});

describe("OpenStitch 4 Dec rules — dynamic name addressing & throttled presence notes (ADR 0350 B10–B11)", () => {
  it("matches dynamic agent names (>= 3 letters, non-stopword) with leading and anywhere modes", () => {
    expect(matchesAgentNameAddress("Hey Osian, tidy the hero cards", "Osian", { requireLeading: true })).toBe(true);
    expect(matchesAgentNameAddress("Osian, come back", "@Osian", { requireLeading: true })).toBe(true);
    expect(matchesAgentNameAddress("Tell Osian to wait", "Osian", { requireLeading: true })).toBe(false);
    expect(matchesAgentNameAddress("Tell Osian to wait", "Osian")).toBe(true);
    expect(matchesAgentNameAddress("Hey Al, hi", "Al")).toBe(false);
    expect(matchesAgentNameAddress("Hey bot, hi", "bot")).toBe(false);
  });

  it("throttles silent presence context notes to 2s and suppresses duplicate signatures", () => {
    let state: PresenceNoteTrackerState = { lastSignature: null, lastSentAt: 0 };
    const first = shouldEmitPresenceContextNote(state, "dock:hidden", 1_000);
    expect(first.emit).toBe(true);
    state = first.next;

    // Duplicate signature suppressed even after throttle window.
    expect(shouldEmitPresenceContextNote(state, "dock:hidden", 1_000 + PRESENCE_NOTE_THROTTLE_MS + 500).emit).toBe(false);

    // Changed signature within 2s suppressed.
    expect(shouldEmitPresenceContextNote(state, "dock:open", 1_000 + 500).emit).toBe(false);

    // Changed signature after 2s emits.
    const next = shouldEmitPresenceContextNote(state, "dock:open", 1_000 + PRESENCE_NOTE_THROTTLE_MS);
    expect(next.emit).toBe(true);
    expect(next.next.lastSignature).toBe("dock:open");
  });
});
