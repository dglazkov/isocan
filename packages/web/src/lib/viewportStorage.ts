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

/**
 * **Client-local per-account viewport persistence** (OS1 ADR 0321).
 *
 * Keeps `{ tx, ty, scale, updatedAt }` per canvas in `localStorage` under a
 * per-account key, LRU-capped at `MAX_SAVED_VIEWPORTS` (100), with a 250 ms
 * debounced writer and an explicit `flush()` for unmount / `pagehide`.
 * Strictly client-local: never mutates shared canvas documents or collaborator cameras.
 */

import {
  MAX_SAVED_VIEWPORTS,
  clampSavedViewport,
  updateViewportHistory,
  type SavedViewport,
  type ViewportHistoryMap,
} from "@isocan/core/safe-viewport";
import type { Viewport } from "./viewport.ts";

const STORAGE_PREFIX = "isocan-canvas-viewports-v1:";
const DEBOUNCE_MS = 250;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function keyFor(accountId: string): string {
  return `${STORAGE_PREFIX}${accountId || "local"}`;
}

export function readViewportHistory(accountId: string, storage?: StorageLike | null): ViewportHistoryMap {
  const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
  if (!store) return {};
  try {
    const raw = store.getItem(keyFor(accountId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, SavedViewport> = {};
    for (const [id, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue;
      const clamped = clampSavedViewport(val as SavedViewport);
      if (clamped) out[id] = clamped;
    }
    return out;
  } catch {
    return {};
  }
}

export function createViewportPersistence(opts: {
  accountId: string;
  storage?: StorageLike | null;
  debounceMs?: number;
  now?: () => number;
}) {
  const store = opts.storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
  const debounceMs = opts.debounceMs ?? DEBOUNCE_MS;
  const now = opts.now ?? (() => Date.now());
  let pending: { canvasId: string; viewport: Viewport } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function flush(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pending || !store) return;
    const { canvasId, viewport } = pending;
    pending = null;
    const entry: SavedViewport = {
      tx: viewport.tx,
      ty: viewport.ty,
      scale: viewport.scale,
      updatedAt: now(),
    };
    const next = updateViewportHistory(readViewportHistory(opts.accountId, store), canvasId, entry, MAX_SAVED_VIEWPORTS);
    try {
      store.setItem(keyFor(opts.accountId), JSON.stringify(next));
    } catch {
      // Ignore quota / private-browsing storage errors.
    }
  }

  function schedule(canvasId: string, viewport: Viewport): void {
    pending = { canvasId, viewport };
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(flush, debounceMs);
  }

  function load(canvasId: string): SavedViewport | null {
    return readViewportHistory(opts.accountId, store)[canvasId] ?? null;
  }

  return { load, schedule, flush };
}
