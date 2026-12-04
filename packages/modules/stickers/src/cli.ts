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

import { z } from "zod";
import guideText from "../agent-guide.md";
import type { CliModule, CliHost } from "@isocan/cli/modulehost";
import { STICKERS, STICKER_MIME, STICKER_SIZE, findSticker, stickerFile, stickersCore } from "./core.ts";

/**
 * **Anything a person can do, an agent can do** — the rule that decides this
 * file exists.
 *
 * The tray is a web gesture, and a gesture only one surface has is a feature
 * an agent cannot use. So the same act gets a verb: `isocan sticker drop
 * fire` puts one on the canvas, `isocan sticker ls` says which there are.
 *
 * The CLI half needs none of the module API this module was built to
 * exercise. `CliHost` has had `sendOp` and a blob path since modules landed,
 * which is exactly the asymmetry #156 found — the terminal could always write
 * from anywhere and the web could only write from a palette entry.
 */
export const stickersCli: CliModule = {
  core: stickersCore,
  register: (host: CliHost) => {
    const family = host.program.command("sticker").description("Emoji stickers on the canvas");

    family
      .command("ls")
      .alias("list")
      .description("The stickers this build can drop")
      .action(
        host.run(async () => {
          for (const s of STICKERS) console.log(`${s.emoji}  ${s.id.padEnd(10)} ${s.name}`);
        }),
      );

    family
      .command("drop <sticker>")
      .description("Put one on the canvas — by emoji, id or name")
      .option("--canvas <canvas>")
      .option("--at <x,y>", "where to put it")
      .option("--in <group>", "insert into a canvas group")
      .option("--cell <row,column>", "insert in a 1-based grid cell; requires --in")
      .action(
        host.run(async (which: string, opts: { at?: string; in?: string; cell?: string }, cmd) => {
          const sticker = findSticker(which);
          if (!sticker) {
            throw new Error(
              `no sticker "${which}" — try one of ${STICKERS.map((s) => s.id).join(", ")}, or the emoji itself`,
            );
          }
          const ctx = await host.ctxOf(cmd);
          const canvas = await host.resolveCanvas(ctx);
          const file = stickerFile(sticker);
          const snapshot = await ctx.client.snapshot(canvas.id);
          const placement = host.placementFor(snapshot, opts, { ...STICKER_SIZE });
          const upload = await ctx.client.uploadBlob(canvas.id, Buffer.from(file.body, "utf8"), STICKER_MIME, file.filename);
          const itemId = `itm_${Math.random().toString(36).slice(2, 12)}`;
          const result = await host.sendOp(ctx, canvas.id, {
            type: "item.add",
            itemId,
            version: {
              id: `ver_${Math.random().toString(36).slice(2, 12)}`,
              blobHash: upload.blobHash,
              mimeType: STICKER_MIME,
              filename: file.filename,
              size: upload.size,
            },
            width: STICKER_SIZE.width,
            height: STICKER_SIZE.height,
            placement,
            title: sticker.name,
          } as never);
          const placed = host.insertionReceiptPlacement(result.envelope.op, itemId);
          if (ctx.json) return host.printJson({ itemId, placement: placed, sticker: sticker.id });
          console.log(`${sticker.emoji} ${sticker.name} on ${canvas.title}`);
        }),
      );
  },
  guide: guideText,
  /**
   * **The same drop, for an agent that reached the canvas over `isocan mcp`**
   * (`docs/projects/modules/mcp.md`). One tool, because one verb acts; `ls`'s
   * answer is in the guide and in the refusal below. The body is the verb's
   * body through the API's `add` rather than the host's `sendOp` — the same
   * `item.add` with the same mime, size and title, so an item dropped from a
   * manager is indistinguishable from one dropped from a terminal.
   */
  tools: [
    {
      name: "drop",
      title: "Drop a sticker",
      eager: false,
      description:
        "Put an emoji sticker on the canvas as an item — by id, by name, or the emoji itself. Omit x and y to land beside the leftmost item; name a group with `in` to insert into it. The same act as `isocan sticker drop`.",
      inputSchema: {
        sticker: z.string().trim().min(1).describe(`Which: one of ${STICKERS.map((s) => s.id).join(", ")}, its name, or the emoji.`),
        x: z.number().optional().describe("World x of the sticker's top-left corner."),
        y: z.number().optional().describe("World y; give both x and y or neither."),
        in: z.string().optional().describe("A canvas group id or unique reference to insert into."),
      },
      run: async ({ sticker: which, x, y, in: group }: { sticker: string; x?: number; y?: number; in?: string }, host) => {
        const sticker = findSticker(which);
        if (!sticker) throw new Error(`no sticker "${which}" — try one of ${STICKERS.map((s) => s.id).join(", ")}, or the emoji itself`);
        if ((x === undefined) !== (y === undefined)) throw new Error("give both x and y, or neither");
        const canvas = await host.canvas();
        const file = stickerFile(sticker);
        const item = await canvas.add({
          content: file.body,
          mime: STICKER_MIME,
          filename: file.filename,
          title: sticker.name,
          size: { ...STICKER_SIZE },
          ...(x !== undefined && y !== undefined ? { at: { x, y } } : {}),
          ...(group === undefined ? {} : { in: group }),
        });
        return { itemId: item.id, sticker: sticker.id, title: item.title, x: item.x, y: item.y, containerId: item.containerId ?? null };
      },
    },
  ],
};

export default stickersCli;
