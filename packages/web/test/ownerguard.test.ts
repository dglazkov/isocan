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

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

/**
 * **The two halves of one rule, on the two sides that have to agree.**
 *
 * Every write to grants is an owner's (roles phase 2): inviting, revoking,
 * the link and its rung, and publication in the home's catalogue. The daemon
 * is what ENFORCES that — a client-side
 * check is a habit — but the app must not offer a control that is going to
 * refuse, and it must say whose canvas it is, or "why can I not press this"
 * has no answer on screen.
 */
describe("only an owner may change sharing or publication", () => {
  const dialog = read("../src/components/ShareDialog.tsx");
  const http = read("../../server/src/http.ts");
  const ownerCheck = /atLeast\(await heldRung\(desk, snapshot\.project, req\.badge!, actorId \?\? null, await engine\.actorJoins\(\)(?:, await engine\.actorKinds\(\))?\), "own"\)/g;

  it("is refused by the daemon, not merely hidden by the app", () => {
    // Both writes — the POST that invites or sets the link, and the DELETE
    // that revokes — ask the same question of the same function; and, since
    // roles phase 4, so does putting a canvas into a space (`own` on both).
    // Public adds the fourth: an explicit publication decision on a link.
    const asks = http.match(ownerCheck);
    expect(asks).toHaveLength(4);
    expect(http).toContain("code: NOT_OWNER");
  });

  it("checks ownership on the concrete publication PUT before changing its desk row", () => {
    const publication = http.match(/app\.put\("\/api\/projects\/:id\/grants\/:grantId\/listing",[\s\S]*?^  \}\);/m)?.[0];
    expect(publication, "the owner-only publication route must exist").toBeDefined();
    expect(publication!.match(ownerCheck)).toHaveLength(1);
    expect(publication).toContain('reply.status(403).send({ error: notOwnerMessage(await ownerName(snapshot.project)), code: NOT_OWNER })');
    expect(publication!.indexOf("code: NOT_OWNER")).toBeLessThan(publication!.indexOf("await desk.setPublicListing("));
  });

  it("names the owner in the refusal, resolved through the registry", () => {
    expect(http).toContain("notOwnerMessage(await ownerName(snapshot.project))");
  });

  it("asks core who the creator is, and the hello who else owns it", () => {
    // Both sides pass the join map, or a folded creator is an owner to one of
    // them and a stranger to the other — see `ownerjoin.test.ts`.
    expect(dialog).toContain("ownsCanvas(record, actor.id, joins)");
    expect(dialog).toContain('atLeast(capability, "own")');
  });

  it("disables every control for everybody else instead of hiding it", () => {
    // What the link currently allows and who was invited are worth knowing
    // whoever you are, and a setting that vanishes reads as a bug.
    expect(dialog).toContain("disabled={busy || !owned}");
    expect(dialog).toContain("disabled={busy || grants === null || !owned}");
    expect(dialog).toContain("ownerNote");
  });

  it("puts Owner in both pickers, from core's ladder, and gives the creator no control", () => {
    expect(dialog).toContain("const INVITE_RUNGS: readonly Capability[] = [...RUNGS].reverse();");
    expect(dialog).toContain("Owner, made this");
  });

  it("says who made the canvas", () => {
    expect(dialog).toContain("Made by");
  });
});

describe("a slide that cannot be photographed is not animated", () => {
  const flip = read("../src/lib/deckflip.ts");
  const full = read("../src/components/FullScreen.tsx");
  const viewer = read("../src/components/Viewer.tsx");

  it("never puts a frame in a view transition", () => {
    /**
     * A view transition animates a SNAPSHOT, and a sandboxed cross-origin
     * iframe captures as a blank rectangle — so the push was a white flash
     * across the screen on every flip. Caching never touched it: the frame
     * was loaded the whole time, it just cannot be photographed. So a flip
     * with a frame on ONE side cuts, and a flip with frames on BOTH sides is
     * handed to the frame pool (a live note) and returns before any view
     * transition starts.
     */
    expect(flip).toMatch(/framed: Framing = "none"/);
    expect(flip).toMatch(/if \(\s*framed === "one" \|\|/);
    const live = flip.indexOf('if (framed === "both")');
    expect(live).toBeGreaterThan(-1);
    expect(live).toBeLessThan(flip.indexOf("document.startViewTransition("));
  });

  it("is asked on both faces of the deck, which flip the same way", () => {
    for (const [name, src] of [["full screen", full], ["the viewer", viewer]] as const) {
      expect(src, `${name} does not pass framed`).toContain("isFramedItem(next)");
      expect(src, `${name} ignores the slide being left`).toContain("isFramedItem(here)");
      expect(src, `${name} ignores the canvas's transition`).toContain("deckTransitionOf(");
    }
  });
});
