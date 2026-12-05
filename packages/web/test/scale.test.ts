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
import { appSheets, rules } from "./cssrules.ts";

/**
 * The measures this stylesheet is written in.
 *
 * Colour has had a guard since the first design review (`tokens.test.ts`), and
 * it works: **zero** literal colours outside the token blocks. The other two
 * axes a design system is made of — how far apart things sit, and how round
 * their corners are — have had none, and three consecutive design reviews have
 * measured the same drift and written the same paragraph. A finding on its
 * third run does not need a fourth paragraph.
 *
 * This is deliberately NOT a scale. Nobody has chosen 4px-and-multiples for
 * this app, and a test that imposed one would be my taste wearing a green
 * check. What it holds is the weaker claim that is entirely the repo's own:
 * **do not invent a new step.** Reuse one of the values already here, or add a
 * token — either is fine, and inventing a 26th spacing value because 13 looked
 * right in one place is the thing `slop.ts` calls "spacing by eyeball" and the
 * thing nobody can name when the screen reads as sloppy.
 *
 * So every count below is an EQUALITY, not a ceiling, and the number is the
 * measurement taken on 2026-08-24. Adding a rule that reuses an existing step
 * changes nothing. Inventing a step fails. Removing the last use of one also
 * fails — and the fix for that is to lower the number here, which is how the
 * improvement gets recorded instead of quietly becoming the new slack.
 *
 * Values in `calc(… / var(--scale))` are skipped throughout: those are screen
 * pixels inside the zoomed world, they are guarded by `worldchrome.test.ts`,
 * and they are not steps in this scale.
 */

const css = readFileSync(fileURLToPath(new URL("../src/styles.css", import.meta.url)), "utf8");
/**
 * Every sheet the app's own screens are written in — `styles.css` and the
 * twenty beside their components — not `styles.css` alone (BC-6/BC-4, 27 Sep
 * 2026). The split-out sheets had invented steps no count could see. A
 * module's sheet is not here: a module brings its own look, and `tokens.test.ts`
 * holds what it borrows from the app.
 */
const appCss = appSheets.map((s) => s.text).join("\n");
/** Comments discuss measurements at length; they do not set them. */
const bare = appCss.replace(/\/\*[\s\S]*?\*\//g, "");
/** The `:root` blocks are where a step is DECLARED. Everything else uses one. */
const outside = bare.replace(/:root[^{]*\{[^}]*\}/gs, "");

/**
 * Pixel lengths in one family of properties.
 *
 * A value that references a custom property is skipped whole, because it is
 * not a step being invented: `calc(6px / var(--scale))` is a screen pixel
 * inside the zoomed world (`worldchrome.test.ts` owns those), and
 * `calc(var(--radius) - 1px)` is the token minus a border — the `1px` there is
 * the hairline it sits inside, and counting it as a 15th radius step is how the
 * first draft of this test failed.
 */
function lengths(property: RegExp, text: string = outside): number[] {
  const out: number[] = [];
  for (const declaration of text.matchAll(property)) {
    const value = declaration[declaration.length - 1] ?? "";
    if (/var\(--/.test(value)) continue;
    for (const px of value.matchAll(/(\d*\.?\d+)px/g)) out.push(parseFloat(px[1]!));
  }
  return out;
}

const SPACING = /(?:^|[;{\s])(?:margin|padding|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block|start|end))?\s*:\s*([^;{}]+)/g;
const RADIUS = /(?:^|[;{\s])border(?:-[a-z]+)?-radius\s*:\s*([^;{}]+)/g;
const FONT_SIZE = /(?:^|[;{\s])font-size\s*:\s*([^;{}]+)/g;

/**
 * **Two surfaces, two scales, two measurements.**
 *
 * This file was measured against the app — the canvas, its panels, its chrome
 * — and every number in it was right for that. Then the front page arrived and
 * pushed all three counts over at once, and the first instinct (tokenize the
 * page's steps) was wrong twice over: the page was redesigned again within the
 * hour, so the tokens were obsolete before they were pushed, and a landing
 * page squeezed into 12/14/16 would read like a settings dialog anyway.
 *
 * Measured rather than argued: partitioning the stylesheet gives the APP
 * spacing 25, radii 14, type 17 — exactly this file's original numbers. The
 * front page was the whole of the excess. So the split costs the app's guard
 * nothing and keeps it at full strength on the surface it was written for.
 *
 * The front page gets its own counts rather than an exemption. It is younger
 * and still being designed, so its numbers are expected to move — but
 * deliberately, in a diff, which is the entire point of counting.
 *
 * **The split is by SURFACE, not by page** (phase 13.7). The terms page joined
 * the front door — same audience, same reading distance, same column of prose —
 * and it is counted with the front page rather than with the app or in a third
 * bucket of its own. A per-page bucket would make every new page its own scale,
 * which is the discipline dissolving one page at a time; the question worth
 * asking is whether the door's second page invented a step its first page did
 * not have. Measured when it landed: it did not. All three door numbers below
 * are unchanged from 2026-08-24, and the APP numbers are unchanged too, which
 * is what says the partition still cuts where it claims to.
 */
function partition(): { app: string; front: string } {
  const app: string[] = [];
  const front: string[] = [];
  // Parsed by `cssrules.ts` rather than by a regex here. The regex this used
  // to run could not nest, so `.front-row` — which lives inside
  // `@media (max-width: 720px)` — had `@media (max-width: 720px)` for a
  // selector, landed in the APP bucket, and made a front-page-only step fail
  // the app's count with a message pointing at the wrong scale. Reproduced,
  // then fixed.
  //
  // `at` is consulted as well as the selector: a door rule inside a media
  // query belongs to the door, and asking the selector alone is the bug above.
  const doorish = (text: string) => /\.front[-\b]|\.terms[-\b]/.test(text);
  for (const rule of appSheets.flatMap((s) => rules(s.text))) {
    (doorish(rule.selector) || rule.at.some(doorish) ? front : app).push(
      `${rule.selector}{${rule.body}}`,
    );
  }
  return { app: app.join("\n"), front: front.join("\n") };
}
const { app: APP_CSS, front: FRONT_CSS } = partition();

const spacing = lengths(SPACING, APP_CSS);
const radii = lengths(RADIUS, APP_CSS);
const frontSpacing = lengths(SPACING, FRONT_CSS);
const frontRadii = lengths(RADIUS, FRONT_CSS);
/**
 * Font sizes, skipping any value that names a token — for the same reason
 * `lengths` skips them, which this originally did not.
 *
 * A size behind a custom property is not a step being invented; it is one
 * being DECLARED, which is the second half of this file's own instruction
 * ("reuse one of these, or add a token"). Counting `var(--front-title)` as a
 * distinct size made that instruction impossible to follow: taking the token
 * route failed the test that asked for it, and the only way to green was to
 * inline the literal the test was written to discourage.
 */
const typeIn = (text: string) =>
  [...text.matchAll(FONT_SIZE)]
    // `12px !important` is 12px: the priority is not a size.
    .map((m) => (m[1] ?? "").trim().replace(/\s*!important$/, ""))
    .filter((value) => !/var\(--/.test(value));
const sizes = typeIn(APP_CSS);
const frontSizes = typeIn(FRONT_CSS);

const distinct = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

/**
 * Every check here counts things, and a counter that has stopped counting
 * reports zero and passes (lessons.md #8, #14). So the parser is asserted
 * first, against floors far below today's numbers: if a regex stops matching,
 * these fail with "the parser" in the message rather than the rest of the file
 * turning green.
 */
describe("the parser can still see the stylesheet", () => {
  it("finds the declarations it is about to count", () => {
    expect(spacing.length, "no spacing lengths found — the regex broke").toBeGreaterThan(300);
    expect(radii.length, "no radius lengths found — the regex broke").toBeGreaterThan(80);
    expect(sizes.length, "no font-sizes found — the regex broke").toBeGreaterThan(100);
  });

  it("strips the token blocks, where a step is declared rather than used", () => {
    // `--radius: 8px` lives in :root and must not be counted as a use of 8.
    expect(outside).not.toMatch(/--radius:/);
    expect(bare.length - outside.length).toBeGreaterThan(400);
  });
});

/**
 * 24 distinct spacing values, measured 2026-08-29 — one FEWER than the 25
 * counted on 24 Aug, which is the direction this number is supposed to move.
 * The canvases page lost its `48px` page padding when it took the shared
 * `--edge` inset like every other surface; nothing else used 48.
 * The long tail is the tell: 13px appears once, 28px once, 34px twice, 40px
 * once, 96px once. Those are eyeballed, and each one is a step somebody else
 * now has to decide whether to match.
 */
describe("spacing", () => {
  /* 24 → 22 when the ⌘K message bar was removed and took its two private
     steps with it. Lowering is the record of the fix, as the message says.
     22 → 27 on 27 Sep 2026, and not by anything new: this began reading the
     sheets beside the components (BC-6/BC-4), which had already invented 44,
     50, 76, 80 and 112 — the phone face, the presenter's sheets and the
     public catalogue — where no count could see them. Recorded as found; each is a step to fold back. */
  const SPACING_STEPS = 27;

  it("invents no new step", () => {
    expect(
      distinct(spacing).length,
      `spacing steps: ${distinct(spacing).join(", ")}. Reuse one of these, or add a token. ` +
        "If you REMOVED one, lower the number in this test — that is the record of the fix.",
    ).toBe(SPACING_STEPS);
  });

  it("keeps the count honest by naming the declaration total too", () => {
    // A refactor that halves the file while keeping all the steps is not caught
    // by the count above, and should not be — but a jump in declarations with
    // no jump in steps is exactly the shape of healthy growth, so it is worth
    // being able to see. Generous bounds; this is a trip-wire, not a budget.
    // Raised 900 -> 950 when the questionnaire dock (.q-*) landed, and
    // 950 -> 960 for the arrival toasts (.joined-*): three declarations, all
    // on existing steps. 960 -> 1320 on 27 Sep 2026 when the component
    // sheets were counted too (BC-6/BC-4): 340 declarations that were always
    // there, measured at 1,291. 1320 -> 1340 on 14 Oct 2026 for the proposal
    // marks and their Delete toast (proactive-agent phase 1): fifteen
    // declarations, all on existing steps, against a total already at 1,318.
    // 1340 -> 1350 the same day for the morning review (phase 3): six
    // declarations, all on existing steps, against a total at 1,338; the
    // digest's own rules moved from phone.css rather than being restated.
    // 1350 -> 1360 the same day for the Explain panel (phase 4): ten
    // declarations, all on existing steps, against a total at 1,344; the
    // panel's sheet restates the morning panel's measures rather than
    // sharing a sheet across two lazy chunks.
    // 1360 -> 1390 on 14 Oct 2026 for the brief card (phase 5): twenty-six
    // lengths in its own lazy sheet, all on existing steps, against a total
    // at 1,355; the card's lines, its editor and the re-read's three piles.
    // 1390 -> 1420 on 14 Oct 2026 for changes ripple (phase 6): the pulse
    // strip and the ripple panel in their own lazy sheet, all on existing
    // steps, taking the total to 1,405; the panel restates Explain's
    // measures rather than sharing a sheet across two lazy chunks.
    // 1420 -> 1470 on 14 Oct 2026 for walking it as someone else (phase 9):
    // the walk panel's lanes, thumbnails, low-vision swatches and setup in
    // their own lazy sheet, all on existing steps, taking the total to 1,460 from 1,419, one under the old bound;
    // the panel restates Explain's measures rather than sharing a sheet.
    // 1470 -> 1490 on 14 Oct 2026 for saying it like a designer (phase 10):
    // the readings card above the Chat's composer and the vocabulary panel,
    // twenty lengths in the proposal marks' lazy sheet, all on existing
    // steps, taking the total to 1,480 from 1,460.
    // 1490 -> 1720 on 15 Oct 2026 when focus.css landed for FocusHeader,
    // NodeFocusChat, and the Image/DesignSystem/Screen focus studios, all
    // on existing steps (measured at 1,690).
    // 1720 -> 1800 on 22 Nov 2026 when Open Stitch Phase 1A/2B added lazy
    // shell sheets (TopNav, HomeInbox, PromptPill, AgentDock, SettingsShell,
    // HouseMeta), all on existing steps (measured at 1,766).
    // 1800 -> 1840 on 3 Dec 2026 for Open Stitch 2 Dec Home filtering,
    // collapsible space sections, 3/10 Inbox cap, and gcert recovery popover
    // (measured at 1,818).
    expect(spacing.length).toBeGreaterThan(SPACING_STEPS * 4);
    expect(spacing.length).toBeLessThan(1840);
  });
});

/**
 * `--radius` is the only size token this file has, it is `8px`, and it is used
 * ten times against 106 literal radii in 14 distinct values.
 *
 * The listed rules below write `border-radius: 8px` — not a different rounding
 * decision, the token's own value spelled out. That is not a taste call: they
 * are eight places that will not follow if `--radius` ever moves. The fix is
 * `var(--radius)` and it is a no-op today.
 */
describe("corner radii", () => {
  /* 14 → 15 on 27 Sep 2026: the component sheets, read for the first time
     (BC-6/BC-4), brought an 18px (the phone and presentation sheets) no rule in
     styles.css uses. Their seven
     `border-radius: 8px` restatements became `var(--radius)` the same day. */
  const RADIUS_STEPS = 15;

  const RESTATES_THE_TOKEN = [
    ".share-link-row",
    ".terminal-command",
    /* `.theme-switch` was here until the canvas list's ordering joined it as
       the second segmented control: sharing the rule meant writing the radius
       once, and this test's own instruction — "use the token" — is what it
       was written as. */
    ".item-peek .item-thumb",
    ".beacon-row",
    ".onit",
    ".ds-component",
    ".ds-problems",
  ];

  /** Every rule whose body writes the token's own value as a literal. */
  function restatements(): string[] {
    const out: string[] = [];
    for (const rule of outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = (rule[1] ?? "").trim().replace(/\s+/g, " ");
      for (const declaration of (rule[2] ?? "").matchAll(RADIUS)) {
        if (/^\s*8px\s*$/.test(declaration[1] ?? "")) out.push(selector);
      }
    }
    return out;
  }

  it("declares --radius as the value these rules are restating", () => {
    // Without this the list below is eight strings about nothing: if --radius
    // were re-valued to 10px, `8px` would stop being a restatement and start
    // being a real (if unexplained) decision.
    expect(css).toMatch(/--radius:\s*8px;/);
  });

  it("invents no new step", () => {
    expect(
      distinct(radii).length,
      `radius steps: ${distinct(radii).join(", ")}. Reuse one, or reach for var(--radius).`,
    ).toBe(RADIUS_STEPS);
  });

  it("adds no new rule that spells out --radius instead of using it", () => {
    const added = restatements().filter((one) => !RESTATES_THE_TOKEN.includes(one));
    expect(
      added,
      "these write `border-radius: 8px`, which IS var(--radius) — use the token",
    ).toEqual([]);
  });

  it("keeps the known list honest: every entry still restates it", () => {
    const found = restatements();
    const stale = RESTATES_THE_TOKEN.filter((one) => !found.includes(one));
    expect(stale, "these were fixed or renamed — delete them from the list").toEqual([]);
  });
});

/**
 * 16 distinct font-sizes as of 29 Aug — one fewer than the 17 counted on 24
 * Aug. The canvases page's 24px `h1` went when its header became the same
 * floating cluster the canvas wears, where the name is 15px like every other
 * title in the app; nothing else used 24.
 *
 * Five sit on a half pixel: 9.5, 10.5, 11.5, 12.5,
 * 13.5, together 70 of the 170 declarations. `slop.ts` calls "more than six
 * distinct sizes on one page" the tell; this is a whole app rather than one
 * page, so the count alone proves less — but a half-pixel size lands between
 * device pixels at 1x, and five of them is a scale being nudged rather than
 * chosen.
 */
describe("type sizes", () => {
  /**
   * 16 → 20 on 24 Sep 2026, and none of the four is a pixel size: they are a
   * text node's heading ladder — h1 1.5em, h2 1.25em, h3 1.125em, h4–h6 1em —
   * relative to a node whose own size runs 16 to 128. A fixed px there was the
   * bug (a `#` at 18px under a 128px paragraph, lessons.md #96), so the steps
   * have to be ratios; `textheading.test.ts` holds them to core's estimate.
   */
  /* 20 → 23 on 27 Sep 2026 when the component sheets were read too
     (BC-6/BC-4): 23px, 24px and 26px were already there, in the design
     comparison and the phone face, where no count looked. */
  /* 23 → 25 on 19 Oct 2026: the arrival screen's title is a poster size,
     `clamp(32px, 4.8vw, 68px)`, and the eyebrow and sentence under it share
     one step measured from it, `max(12px, 0.16em)` — Dion asked for the name
     very large and the rest sized from it, which no fixed px can say. */
  const TYPE_STEPS = 25;
  const HALF_PIXEL = [9.5, 10.5, 11.5, 12.5, 13.5];

  it("invents no new size", () => {
    expect(
      [...new Set(sizes)].length,
      `font-sizes: ${[...new Set(sizes)].sort().join(", ")}. Reuse one.`,
    ).toBe(TYPE_STEPS);
  });

  it("adds no sixth half-pixel size", () => {
    const halves = distinct(
      sizes.flatMap((v) => [...v.matchAll(/(\d*\.?\d+)px/g)].map((m) => parseFloat(m[1]!))),
    ).filter((v) => !Number.isInteger(v));
    expect(halves, "a half-pixel size does not land on a device pixel at 1x").toEqual(HALF_PIXEL);
  });
});

/**
 * The front page's own scale.
 *
 * Counted apart from the app for the reason argued at `partition`: it is a
 * marketing column read at arm's length, not a panel read at working distance,
 * and holding it to the app's steps would be this file imposing a taste it
 * explicitly disclaims. What it is held to is the same weak, useful claim —
 * do not invent a 18th step by eyeball — measured on 2026-08-24 against the
 * page as redesigned that afternoon.
 *
 * These numbers are expected to move while the page is being designed. Moving
 * them in a diff, with a reason, is the whole point; discovering afterwards
 * that a page grew four type sizes nobody chose is what this prevents.
 */
describe("the front door's scale", () => {
  it("is actually being measured — the parser has to find it", () => {
    // Same reason as every other counter here: a parser that stopped matching
    // reports zero and passes (lessons.md #8, #14).
    expect(FRONT_CSS.length, "no front-door rules found — renamed?").toBeGreaterThan(500);
    expect(distinct(frontSpacing).length).toBeGreaterThan(5);
    // Both pages, not just the first one: the partition matches two prefixes
    // now, and a regex that quietly stopped matching one of them would leave
    // this whole block measuring the other and passing (phase 13.7).
    expect(FRONT_CSS, "the front page fell out of this measurement").toContain(".front-steps");
    expect(FRONT_CSS, "the terms page fell out of this measurement").toContain(".terms-section");
  });

  it("invents no new spacing step", () => {
    // 18, not the 17 first recorded here: that number was taken with a parser
    // that could not see inside `@media`, so the page's own responsive rule
    // (`.front-row`, at max-width 720) was being counted against the app. The
    // count did not change — the attribution did.
    expect(
      distinct(frontSpacing).length,
      `front-page spacing: ${distinct(frontSpacing).join(", ")}. Reuse one, or add a token.`,
    ).toBe(18);
  });

  it("keeps to one corner radius that is not the token", () => {
    // 12 — a card corner larger than `--radius`, which the page uses for the
    // wide panels the app has no equivalent of.
    expect(
      distinct(frontRadii),
      `front-page radii: ${distinct(frontRadii).join(", ")}`,
    ).toEqual([12]);
  });

  it("invents no new type size", () => {
    const distinctSizes = [...new Set(frontSizes)];
    expect(
      distinctSizes.length,
      `front-page type: ${distinctSizes.sort().join(", ")}. Reuse one.`,
    ).toBe(9);
  });

  it("uses fluid type only for display lines, and only two of them", () => {
    // `clamp()` is right for a headline that has to hold from a phone to a
    // desktop and wrong for body copy, where it makes a size nobody can name.
    //
    // Three declarations since phase 13.7 and still TWO VALUES: the terms page's
    // title is the front page's section clamp, reused. Both halves are asserted,
    // because the count alone would have let a third display size in as long as
    // somebody deleted one elsewhere, and the distinct set alone would have let
    // a clamp onto every paragraph on the page.
    const fluid = frontSizes.filter((one) => one.startsWith("clamp("));
    expect(fluid.length, `fluid sizes: ${fluid.join(" | ")}`).toBe(3);
    expect(new Set(fluid).size, `fluid values: ${[...new Set(fluid)].join(" | ")}`).toBe(2);
  });
});
