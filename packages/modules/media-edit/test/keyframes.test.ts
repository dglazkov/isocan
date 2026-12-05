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
import { MAX_KEYFRAME_JPEG_BYTES } from "../src/core.ts";
import { extractVideoKeyframeGrid } from "../src/server.ts";

describe("extractVideoKeyframeGrid (OS1 ADR 0335)", () => {
  it("returns bounded JPEG grid bytes on success", async () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    let seenArgs: readonly string[] = [];
    const res = await extractVideoKeyframeGrid(new Uint8Array([1, 2, 3, 4]), {
      frameCount: 6,
      runFfmpeg: async (args) => {
        seenArgs = args;
        return fakeJpeg;
      },
    });
    expect(res).toEqual({
      ok: true,
      jpeg: fakeJpeg,
      mimeType: "image/jpeg",
      frameCount: 6,
      byteLength: 4,
    });
    expect(seenArgs.join(" ")).toContain("tile=3x2");
  });

  it("returns typed not_available instead of throwing when ffmpeg is missing", async () => {
    const res = await extractVideoKeyframeGrid(new Uint8Array([1, 2, 3]), {
      runFfmpeg: async () => {
        const err = new Error("spawn ffmpeg ENOENT") as Error & { code?: string };
        err.code = "ENOENT";
        throw err;
      },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("not_available");
  });

  it("returns typed too_large when grid exceeds byte cap", async () => {
    const res = await extractVideoKeyframeGrid(new Uint8Array([1, 2, 3]), {
      maxBytes: 2048,
      runFfmpeg: async () => new Uint8Array(MAX_KEYFRAME_JPEG_BYTES + 1),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("too_large");
  });

  it("returns typed timeout when extraction exceeds cap", async () => {
    const res = await extractVideoKeyframeGrid(new Uint8Array([1, 2, 3]), {
      timeoutMs: 50,
      runFfmpeg: () => new Promise(() => {}),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("timeout");
  });
});
