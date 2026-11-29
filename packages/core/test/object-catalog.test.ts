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
  ADD_OBJECT_ITEMS,
  EMPTY_FRAME_PROP,
  MORE_ITEMS,
  emptyFrameSpec,
  isEmptyFrame,
  isEmptyFrameKind,
  moreItemsFor,
} from "../src/object-catalog.ts";
import {
  activeWorkingProfileEntries,
  clearWorkingProfile,
  eraseCanvasFromWorkingProfile,
  expireWorkingProfileEntry,
  type WorkingProfile,
} from "../src/context-budget.ts";
import { describeFailure } from "../src/failures.ts";

describe("object-catalog and empty frames (OS1 ADR 0317)", () => {
  it("keeps rail vs menu labels distinct and excludes tool items from shared More except Plan & Presentation", () => {
    const md = ADD_OBJECT_ITEMS.find((i) => i.id === "document");
    expect(md?.railLabel).toBe(".MD");
    expect(md?.menuLabel).toBe("Markdown");

    const shared = moreItemsFor({ shared: true }).map((i) => i.id);
    expect(shared).toEqual(["slides", "plan"]);
    expect(moreItemsFor({ shared: false })).toHaveLength(MORE_ITEMS.length);
  });

  it("creates aspect-locked empty media frames and detects them via frame.status", () => {
    expect(isEmptyFrameKind("image")).toBe(true);
    expect(isEmptyFrameKind("video")).toBe(true);
    expect(isEmptyFrameKind("glb")).toBe(true);
    expect(isEmptyFrameKind("document")).toBe(false);

    const spec = emptyFrameSpec("image", "16:9");
    expect(spec.width).toBe(640);
    expect(spec.height).toBe(360);
    expect(spec.properties[EMPTY_FRAME_PROP]).toBe("empty");
    expect(isEmptyFrame({ properties: spec.properties })).toBe(true);
    expect(isEmptyFrame({ properties: {} })).toBe(false);
  });
});

describe("working profile and cascading Forget erasure (OS1 Chief-of-Staff Stage 1)", () => {
  it("expires entries even with a future validUntil and erases canvas-linked entries on delete/Forget", () => {
    const profile: WorkingProfile = {
      entries: [
        { id: "wp_1", kind: "objective", text: "Ship Acme v2", canvasId: "prj_1", createdAt: "2026-11-20T00:00:00Z", validUntil: "2027-01-01T00:00:00Z" },
        { id: "wp_2", kind: "constraint", text: "Keep bundle under ceiling", canvasId: "prj_2", createdAt: "2026-11-20T00:00:00Z" },
        { id: "wp_3", kind: "decision", text: "Use Stitch surfaces", canvasId: "prj_1", createdAt: "2026-11-20T00:00:00Z" },
      ],
    };

    const expired = expireWorkingProfileEntry(profile, "wp_1", "2026-11-28T00:00:00Z");
    expect(expired.changed).toBe(true);
    expect(activeWorkingProfileEntries(expired.profile, "2026-11-28T00:00:00Z").map((e) => e.id)).toEqual(["wp_2", "wp_3"]);

    const erased = eraseCanvasFromWorkingProfile(expired.profile, "prj_1");
    expect(erased.removedCount).toBe(2);
    expect(erased.profile.entries.map((e) => e.id)).toEqual(["wp_2"]);

    expect(clearWorkingProfile().entries).toEqual([]);
  });
});

describe("paused_auth / gcert failure classification (OS1 ADR 0323 D6)", () => {
  it("classifies gcert and paused_auth into a resumable corp-auth failure", () => {
    const failure = describeFailure({ code: "paused_auth", message: "CorpSSO login required; run gcert" });
    expect(failure.headline).toContain("paused");
    expect(failure.retryable).toBe(true);
    expect(failure.actions[0]?.command).toBe("gcert");
  });
});
