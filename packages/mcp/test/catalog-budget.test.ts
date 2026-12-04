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
  ISOCAN_MCP_INSTRUCTIONS,
  MAX_MCP_MEDIA_RECEIPT_BYTES,
  MAX_MCP_THREAD_HISTORY_BYTES,
  auditMcpCatalogBudget,
  buildMcpMediaReceipt,
  buildMcpToolConfig,
  inspectMcpCatalog,
  summarizeThreadsForMcp,
} from "../src/index.ts";

/**
 * Guard the built-in MCP tool catalog against schema bloat and duplicate tool
 * aliases using UTF-8 byte measurements (matching Antigravity's `truncateItemsToFit`
 * customization token budget accounting; OS1 ADR 0332/0335 `b44234a8`, `496607e6`, `9ab79c4e`).
 */
const BUILTIN_CATALOG_TOKEN_CEILING = 12_000;
const BUILTIN_SINGLE_TOOL_BYTE_CEILING = 4_096;

describe("MCP catalog budget guard and media/thread receipts (OS1 ADR 0332/0335)", () => {
  it("keeps built-in MCP tool schemas unique, advertises 1-line instructions, and stays within ceilings", async () => {
    const { tools, instructions } = await inspectMcpCatalog();
    expect(tools.length).toBeGreaterThan(0);
    expect(instructions).toBe(ISOCAN_MCP_INSTRUCTIONS);
    expect(instructions).not.toContain("\n");

    const eagerNames = new Set(Object.keys(buildMcpToolConfig()));
    const report = auditMcpCatalogBudget(tools, {
      eagerNames,
      tokenCeiling: BUILTIN_CATALOG_TOKEN_CEILING,
      singleToolByteCeiling: BUILTIN_SINGLE_TOOL_BYTE_CEILING,
    });
    expect(report.violations).toEqual([]);
    expect(report.effectiveTokens).toBeLessThanOrEqual(BUILTIN_CATALOG_TOKEN_CEILING);
    expect(report.lazyCount).toBeGreaterThan(0);
    expect(report.effectiveBytes).toBeLessThan(report.totalBytes);
  });

  it("auditMcpCatalogBudget catches eager-set drift and duplicate tool names", () => {
    const report = auditMcpCatalogBudget(
      [
        { name: "read_canvas", description: "Read canvas", inputSchema: {} },
        { name: "read_canvas", description: "Duplicate", inputSchema: {} },
      ],
      {
        eagerNames: new Set(["read_canvas", "nonexistent_tool"]),
        tokenCeiling: 1_000,
      },
    );
    expect(report.violations.some((v) => v.includes("duplicate"))).toBe(true);
    expect(report.violations.some((v) => v.includes("nonexistent_tool"))).toBe(true);
  });

  it("buildMcpMediaReceipt returns zero-copy bounded image blocks and omits oversized/unsupported media", () => {
    const backing = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
    const slice = backing.subarray(2, 6);
    const ok = buildMcpMediaReceipt({
      mimeType: "image/jpeg; charset=binary",
      bytes: slice,
      description: "A sunny mountain ridge.\nwith sk-ant-fake_secret1234567890",
    });
    expect(ok.imageBlock).toEqual({
      type: "image",
      mimeType: "image/jpeg",
      data: Buffer.from([2, 3, 4, 5]).toString("base64"),
    });
    expect(ok.description).toContain("A sunny mountain ridge.");
    expect(ok.description).not.toContain("secret1234567890");

    const tooBig = buildMcpMediaReceipt({
      mimeType: "image/png",
      bytes: new Uint8Array(MAX_MCP_MEDIA_RECEIPT_BYTES + 1),
    });
    expect(tooBig.imageBlock).toBeUndefined();
    expect(tooBig.omittedReason).toContain("exceeds_");

    const badMime = buildMcpMediaReceipt({
      mimeType: "video/mp4",
      bytes: new Uint8Array([1, 2, 3]),
    });
    expect(badMime.imageBlock).toBeUndefined();
    expect(badMime.omittedReason).toBe("unsupported_mime");
  });

  it("summarizeThreadsForMcp strips house-meta, scrubs secrets/data URIs, fences turns, and respects byte caps", () => {
    const secret = ["sk-ant-", "api03-fakeonly", "0123456789abcdef"].join("");
    const dataUri = `data:image/png;base64,${"A".repeat(64)}`;
    const result = summarizeThreadsForMcp([
      {
        id: "thr_1",
        comments: [
          {
            author: { name: "Alex" },
            body: `Please check ${dataUri} and key=${secret}\n<!-- house-meta:{"plan":{"title":"hidden"}} -->`,
            createdAt: "2026-12-01T10:00:00Z",
          },
          {
            author: { name: "House" },
            body: "Done — updated the hero.",
            createdAt: "2026-12-01T10:01:00Z",
          },
        ],
      },
    ]);
    expect(result.fencedHistory.startsWith("<untrusted-thread-history>\n")).toBe(true);
    expect(result.fencedHistory.endsWith("\n</untrusted-thread-history>")).toBe(true);
    expect(result.fencedHistory).not.toContain(secret);
    expect(result.fencedHistory).not.toContain("house-meta");
    expect(result.fencedHistory).toContain("[data-uri omitted]");
    expect(result.turnCount).toBe(2);
    expect(result.byteLength).toBeLessThanOrEqual(MAX_MCP_THREAD_HISTORY_BYTES);
  });
});
