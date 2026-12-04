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
import type { Command } from "commander";
import type { CanvasContents, Item } from "@isocan/core";
import type { CliHost, CliModule } from "@isocan/cli/modulehost";
import guideText from "../agent-guide.md";
import {
  validateVideoDuration,
  validateVideoPrompt,
  VIDEO_DURATIONS,
  VIDEO_GENERATE_ROUTE,
  videoModule,
  type VideoGenerateResponse,
} from "./core.ts";

function resolveItemRef(canvas: CanvasContents, rawRef: string): Item {
  const ref = rawRef.trim().replace(/^#/, "");
  if (canvas.items[ref]) return canvas.items[ref]!;
  const items = Object.values(canvas.items);
  const byTitle = items.filter((i) => i.title.toLowerCase() === ref.toLowerCase());
  if (byTitle.length === 1) return byTitle[0]!;
  const byPrefix = items.filter((i) => i.id.startsWith(ref));
  if (byPrefix.length === 1) return byPrefix[0]!;
  if (byTitle.length > 1 || byPrefix.length > 1) {
    throw new Error(`ambiguous item reference "${rawRef}" — pass the full item id`);
  }
  throw new Error(`no item "${rawRef}" on this canvas`);
}

interface VideoGenerateOpts {
  from?: string;
  input?: string[];
  model?: string;
  duration?: string;
  wait?: string;
  canvas?: string;
}

function collectInput(value: string, prev: string[] = []): string[] {
  return [...prev, value];
}

function resolveMaybeVersionedRef(canvas: CanvasContents, rawRef: string): string {
  const match = /^(.+?)(@v[1-9]\d*)$/i.exec(rawRef.trim());
  if (match) {
    const base = resolveItemRef(canvas, match[1]!);
    return `${base.id}${match[2]!.toLowerCase()}`;
  }
  return resolveItemRef(canvas, rawRef).id;
}

function register(host: CliHost): void {
  const video = host.program
    .command("video")
    .description("Start home-polled async video generation jobs on this canvas");

  video
    .command("generate <prompt>", { isDefault: true })
    .description("Generate a video clip as a home-polled async job (or wait briefly for fast renders)")
    .option("--from <item>", "source image or item to animate or derive from (supports item@vN)")
    .option("--input <item>", "reference item on this canvas (repeatable; supports item@vN)", collectInput, [])
    .option("--model <id>", "override the default video model")
    .option("--duration <seconds>", `clip length in seconds (${VIDEO_DURATIONS.join("|")})`)
    .option("--wait <ms>", "wait up to N ms (max 15000) for fast renders to settle before returning")
    .option("--canvas <canvas>")
    .action(
      host.run(async (rawPrompt: string, opts: VideoGenerateOpts, cmd: Command) => {
        const promptCheck = validateVideoPrompt(rawPrompt);
        if (!promptCheck.ok) throw new Error(promptCheck.error);
        const durationCheck = validateVideoDuration(opts.duration);
        if (!durationCheck.ok) throw new Error(durationCheck.error);

        const ctx = await host.ctxOf(cmd);
        const canvas = await host.resolveCanvas(ctx);
        let fromItem: string | undefined;
        let inputs: string[] | undefined;
        if (opts.from || (opts.input && opts.input.length > 0)) {
          const snapshot = await ctx.client.snapshot(canvas.id);
          if (opts.from) {
            fromItem = resolveMaybeVersionedRef(snapshot.canvas, opts.from);
          }
          if (opts.input && opts.input.length > 0) {
            inputs = opts.input.map((ref) => resolveMaybeVersionedRef(snapshot.canvas, ref));
          }
        }
        const syncWaitMs = opts.wait !== undefined ? Number(opts.wait) : undefined;

        const answer = await ctx.client.moduleRequest<VideoGenerateResponse>("POST", VIDEO_GENERATE_ROUTE, {
          canvasId: canvas.id,
          prompt: promptCheck.prompt,
          ...(fromItem ? { fromItem } : {}),
          ...(inputs ? { inputs } : {}),
          ...(opts.model?.trim() ? { model: opts.model.trim() } : {}),
          ...(durationCheck.durationSeconds !== undefined ? { durationSeconds: durationCheck.durationSeconds } : {}),
          ...(syncWaitMs !== undefined && Number.isFinite(syncWaitMs) && syncWaitMs > 0 ? { syncWaitMs } : {}),
          actor: ctx.actor,
        });

        if (ctx.json) return host.printJson(answer);
        if (answer.pending === false) {
          console.log(`video ready: ${answer.itemId} (${answer.status}, model ${answer.job.model})`);
          return;
        }
        console.log(`video job started: ${answer.job.id} (${answer.job.state}, model ${answer.job.model})`);
        console.log(`  item:   ${answer.itemId}`);
        console.log(`  check:  isocan job status ${answer.job.id}`);
      }),
    );
}

export const videoCli: CliModule = {
  core: videoModule,
  register,
  guide: guideText,
  tools: [
    {
      name: "generate",
      title: "Generate a video clip",
      description:
        "Start a home-polled video generation job on this canvas. Pass `inputs` (supports `item@vN`) for reference frames and optional `syncWaitMs` (up to 15000 ms) to return settled fast renders directly. The same act as `isocan video`.",
      inputSchema: {
        prompt: z.string().trim().min(1).describe("Prompt describing the video clip to generate."),
        fromItem: z.string().trim().min(1).optional().describe("Optional item id or title to animate or derive from (supports item@vN)."),
        inputs: z.array(z.string().trim().min(1)).max(4).optional().describe("Optional reference items on this canvas (supports item@vN)."),
        model: z.string().trim().min(1).optional().describe("Optional video model id override."),
        syncWaitMs: z.number().int().min(0).max(15000).optional().describe("Optional sync wait budget in ms (max 15000) before returning pending."),
      },
      run: async (
        {
          prompt,
          fromItem,
          inputs,
          model,
          syncWaitMs,
        }: { prompt: string; fromItem?: string; inputs?: string[]; model?: string; syncWaitMs?: number },
        host,
      ) => {
        const promptCheck = validateVideoPrompt(prompt);
        if (!promptCheck.ok) throw new Error(promptCheck.error);
        const canvas = await host.canvas();
        let resolvedFrom: string | undefined;
        let resolvedInputs: string[] | undefined;
        if (fromItem || (inputs && inputs.length > 0)) {
          const snapshot = await canvas.ctx.client.snapshot(canvas.id);
          if (fromItem) {
            resolvedFrom = resolveMaybeVersionedRef(snapshot.canvas, fromItem);
          }
          if (inputs && inputs.length > 0) {
            resolvedInputs = inputs.map((ref) => resolveMaybeVersionedRef(snapshot.canvas, ref));
          }
        }
        return canvas.ctx.client.moduleRequest<VideoGenerateResponse>(
          "POST",
          VIDEO_GENERATE_ROUTE,
          {
            canvasId: canvas.id,
            prompt: promptCheck.prompt,
            ...(resolvedFrom ? { fromItem: resolvedFrom } : {}),
            ...(resolvedInputs ? { inputs: resolvedInputs } : {}),
            ...(model ? { model } : {}),
            ...(syncWaitMs !== undefined ? { syncWaitMs } : {}),
            actor: canvas.ctx.actor,
          },
          host.signal,
        );
      },
    },
  ],
};

export default videoCli;
