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
import type { Canvas, Item } from "../src/model.ts";
import {
  HOME_INBOX_EXPANDED_CAP,
  HOME_INBOX_INITIAL_CAP,
  HOME_RECENT_CAP,
  SWITCHER_PREVIEW_CAP,
  buildRecentCanvases,
  countHomeFilterMatches,
  effectiveActivityMs,
  filterCanvasesByChip,
  homeFilterQueryParam,
  parseCollapsedIds,
  parseHomeFilter,
  rankSpacesByActivity,
  serializeCollapsedIds,
  sliceInboxItems,
  slicePreviewGroup,
  sortCanvasesByActivity,
  toggleCollapsedId,
} from "../src/home-activity.ts";
import {
  CAREFUL_IFRAME_CSP,
  hasLocalWorkbenchContent,
  injectCarefulCspMeta,
  isAgentAuthoredItem,
  isDisallowedOutboundHost,
  isSiteGrantEligibleOrigin,
  stripResourceHintLinks,
  validateArgKeys,
} from "../src/careful.ts";
import { describeGcertStatus } from "../src/failures.ts";

const actor = { id: "usr_ada", name: "Ada" };

function mkCanvas(
  id: string,
  updatedAt: string,
  opts: { createdAt?: string; shelved?: boolean } = {},
): Canvas {
  return {
    id,
    title: id,
    description: "",
    properties: opts.shelved ? { shelved: "true" } : {},
    createdAt: opts.createdAt ?? updatedAt,
    createdBy: actor,
    updatedAt,
    updatedBy: actor,
  };
}

function mkItem(id: string, props: Record<string, string>, createdBy = actor): Item {
  return {
    id,
    x: 0,
    y: 0,
    width: 200,
    height: 120,
    title: id,
    description: "",
    properties: props,
    versions: [],
    currentVersionId: "",
    createdAt: "2026-12-01T00:00:00Z",
    createdBy,
    updatedAt: "2026-12-01T00:00:00Z",
    updatedBy: createdBy,
  };
}

describe("home-activity rules (OS1 ADR 0338 & ADR 0333 amendment)", () => {
  it("parses and serializes ?filter= URL parameters safely", () => {
    expect(parseHomeFilter(null)).toBe("all");
    expect(parseHomeFilter("WORKING")).toBe("working");
    expect(parseHomeFilter("needs-you")).toBe("needs-you");
    expect(parseHomeFilter("bogus")).toBe("all");
    expect(homeFilterQueryParam("all")).toBeNull();
    expect(homeFilterQueryParam("shared")).toBe("shared");
  });

  it("ranks canvases active-first, then busy-first, then max(lastOpenedAt, updatedAt)", () => {
    const a = mkCanvas("prj_a", "2026-12-01T10:00:00Z");
    const b = mkCanvas("prj_b", "2026-12-01T12:00:00Z");
    const c = mkCanvas("prj_c", "2026-12-01T08:00:00Z");
    const signals = {
      prj_c: { working: true },
      prj_a: { lastOpenedAt: Date.parse("2026-12-01T14:00:00Z") },
    };

    expect(effectiveActivityMs(a, signals.prj_a)).toBe(Date.parse("2026-12-01T14:00:00Z"));
    expect(sortCanvasesByActivity([a, b, c], signals).map((x) => x.id)).toEqual([
      "prj_c",
      "prj_a",
      "prj_b",
    ]);
    // Switcher promotes activeId to #1 even ahead of working canvases.
    expect(sortCanvasesByActivity([a, b, c], signals, "prj_b").map((x) => x.id)).toEqual([
      "prj_b",
      "prj_c",
      "prj_a",
    ]);
  });

  it("ranks spaces by working then latest live canvas activity, falling back to name", () => {
    const c1 = mkCanvas("prj_1", "2026-12-01T09:00:00Z");
    const c2 = mkCanvas("prj_2", "2026-12-01T11:00:00Z");
    const c3 = mkCanvas("prj_3", "2026-12-01T07:00:00Z");
    const spaces = [
      { id: "spc_alpha", name: "Alpha", canvasIds: ["prj_1"] },
      { id: "spc_beta", name: "Beta", canvasIds: ["prj_2"] },
      { id: "spc_gamma", name: "Gamma", canvasIds: ["prj_3"] },
      { id: "spc_empty", name: "Empty", canvasIds: [] },
    ];
    const ranked = rankSpacesByActivity(spaces, [c1, c2, c3], { prj_3: { working: true } });
    expect(ranked.map((s) => s.id)).toEqual(["spc_gamma", "spc_beta", "spc_alpha", "spc_empty"]);
  });

  it("filters by chip and counts dual-state (working + needsYou) canvases in both chips", () => {
    const c1 = mkCanvas("prj_1", "2026-12-01T09:00:00Z");
    const c2 = mkCanvas("prj_2", "2026-12-01T10:00:00Z");
    const c3 = mkCanvas("prj_3", "2026-12-01T11:00:00Z", { shelved: true });
    const signals = {
      prj_1: { working: true, needsYou: true },
      prj_2: { shared: true },
    };
    const counts = countHomeFilterMatches([c1, c2, c3], signals);
    expect(counts).toEqual({ all: 2, working: 1, needsYou: 1, shared: 1, archived: 1 });
    expect(filterCanvasesByChip([c1, c2, c3], "working", signals).map((x) => x.id)).toEqual(["prj_1"]);
    expect(filterCanvasesByChip([c1, c2, c3], "needs-you", signals).map((x) => x.id)).toEqual(["prj_1"]);
    expect(filterCanvasesByChip([c1, c2, c3], "shared", signals).map((x) => x.id)).toEqual(["prj_2"]);
    expect(filterCanvasesByChip([c1, c2, c3], "archived", signals).map((x) => x.id)).toEqual(["prj_3"]);
  });

  it("builds Recent row capped at 6 live canvases and slices Inbox 3 / 10 / scroll", () => {
    const list = Array.from({ length: 12 }, (_, i) =>
      mkCanvas(`prj_${i}`, `2026-12-01T${String(10 + i).padStart(2, "0")}:00:00Z`),
    );
    expect(buildRecentCanvases(list).length).toBe(HOME_RECENT_CAP);

    const collapsed = sliceInboxItems(list, false);
    expect(collapsed.visible).toHaveLength(HOME_INBOX_INITIAL_CAP);
    expect(collapsed.hiddenCount).toBe(9);
    expect(collapsed.scrollable).toBe(false);

    const expanded = sliceInboxItems(list, true);
    expect(expanded.visible).toHaveLength(12);
    expect(expanded.hiddenCount).toBe(0);
    expect(expanded.scrollable).toBe(12 > HOME_INBOX_EXPANDED_CAP);
  });

  it("persists collapsed group IDs prototype-safely and bypasses preview cap while filtering", () => {
    const parsed = parseCollapsedIds(JSON.stringify(["spc_1", "__proto__", "spc_1", "constructor", "spc_2"]));
    expect(parsed).toEqual(["spc_1", "spc_2"]);
    expect(toggleCollapsedId(parsed, "spc_1")).toEqual(["spc_2"]);
    expect(parseCollapsedIds(serializeCollapsedIds(["spc_a", "prototype"]))).toEqual(["spc_a"]);

    const items = [1, 2, 3, 4, 5];
    expect(slicePreviewGroup(items, { expanded: false, filtering: false, limit: SWITCHER_PREVIEW_CAP })).toEqual({
      visible: [1, 2, 3],
      hiddenCount: 2,
    });
    expect(slicePreviewGroup(items, { expanded: false, filtering: true, limit: SWITCHER_PREVIEW_CAP })).toEqual({
      visible: [1, 2, 3, 4, 5],
      hiddenCount: 0,
    });
  });
});

describe("careful rendering, workbench share warning, arg keys, and SSRF (OS1 ADR 0336/0337)", () => {
  it("strips passive resource-hint links outside script/style and injects strict CSP meta", () => {
    const html =
      '<!doctype html><html><head><link rel="preconnect" href="https://evil.test"><link rel="stylesheet" href="https://fonts.googleapis.com/css"><script>const x = "<link rel=prefetch href=https://ok>";</script></head><body>Hi</body></html>';
    const stripped = stripResourceHintLinks(html);
    expect(stripped).not.toContain("preconnect");
    expect(stripped).toContain('rel="stylesheet"');
    expect(stripped).toContain("<link rel=prefetch");

    const hardened = injectCarefulCspMeta(html);
    expect(hardened).toContain('http-equiv="x-dns-prefetch-control" content="off"');
    expect(hardened).toContain(CAREFUL_IFRAME_CSP);
  });

  it("detects agent-authored items and local workbench content for share warnings", () => {
    const humanItem = mkItem("itm_1", { kind: "document" });
    const agentItem = mkItem("itm_2", { kind: "document", "house.role": "reflection" });
    const sessionItem = mkItem("itm_3", { kind: "session", "workbench.driver": "antigravity" });

    expect(isAgentAuthoredItem(humanItem)).toBe(false);
    expect(isAgentAuthoredItem(humanItem, { usr_ada: "agent" })).toBe(true);
    expect(isAgentAuthoredItem(agentItem)).toBe(true);
    expect(isAgentAuthoredItem(sessionItem)).toBe(true);

    expect(hasLocalWorkbenchContent([humanItem])).toEqual({ hasLocal: false, count: 0, kinds: [] });
    expect(hasLocalWorkbenchContent([humanItem, sessionItem])).toEqual({
      hasLocal: true,
      count: 1,
      kinds: ["session"],
    });
  });

  it("rejects forbidden, non-ASCII, control, and case-folded duplicate argument keys", () => {
    expect(validateArgKeys({ url: "https://example.com", nested: [{ ok: true }] })).toEqual({ ok: true });
    expect(validateArgKeys({ url: "a", URL: "b" }).ok).toBe(false);
    expect(validateArgKeys({ "bad\u0000key": 1 }).ok).toBe(false);
    expect(validateArgKeys({ "café": 1 }).ok).toBe(false);
    expect(validateArgKeys(JSON.parse('{"__proto__": {}}')).ok).toBe(false);
  });

  it("blocks internal/SSRF hosts and multi-tenant/Google origins from site grants", () => {
    expect(isDisallowedOutboundHost("169.254.169.254")).toBe(true);
    expect(isDisallowedOutboundHost("198.18.0.1")).toBe(true);
    expect(isDisallowedOutboundHost("prod.google.com")).toBe(true);
    expect(isDisallowedOutboundHost("foo.googlers.com")).toBe(true);
    expect(isDisallowedOutboundHost("router.home.arpa")).toBe(true);
    expect(isDisallowedOutboundHost("example.com")).toBe(false);

    expect(isSiteGrantEligibleOrigin("https://docs.example.com")).toBe(true);
    expect(isSiteGrantEligibleOrigin("http://docs.example.com")).toBe(false);
    expect(isSiteGrantEligibleOrigin("https://storage.googleapis.com")).toBe(false);
    expect(isSiteGrantEligibleOrigin("https://www.google.com")).toBe(false);
    expect(isSiteGrantEligibleOrigin("https://gist.github.com")).toBe(false);
    expect(isSiteGrantEligibleOrigin("https://my-app.run.app")).toBe(false);
  });
});

describe("describeGcertStatus (OS1 ADR 0323 amendment)", () => {
  it("classifies ok, <2h expiring, and offline recovery states", () => {
    expect(describeGcertStatus({ remainingSec: 2 * 60 * 60 + 60 }).level).toBe("ok");
    const expiring = describeGcertStatus({ remainingSec: 90 * 60 });
    expect(expiring.level).toBe("expiring");
    expect(expiring.headline).toContain("1h 30m");
    expect(expiring.command).toBe("gcert");

    const offlineUnknown = describeGcertStatus({
      remainingSec: null,
      offline: true,
      previouslyConnected: true,
    });
    expect(offlineUnknown.level).toBe("offline");
    expect(offlineUnknown.command).toBe("gcert");
  });
});
