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

import { promises as fs } from "node:fs";
import path from "node:path";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { ActorClaim } from "@isocan/core";
import { USER_KEYS_IDENTITY_REQUIRED } from "@isocan/core/keys";
import {
  USER_MODEL_SETTINGS_MAX_BYTES,
  USER_MODEL_SETTINGS_ROUTE,
  validateUserModelSettings,
  validateUserModelSettingsBody,
  type UserModelSettings,
  type UserModelSettingsResponse,
} from "@isocan/core/models";
import type { Engine } from "./engine.ts";
import { writeFileAtomic } from "./fsutil.ts";
import { resolveCallerId } from "./user-keys.ts";
import type { Workstation } from "./workstation.ts";

/**
 * **Per-account mirror of Settings model choices** (OS1 ADR 0329).
 *
 * Mirrors each signed-in user's normalized `UserModelSettings` at
 * `<dataDir>/user-model-settings.json` (mode `0600`, atomic rename) so
 * server-side module routes, MCP tools, and the house agent can honor user
 * model/thinking preferences without requiring an open browser tab or a
 * database migration.
 *
 * - **Strict `GET /api/me/model-settings`** (`readStrict`): uncached; answers
 *   `503` on storage error so a browser bootstrap never mistakes an outage for
 *   "absent" and overwrites saved choices.
 * - **Create-only seed (`PUT { modelSettings, createOnly: true }`)**: returns
 *   `409` if another browser already wrote a copy since the pull.
 * - **Fail-open server reader (`getFailOpen`)**: 30 s TTL cache for hits and
 *   `null` misses, 5 s TTL on errors, bounded 1,000-entry LRU map, never
 *   blocking tool execution.
 */

/**
 * One file under the home's data dir holds every account's mirror, keyed by
 * account id; exported so the tests can corrupt it on purpose.
 */
export const USER_MODEL_SETTINGS_FILE_NAME = "user-model-settings.json";

const CACHE_HIT_TTL_MS = 30_000;
const CACHE_ERROR_TTL_MS = 5_000;
const CACHE_MAX_ENTRIES = 1_000;
const WARN_THROTTLE_MS = 60_000;

interface StoredFile {
  version: 1;
  accounts: Record<string, UserModelSettings>;
}

interface CacheEntry {
  value: UserModelSettings | null;
  expiresAt: number;
}

export class UserModelSettingsConflictError extends Error {
  readonly code = "model-settings-exists";
  readonly status = 409;
  constructor() {
    super("model settings already exist for this account");
    this.name = "UserModelSettingsConflictError";
  }
}

interface UserModelSettingsStoreOptions {
  dataDir: string;
  now?: () => number;
  log?: (line: string) => void;
}

export class UserModelSettingsStore {
  private readonly filePath: string;
  private readonly now: () => number;
  private readonly log: (line: string) => void;
  private readonly cache = new Map<string, CacheEntry>();
  private writeQueue: Promise<void> = Promise.resolve();
  private lastWarnAt = -Infinity;

  constructor(options: UserModelSettingsStoreOptions) {
    this.filePath = path.join(options.dataDir, USER_MODEL_SETTINGS_FILE_NAME);
    this.now = options.now ?? Date.now;
    this.log = options.log ?? ((line) => console.warn(`[isocan] model-settings: ${line}`));
  }

  private cacheSet(userId: string, value: UserModelSettings | null, ttlMs: number): void {
    this.cache.delete(userId);
    if (this.cache.size >= CACHE_MAX_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(userId, { value, expiresAt: this.now() + ttlMs });
  }

  private warnThrottled(code: string): void {
    const t = this.now();
    if (t - this.lastWarnAt < WARN_THROTTLE_MS) return;
    this.lastWarnAt = t;
    this.log(`mirror read failed (${code}); falling back to defaults`);
  }

  private async readFileStrict(): Promise<StoredFile> {
    let raw: string;
    try {
      raw = await fs.readFile(this.filePath, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        return { version: 1, accounts: {} };
      }
      throw err;
    }
    const parsed = JSON.parse(raw) as Partial<StoredFile> | null;
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1 || !parsed.accounts || typeof parsed.accounts !== "object") {
      throw new Error("corrupt user-model-settings store");
    }
    return { version: 1, accounts: { ...parsed.accounts } };
  }

  /** Uncached strict read for `GET /api/me/model-settings`: throws on I/O or parse errors. */
  async readStrict(userId: string): Promise<UserModelSettings | null> {
    const file = await this.readFileStrict();
    const raw = Object.prototype.hasOwnProperty.call(file.accounts, userId)
      ? file.accounts[userId]
      : undefined;
    if (raw === undefined) return null;
    const validated = validateUserModelSettings(raw);
    if (!validated.ok) throw new Error(`stored model settings invalid: ${validated.error}`);
    return validated.value;
  }

  /** Fail-open cached read for server tools & MCP callers (ADR 0329). */
  async getFailOpen(userId: string): Promise<UserModelSettings | null> {
    const hit = this.cache.get(userId);
    if (hit && hit.expiresAt > this.now()) {
      return hit.value;
    }
    try {
      const value = await this.readStrict(userId);
      this.cacheSet(userId, value, CACHE_HIT_TTL_MS);
      return value;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code || (err instanceof Error ? err.name : "error");
      this.warnThrottled(code);
      this.cacheSet(userId, null, CACHE_ERROR_TTL_MS);
      return null;
    }
  }

  /** Persist validated per-account model settings atomically; honors `createOnly`. */
  async put(
    userId: string,
    settings: UserModelSettings,
    opts: { createOnly?: boolean } = {},
  ): Promise<UserModelSettings> {
    const validated = validateUserModelSettings(settings);
    if (!validated.ok) throw new Error(validated.error);
    let saved: UserModelSettings = validated.value;
    const op = this.writeQueue.then(async () => {
      const file = await this.readFileStrict();
      if (opts.createOnly && Object.prototype.hasOwnProperty.call(file.accounts, userId)) {
        throw new UserModelSettingsConflictError();
      }
      file.accounts[userId] = validated.value;
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      await writeFileAtomic(this.filePath, JSON.stringify(file, null, 2), 0o600);
      saved = validated.value;
      this.cacheSet(userId, saved, CACHE_HIT_TTL_MS);
    });
    this.writeQueue = op.catch(() => {});
    await op;
    return saved;
  }
}

interface UserModelSettingsRouteScope {
  engine: Engine;
  workstation: Workstation | null | undefined;
  userModelSettings: UserModelSettingsStore | null;
  claimsOf: (badgeId: string) => Promise<ActorClaim[]>;
}

/**
 * The signed-in caller's `GET`/`PUT` on `USER_MODEL_SETTINGS_ROUTE`: 401
 * without an identity, 503 when storage is missing or fails (never a false
 * "absent"), 409 when a `createOnly` seed loses the race.
 */
export function registerUserModelSettingsRoutes(
  app: FastifyInstance,
  scope: UserModelSettingsRouteScope,
): void {
  const { engine, userModelSettings, claimsOf } = scope;

  async function callerOrRefuse(req: FastifyRequest, reply: FastifyReply): Promise<string | null> {
    const callerId = await resolveCallerId(req, engine, claimsOf);
    if (!callerId) {
      reply.status(401).send({
        error: "sign in or claim an identity before reading or updating model settings",
        code: USER_KEYS_IDENTITY_REQUIRED,
      });
      return null;
    }
    return callerId;
  }

  app.get(USER_MODEL_SETTINGS_ROUTE, async (req, reply) => {
    const callerId = await callerOrRefuse(req, reply);
    if (!callerId) return;
    if (!userModelSettings) {
      return reply.status(503).send({
        error: "model settings storage is unavailable on this home",
        code: "model-settings-unavailable",
      });
    }
    try {
      const modelSettings = await userModelSettings.readStrict(callerId);
      return { modelSettings } satisfies UserModelSettingsResponse;
    } catch {
      return reply.status(503).send({
        error: "could not read account model settings",
        code: "model-settings-unavailable",
      });
    }
  });

  app.put(
    USER_MODEL_SETTINGS_ROUTE,
    { bodyLimit: USER_MODEL_SETTINGS_MAX_BYTES },
    async (req, reply) => {
      const callerId = await callerOrRefuse(req, reply);
      if (!callerId) return;
      if (!userModelSettings) {
        return reply.status(503).send({
          error: "model settings storage is unavailable on this home",
          code: "model-settings-unavailable",
        });
      }
      const parsed = validateUserModelSettingsBody(req.body);
      if (!parsed.ok) {
        return reply.status(400).send({ error: parsed.error, code: "model-settings-bad-request" });
      }
      try {
        const modelSettings = await userModelSettings.put(callerId, parsed.modelSettings, {
          createOnly: parsed.createOnly,
        });
        return { modelSettings } satisfies UserModelSettingsResponse;
      } catch (err) {
        if (err instanceof UserModelSettingsConflictError) {
          return reply.status(409).send({ error: err.message, code: err.code });
        }
        return reply.status(503).send({
          error: "could not persist account model settings",
          code: "model-settings-unavailable",
        });
      }
    },
  );
}
