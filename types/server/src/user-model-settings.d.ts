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
import type { FastifyInstance } from "fastify";
import type { ActorClaim } from "../../core/src/index.js";
import { type UserModelSettings } from "../../core/src/models.js";
import type { Engine } from "./engine.js";
import type { Workstation } from "./workstation.js";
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
export declare const USER_MODEL_SETTINGS_FILE_NAME = "user-model-settings.json";
export declare class UserModelSettingsConflictError extends Error {
    readonly code = "model-settings-exists";
    readonly status = 409;
    constructor();
}
interface UserModelSettingsStoreOptions {
    dataDir: string;
    now?: () => number;
    log?: (line: string) => void;
}
export declare class UserModelSettingsStore {
    private readonly filePath;
    private readonly now;
    private readonly log;
    private readonly cache;
    private writeQueue;
    private lastWarnAt;
    constructor(options: UserModelSettingsStoreOptions);
    private cacheSet;
    private warnThrottled;
    private readFileStrict;
    /** Uncached strict read for `GET /api/me/model-settings`: throws on I/O or parse errors. */
    readStrict(userId: string): Promise<UserModelSettings | null>;
    /** Fail-open cached read for server tools & MCP callers (ADR 0329). */
    getFailOpen(userId: string): Promise<UserModelSettings | null>;
    /** Persist validated per-account model settings atomically; honors `createOnly`. */
    put(userId: string, settings: UserModelSettings, opts?: {
        createOnly?: boolean;
    }): Promise<UserModelSettings>;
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
export declare function registerUserModelSettingsRoutes(app: FastifyInstance, scope: UserModelSettingsRouteScope): void;
export {};
