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

import {
  USER_MODEL_SETTINGS_ROUTE,
  validateUserModelSettings,
  type UserModelSettings,
  type UserModelSettingsResponse,
} from "@isocan/core/models";

/**
 * **Per-account model settings mirror sync** (OS1 ADR 0329, `3dc9a060`,
 * `602a4ee3`, `55ddffaa`, `d95fcc81`).
 *
 * Rules:
 * - **Pull before pushing**: bootstrap calls strict `GET /api/me/model-settings`;
 *   only `"absent"` seeds with `{ createOnly: true }`, so an outage (`503`) or a
 *   fresh browser with default local state never clobbers account choices.
 * - **Advance `lastPushedJson` only on `res.ok`**: retry once on 5xx / network
 *   errors, never retry 4xx (including `409` on `createOnly` races).
 * - **Race-safe in-flight edits**: monotonic `pushGeneration` guards bootstrap
 *   seeds and schedules a follow-up debounced push if local edits landed while
 *   a `PUT` was in flight.
 */

type PullModelSettingsResult =
  | { status: "present"; modelSettings: UserModelSettings }
  | { status: "absent" }
  | { status: "unavailable" };

interface PushModelSettingsResult {
  ok: boolean;
  status: number;
  modelSettings?: UserModelSettings | null;
}

const DEFAULT_DEBOUNCE_MS = 1_500;
const RETRY_DELAY_MS = 400;

async function pullModelSettingsState(
  fetchImpl: typeof fetch = fetch,
): Promise<PullModelSettingsResult> {
  try {
    const res = await fetchImpl(USER_MODEL_SETTINGS_ROUTE, { method: "GET" });
    if (!res.ok) return { status: "unavailable" };
    const body = (await res.json()) as Partial<UserModelSettingsResponse> | null;
    if (!body || typeof body !== "object") return { status: "unavailable" };
    if (body.modelSettings === null) return { status: "absent" };
    const parsed = validateUserModelSettings(body.modelSettings);
    if (!parsed.ok) return { status: "unavailable" };
    return { status: "present", modelSettings: parsed.value };
  } catch {
    return { status: "unavailable" };
  }
}

/**
 * One `PUT` of the account mirror, retried once on a 5xx or network failure
 * and never on a 4xx, so a lost `createOnly` race (409) stays lost.
 */
export async function pushModelSettings(
  modelSettings: UserModelSettings,
  opts: {
    createOnly?: boolean;
    fetchImpl?: typeof fetch;
    retryDelayMs?: number;
  } = {},
): Promise<PushModelSettingsResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const retryDelayMs = opts.retryDelayMs ?? RETRY_DELAY_MS;
  const body = JSON.stringify({
    modelSettings,
    ...(opts.createOnly ? { createOnly: true } : {}),
  });

  const attempt = async (): Promise<{ res?: Response; networkError?: boolean }> => {
    try {
      const res = await fetchImpl(USER_MODEL_SETTINGS_ROUTE, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body,
      });
      return { res };
    } catch {
      return { networkError: true };
    }
  };

  let first = await attempt();
  const shouldRetry =
    first.networkError === true || (first.res !== undefined && first.res.status >= 500);
  if (shouldRetry) {
    if (retryDelayMs > 0) {
      await new Promise((r) => setTimeout(r, retryDelayMs));
    }
    first = await attempt();
  }
  if (!first.res) return { ok: false, status: 0 };
  if (!first.res.ok) return { ok: false, status: first.res.status };
  try {
    const json = (await first.res.json()) as Partial<UserModelSettingsResponse> | null;
    return { ok: true, status: first.res.status, modelSettings: json?.modelSettings ?? modelSettings };
  } catch {
    return { ok: true, status: first.res.status, modelSettings };
  }
}

interface ModelSettingsSyncController {
  bootstrap(): Promise<PullModelSettingsResult>;
  notifyLocalChange(next: UserModelSettings): void;
  dispose(): void;
}

/**
 * The browser side of the mirror: `bootstrap` pulls before it seeds
 * anything, then `notifyLocalChange` debounces edits into pushes under the
 * rules in the header above.
 */
export function createModelSettingsSyncController(opts: {
  getLocal: () => UserModelSettings;
  onRemotePresent?: (remote: UserModelSettings) => void;
  fetchImpl?: typeof fetch;
  debounceMs?: number;
  retryDelayMs?: number;
}): ModelSettingsSyncController {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const debounceMs = opts.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const retryDelayMs = opts.retryDelayMs ?? RETRY_DELAY_MS;

  let disposed = false;
  let pushGeneration = 0;
  let lastPushedJson: string | null = null;
  let inFlightJson: string | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const clearDebounce = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  };

  const runPush = async (settings: UserModelSettings, createOnly = false): Promise<void> => {
    if (disposed) return;
    const sentJson = JSON.stringify(settings);
    if (!createOnly && sentJson === lastPushedJson) return;
    inFlightJson = sentJson;
    const result = await pushModelSettings(settings, { createOnly, fetchImpl, retryDelayMs });
    if (inFlightJson === sentJson) inFlightJson = null;
    if (disposed) return;
    if (result.ok) {
      lastPushedJson = sentJson;
      const latestJson = JSON.stringify(opts.getLocal());
      if (latestJson !== sentJson && debounceTimer === null && inFlightJson !== latestJson) {
        schedulePush(opts.getLocal());
      }
    }
  };

  const schedulePush = (next: UserModelSettings) => {
    if (disposed) return;
    clearDebounce();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void runPush(next, false);
    }, debounceMs);
  };

  return {
    async bootstrap(): Promise<PullModelSettingsResult> {
      const startGen = pushGeneration;
      const baseline = opts.getLocal();
      const baselineJson = JSON.stringify(baseline);
      const pulled = await pullModelSettingsState(fetchImpl);
      if (disposed) return pulled;
      if (pulled.status === "present") {
        lastPushedJson = JSON.stringify(pulled.modelSettings);
        opts.onRemotePresent?.(pulled.modelSettings);
        return pulled;
      }
      if (pulled.status === "absent") {
        // Guard against edits that occurred during the bootstrap pull.
        if (startGen === pushGeneration) {
          const hasOverrides =
            Boolean(baseline.models && Object.keys(baseline.models).length > 0) ||
            Boolean(baseline.thinking && Object.keys(baseline.thinking).length > 0);
          if (hasOverrides) {
            await runPush(baseline, true);
          } else {
            lastPushedJson = baselineJson;
          }
        }
        return pulled;
      }
      // Outage (`unavailable`): never overwrite; establish local baseline only.
      lastPushedJson = baselineJson;
      return pulled;
    },

    notifyLocalChange(next: UserModelSettings): void {
      pushGeneration += 1;
      const nextJson = JSON.stringify(next);
      if (nextJson === lastPushedJson && inFlightJson === null) {
        clearDebounce();
        return;
      }
      schedulePush(next);
    },

    dispose(): void {
      disposed = true;
      clearDebounce();
    },
  };
}
