import { describe, expect, it } from "vitest";
import { sanitizeMarkdownUrl } from "../src/careful.ts";
import { computeDemeanedTagEffects, decidePairwiseGate, swapDebiasPair } from "../src/jev.ts";
import { computeFocusFrameLayout, resolveFocusViewportHeight } from "../src/node-chrome.ts";
import { chooseInitialViewport, filterOutlierBoxes } from "../src/safe-viewport.ts";
import {
  LiveSendScheduler,
  isLiveTurnSettled,
  resolveLiveModelCapabilities,
  sanitizeLiveToolResponse,
} from "../src/voice-choreography.ts";

describe("Item 1: sanitizeMarkdownUrl (Stitch markdownUrlSecurity)", () => {
  it("permits raster base64 data URIs on src and rejects SVG data URIs", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const svg = "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+";
    expect(sanitizeMarkdownUrl(png, "src")).toBe(png);
    expect(sanitizeMarkdownUrl(png, "href")).toBe("");
    expect(sanitizeMarkdownUrl(svg, "src")).toBe("");
    expect(sanitizeMarkdownUrl("data:image/png;base64,not!valid", "src")).toBe("");
  });

  it("blocks protocol-relative, backslash, control-char, and script URLs", () => {
    expect(sanitizeMarkdownUrl("//evil.example/x", "href")).toBe("");
    expect(sanitizeMarkdownUrl("/\\evil.example/x", "href")).toBe("");
    expect(sanitizeMarkdownUrl("\\evil.example/x", "href")).toBe("");
    expect(sanitizeMarkdownUrl("/%2fevil.example", "href")).toBe("");
    expect(sanitizeMarkdownUrl("/%5cevil.example", "href")).toBe("");
    expect(sanitizeMarkdownUrl("https://ok.example/\u0007bad", "href")).toBe("");
    expect(sanitizeMarkdownUrl("javascript:alert(1)", "href")).toBe("");
    expect(sanitizeMarkdownUrl("vbscript:msgbox(1)", "href")).toBe("");
  });

  it("preserves safe schemes, fragments, and canvas-relative paths", () => {
    expect(sanitizeMarkdownUrl("  https://isocan.io/docs  ", "href")).toBe("https://isocan.io/docs");
    expect(sanitizeMarkdownUrl("mailto:hi@isocan.io", "href")).toBe("mailto:hi@isocan.io");
    expect(sanitizeMarkdownUrl("#heading-1", "href")).toBe("#heading-1");
    expect(sanitizeMarkdownUrl("./diagram.png", "src")).toBe("./diagram.png");
    expect(sanitizeMarkdownUrl("docs/spec.md#part-2", "href")).toBe("docs/spec.md#part-2");
  });
});

describe("Item 3: outlier-resistant initial viewport fit (Stitch viewportFitUtils)", () => {
  it("frames the main cluster when a single distant outlier would crush zoom below 0.15", () => {
    const cluster = [
      { x: 0, y: 0, width: 400, height: 600 },
      { x: 480, y: 0, width: 400, height: 600 },
      { x: 960, y: 0, width: 400, height: 600 },
      { x: 1440, y: 0, width: 400, height: 600 },
    ];
    const stray = { x: 25000, y: 0, width: 400, height: 600 };
    expect(filterOutlierBoxes([...cluster, stray])).toHaveLength(4);

    const res = chooseInitialViewport({
      view: { width: 1280, height: 800 },
      boxes: [...cluster, stray],
    });
    expect(res.source).toBe("fit");
    expect(res.viewport.scale).toBeGreaterThan(0.5);
  });

  it("never drops items on normal spread canvases under the 2000px floor", () => {
    const boxes = [
      { x: 0, y: 0, width: 300, height: 300 },
      { x: 400, y: 0, width: 300, height: 300 },
      { x: 800, y: 0, width: 300, height: 300 },
      { x: 1800, y: 0, width: 300, height: 300 },
    ];
    expect(filterOutlierBoxes(boxes)).toBe(boxes);
  });
});

describe("Item 4: Live voice wire safety (Stitch LiveModelProfile + LiveSendScheduler)", () => {
  it("resolves extended-thinking wire rules and strips unsupported scheduling", () => {
    const ext = resolveLiveModelCapabilities("gemini-3.8-live-extended-thinking");
    expect(ext.supportsResponseScheduling).toBe(false);
    expect(ext.usesAsyncReasoning).toBe(true);
    expect(ext.includesAllVideoInTurn).toBe(true);
    expect(ext.reGreetOnResume).toBe(false);

    expect(isLiveTurnSettled(ext, true, "IN_PROGRESS")).toBe(false);
    expect(isLiveTurnSettled(ext, true, "IDLE")).toBe(true);

    const stripped = sanitizeLiveToolResponse(ext, { id: "c1", response: { ok: true }, scheduling: "SILENT" });
    expect("scheduling" in stripped).toBe(false);

    const standard = resolveLiveModelCapabilities("gemini-3.8-live");
    expect(standard.supportsResponseScheduling).toBe(true);
    expect(sanitizeLiveToolResponse(standard, { id: "c1", scheduling: "SILENT" }).scheduling).toBe("SILENT");
  });

  it("serializes queued sends and debounces bursty categories while never dropping context_update", async () => {
    let clock = 10_000;
    const gaps: number[] = [];
    const sent: string[] = [];
    const scheduler = new LiveSendScheduler({
      now: () => clock,
      gapMs: 150,
      wait: async (ms) => {
        gaps.push(ms);
        clock += ms;
      },
    });
    expect(scheduler.enqueue("annotation", () => sent.push("a1"))).toBe(true);
    expect(scheduler.enqueue("context_update", () => sent.push("c1"))).toBe(true);
    expect(scheduler.enqueue("context_update", () => sent.push("c2"))).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toEqual(["a1", "c1", "c2"]);
    expect(gaps).toEqual([150, 150]);
    expect(scheduler.enqueue("annotation", () => sent.push("a2"))).toBe(false);
    clock += 3001;
    expect(scheduler.enqueue("annotation", () => sent.push("a3"))).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toEqual(["a1", "c1", "c2", "a3"]);
    scheduler.dispose();
  });
});

describe("Item 6: swap-debiased pairwise gate & demeaned tag effects (Stitch openstitch-gym)", () => {
  it("debias-averages swapped pairwise probabilities and orders worst-first fixes", () => {
    const debiased = swapDebiasPair(0.8, 0.4);
    expect(debiased.prob).toBeCloseTo(0.6);
    expect(debiased.positionBias).toBeCloseTo(0.4);

    const gate = decidePairwiseGate(
      { typography: 0.32, color: 0.72, distinctive: 0.21, hierarchy: 0.48 },
      { maxFixes: 2 },
    );
    expect(gate.flagged).toEqual(["distinctive", "typography", "hierarchy"]);
    expect(gate.fixes).toHaveLength(2);
    expect(gate.fixes[0]).toMatch(/^Direction:/);
    expect(gate.fixes[1]).toMatch(/^Typography:/);
  });

  it("computes scenario-demeaned tag effects to isolate causal slop tags", () => {
    const effects = computeDemeanedTagEffects([
      { scenarioId: "s1", prob: 0.8, tags: ["custom-font"] },
      { scenarioId: "s1", prob: 0.2, tags: ["default-font"] },
      { scenarioId: "s2", prob: 0.9, tags: ["custom-font"] },
      { scenarioId: "s2", prob: 0.5, tags: ["default-font"] },
    ]);
    expect(effects[0]!.tag).toBe("default-font");
    expect(effects[0]!.deltaDemeanedProb).toBeCloseTo(-0.25);
    expect(effects[1]!.tag).toBe("custom-font");
    expect(effects[1]!.deltaDemeanedProb).toBeCloseTo(0.25);
  });
});

describe("Item 7: canonical Focus viewport framing (Stitch focusViewport + focusLayout)", () => {
  it("resolves mobile/tablet/desktop viewport heights and omits device clamp for documents", () => {
    expect(resolveFocusViewportHeight(390)).toBe(884);
    expect(resolveFocusViewportHeight(768)).toBe(1024);
    expect(resolveFocusViewportHeight(1280)).toBe(800);
    expect(resolveFocusViewportHeight(640, { kind: "document" })).toBeUndefined();
    expect(resolveFocusViewportHeight(640, { kind: "markdown" })).toBeUndefined();
  });

  it("frames above the fold at scale <= 1 and reports cropHeight for tall screens", () => {
    const viewportHeight = resolveFocusViewportHeight(390);
    const layout = computeFocusFrameLayout({
      stageWidth: 1440,
      stageHeight: 900,
      nodeWidth: 390,
      nodeHeight: 2400,
      ...(viewportHeight !== undefined ? { viewportHeight } : {}),
    });
    expect(layout.scale).toBeLessThanOrEqual(1);
    expect(layout.cropHeight).not.toBeNull();
    expect(layout.iframeHeight).toBe(layout.cropHeight);
    expect(layout.frameHeight).toBeLessThanOrEqual(900 - 160);
  });
});
