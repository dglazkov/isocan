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

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { css, rules } from "./cssrules.ts";

/**
 * **The lift** (groups-by-hand phase 1): what the hand is holding wears a
 * deeper shadow, and nothing else about it changes.
 *
 * The rule that matters is the negative one. A picked-up card would look
 * bigger in the world, but then you could not see where it is about to land —
 * and an item's position under the hand is a fact, not decoration
 * (docs/research/2026-08-28-motion.md). So the lift is depth only: no
 * transform, no scale, no offset, and the old `opacity: 0.92` comes off,
 * because a translucent card is hardest to read exactly when you are placing
 * it. The journey `lift` (scripts/journeys.mjs) proves the same thing in a
 * real browser; this holds the sheet to it on every run.
 */
const item = readFileSync(fileURLToPath(new URL("../src/components/ItemView.tsx", import.meta.url)), "utf8");
const all = rules();
const selects = (r: { selector: string }, cls: string) =>
  r.selector.split(",").some((s) => new RegExp(`\\.item(\\.[\\w-]+)*\\.${cls}(?![\\w-])`).test(s.trim()) && !/\s/.test(s.trim()));
const MOVES = /\b(transform|scale|translate|rotate|top|left|right|bottom|width|height|margin|inset)\s*:/;

describe("the lift", () => {
  it("has a shadow token in both themes", () => {
    const light = /:root,\s*:root\[data-theme="light"\]\s*\{(.*?)\n\}/s.exec(css)![1]!;
    const dark = /:root\[data-theme="dark"\]\s*\{(.*?)\n\}/s.exec(css)![1]!;
    // The resting halo (--shadow-item, 8 Oct 2026) and the lift, in both
    // themes; a card in the hand must reach further than one at rest, or you
    // cannot see what you are holding.
    const reach = (block: string, token: string) => {
      const value = new RegExp(`${token}:\\s*([^;]+);`).exec(block)?.[1] ?? "";
      return Math.max(0, ...[...value.matchAll(/(\d+)px\s+rgba/g)].map((m) => Number(m[1])));
    };
    for (const block of [light, dark]) {
      expect(reach(block, "--shadow-item")).toBeGreaterThan(0);
      expect(reach(block, "--shadow-lift")).toBeGreaterThan(reach(block, "--shadow-item"));
    }
  });

  it("leaves .item.dragging opaque and where it is", () => {
    const dragging = all.filter((r) => r.at.length === 0 && selects(r, "dragging"));
    expect(dragging.length).toBeGreaterThan(0);
    for (const r of dragging) {
      expect(r.body, r.selector).not.toMatch(/opacity\s*:/);
      expect(r.body, r.selector).not.toMatch(MOVES);
    }
  });

  it("is a shadow and only a shadow, on every kind that lifts", () => {
    const lifted = all.filter((r) => r.at.length === 0 && selects(r, "lifted"));
    // The card, a group or area frame (which lies flat at rest), and paper.
    expect(lifted.map((r) => r.selector)).toEqual(
      expect.arrayContaining([".item.lifted", ".item.area.lifted", ".item.textnode.paper.lifted"]),
    );
    for (const r of lifted) {
      expect(r.body, r.selector).toMatch(/box-shadow:\s*var\(--shadow-lift\)\s*;/);
      expect(r.body, r.selector).not.toMatch(MOVES);
      expect(r.body, r.selector).not.toMatch(/opacity\s*:/);
    }
  });

  it("eases in at 120ms, settles over 160ms, and swaps instantly under reduced motion", () => {
    const base = all.find((r) => r.at.length === 0 && r.selector === ".item" && /transition/.test(r.body));
    expect(base?.body).toMatch(/transition:\s*box-shadow 160ms/);
    expect(all.find((r) => r.at.length === 0 && r.selector === ".item.lifted")!.body).toMatch(/transition-duration:\s*120ms/);
    const reduced = all.filter((r) => r.at.some((a) => a.includes("prefers-reduced-motion: reduce")) && selects(r, "lifted"));
    expect(reduced.some((r) => /transition:\s*none/.test(r.body) && r.selector.split(",").map((s) => s.trim()).includes(".item"))).toBe(true);
  });

  it("leaves the resting shadow on while the camera moves", () => {
    // `.panning .item { box-shadow: none }` (13 Oct 2026) faded every halo out
    // on a pan's first frame and back after its last — a pop at both ends that
    // bought no frames: the world has no layer of its own, so a pan repaints
    // either way, and the 160ms transition above ran on every item twice.
    const moving = all.filter((r) => r.selector.split(",").some((s) => /\.panning\b.*\.item\b/.test(s)));
    expect(moving.length).toBeGreaterThan(0);
    for (const r of moving) expect(r.body, r.selector).not.toMatch(/box-shadow\s*:/);
  });

  it("is worn by what the hand holds, not by what it carries", () => {
    // `.dragging` is on every rider (an area's contents, an item's marks);
    // `.lifted` is on the drag's roots alone — so a dragged group lifts its
    // frame and not its twenty members.
    const gesture = readFileSync(new URL("../src/stores/gestureStore.ts", import.meta.url), "utf8");
    expect(item).toMatch(/\$\{lifted \? " lifted" : ""\}/);
    expect(gesture).toMatch(/st\.drag\?\.lift\?\.includes\(itemId\)/);
    expect(gesture).toMatch(/st\.groupPreview\?\.lift\?\.includes\(itemId\)/);
    // And only once the press has become a drag.
    expect(item).toMatch(/if \(!moved\) semantic\?\.lift\(\);\s*moved = true;/);
  });
});
