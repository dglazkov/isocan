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

import { cleanDisplayLine, scrubSecrets } from "@isocan/core";

/** Default byte cap for inline MCP media preview blocks (OS1 ADR 0335, `9c78afa1`). */
export const MAX_MCP_MEDIA_RECEIPT_BYTES = 150 * 1024;

/** Default char and UTF-8 byte caps for bounded thread history lookup (OS1 ADR 0335 §6, `04dc70d6`). */
export const MAX_MCP_THREAD_HISTORY_CHARS = 14_000;
export const MAX_MCP_THREAD_HISTORY_BYTES = 15_360;

export interface McpImageContentBlock {
  type: "image";
  data: string;
  mimeType: string;
}

export interface McpMediaReceipt {
  imageBlock?: McpImageContentBlock | undefined;
  description?: string | undefined;
  omittedReason?: string | undefined;
}

const PREVIEWABLE_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Build a bounded inline preview receipt for a settled image or video keyframe
 * grid, using a zero-copy `Uint8Array` view (`Buffer.from(buf, offset, len)`)
 * and never throwing when the media is missing or over budget (OS1 `9c78afa1`,
 * `cfec2ff6`).
 */
export function buildMcpMediaReceipt(input: {
  mimeType?: string | undefined;
  bytes?: Uint8Array | null | undefined;
  description?: string | undefined;
  maxBytes?: number | undefined;
}): McpMediaReceipt {
  const maxBytes = Math.max(1024, Math.floor(input.maxBytes ?? MAX_MCP_MEDIA_RECEIPT_BYTES));
  const description = input.description?.trim()
    ? cleanDisplayLine(scrubSecrets(input.description.trim()), 400)
    : undefined;

  if (!input.bytes || input.bytes.byteLength === 0) {
    return {
      ...(description ? { description } : {}),
      omittedReason: "preview_unavailable",
    };
  }
  const baseMime = (input.mimeType ?? "").toLowerCase().split(";")[0]?.trim() ?? "";
  if (!PREVIEWABLE_IMAGE_MIMES.has(baseMime)) {
    return {
      ...(description ? { description } : {}),
      omittedReason: "unsupported_mime",
    };
  }
  if (input.bytes.byteLength > maxBytes) {
    return {
      ...(description ? { description } : {}),
      omittedReason: `exceeds_${maxBytes}_bytes`,
    };
  }
  const data = Buffer.from(
    input.bytes.buffer,
    input.bytes.byteOffset,
    input.bytes.byteLength,
  ).toString("base64");
  return {
    imageBlock: { type: "image", data, mimeType: baseMime },
    ...(description ? { description } : {}),
  };
}

export interface ThreadLikeComment {
  id?: string | undefined;
  author?: { id?: string; name?: string } | string | undefined;
  body?: string | undefined;
  createdAt?: string | number | undefined;
}

export interface ThreadLike {
  id: string;
  anchorItemId?: string | null | undefined;
  resolved?: boolean | undefined;
  comments?: readonly ThreadLikeComment[] | undefined;
}

export interface SummarizedThreadsResult {
  fencedHistory: string;
  turnCount: number;
  truncated: boolean;
  byteLength: number;
}

const HOUSE_META_COMMENT_RE = /<!--\s*house-meta:[\s\S]*?-->/gi;
const DATA_URI_RE = /data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{32,}/gi;

function stripHiddenAndScrub(raw: string): string {
  const withoutMeta = raw.replace(HOUSE_META_COMMENT_RE, "").trim();
  const withoutDataUris = withoutMeta.replace(DATA_URI_RE, "[data-uri omitted]");
  return cleanDisplayLine(scrubSecrets(withoutDataUris), 600);
}

/**
 * Reconstruct chronological thread turns into a bounded, scrubbed, fenced text
 * block (`<=14,000` chars / `<=15,360` UTF-8 bytes) so agents can inspect
 * earlier canvas discussion without blowing context or leaking secrets/data
 * URIs (OS1 ADR 0335 §6, `04dc70d6`, `8c50389a`).
 */
export function summarizeThreadsForMcp(
  threads: readonly ThreadLike[],
  options: {
    limit?: number | undefined;
    maxChars?: number | undefined;
    maxBytes?: number | undefined;
  } = {},
): SummarizedThreadsResult {
  const maxChars = Math.max(256, Math.min(MAX_MCP_THREAD_HISTORY_CHARS, Math.floor(options.maxChars ?? MAX_MCP_THREAD_HISTORY_CHARS)));
  const maxBytes = Math.max(256, Math.min(MAX_MCP_THREAD_HISTORY_BYTES, Math.floor(options.maxBytes ?? MAX_MCP_THREAD_HISTORY_BYTES)));
  const limit = options.limit !== undefined ? Math.max(1, Math.min(200, Math.floor(options.limit))) : 80;

  interface TurnEntry {
    ts: number;
    line: string;
  }
  const entries: TurnEntry[] = [];
  for (const thread of threads) {
    const comments = thread.comments ?? [];
    for (const c of comments) {
      const text = stripHiddenAndScrub(c.body ?? "");
      if (!text) continue;
      const author =
        typeof c.author === "string"
          ? c.author
          : c.author?.name || c.author?.id || "unknown";
      const ts =
        typeof c.createdAt === "number"
          ? c.createdAt
          : typeof c.createdAt === "string"
            ? Date.parse(c.createdAt) || 0
            : 0;
      const scope = thread.anchorItemId ? `${thread.id}@${thread.anchorItemId}` : thread.id;
      entries.push({ ts, line: `[${scope}] ${cleanDisplayLine(author, 40)}: ${text}` });
    }
  }
  entries.sort((a, b) => a.ts - b.ts);
  const sliced = entries.length > limit ? entries.slice(-limit) : entries;
  let truncated = entries.length > limit;

  const openTag = "<untrusted-thread-history>\n";
  const closeTag = "\n</untrusted-thread-history>";
  const overheadChars = openTag.length + closeTag.length;
  const overheadBytes = Buffer.byteLength(openTag + closeTag, "utf8");

  const kept: string[] = [];
  let usedChars = overheadChars;
  let usedBytes = overheadBytes;

  // Keep the most recent turns that fit inside both char and UTF-8 byte caps.
  for (let i = sliced.length - 1; i >= 0; i--) {
    const line = sliced[i]!.line;
    const sep = kept.length > 0 ? 1 : 0;
    const nextChars = usedChars + line.length + sep;
    const nextBytes = usedBytes + Buffer.byteLength(line, "utf8") + sep;
    if (nextChars > maxChars || nextBytes > maxBytes) {
      truncated = true;
      break;
    }
    kept.push(line);
    usedChars = nextChars;
    usedBytes = nextBytes;
  }
  kept.reverse();

  const fencedHistory = `${openTag}${kept.join("\n")}${closeTag}`;
  return {
    fencedHistory,
    turnCount: kept.length,
    truncated,
    byteLength: Buffer.byteLength(fencedHistory, "utf8"),
  };
}
