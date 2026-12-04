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
 * **The model manifest — the one place a role is given a checkpoint**
 * (Open Stitch phase 0.4; `docs/projects/openstitch/phases.md`).
 *
 * Before this file, every spender named its own model where it spent:
 * the summaries' Haiku in `semantic-zoom.ts`, the text model's Opus in
 * `jev.ts`, the moodboard's Nano Banana in `mood.ts`, the voice harness's
 * 3.8 Live in `live.ts`, the judge's Jev in the server. Each read its own
 * environment variable, and nothing could answer "which models does this
 * home reach?" without reading five files. This is that answer: a **role**
 * (what the call is for) → a **checkpoint** (the exact id the vendor
 * serves), its fallbacks, and which provider's key pays for it.
 *
 * Pure and dependency-free — no I/O, no `process`, no node — because core
 * is isomorphic and the web reads it too. `modelFor` takes the environment
 * as an argument; the caller decides whether that is `process.env`.
 *
 * **Byte-identical by default.** The ids here are exactly the ones each
 * spender named before; the spenders now import them from here and keep
 * reading their own older variables (`ISOCAN_TEXT_MODEL`,
 * `ISOCAN_IMAGE_MODEL`, `ISOCAN_SUMMARY_MODEL`) as they did. The new
 * `ISOCAN_MODEL_<ROLE>` variable is the uniform spelling for every role,
 * and wins over the older one when both are set.
 *
 * **Exact checkpoints, never `-latest` aliases**, where the vendor serves
 * one — an alias can move to another checkpoint without a deploy, and a
 * log should name the model that answered. The judge is the deliberate
 * exception (`jev-latest`): the home follows that vendor's upgrades on
 * purpose (`server/src/judgment.ts`).
 */

/** What a call is for. One role per kind of spend, not per spender. */
export const MODEL_ROLES = ["chat", "utility", "fastText", "decisions", "embedding", "image", "video", "music", "tts", "live", "transcribe", "judge", "summary", "text"] as const;
/** Union of spend-role keys declared in `MODEL_ROLES`. */
export type ModelRole = (typeof MODEL_ROLES)[number];

/** Who serves an id — the routing key for every server path, and whose key pays. */
type ModelProvider = "gemini" | "anthropic" | "openai" | "typesafe" | "fal" | "unknown";

/** One role's row in the manifest. */
interface ModelEntry {
  /** The checkpoint asked first. */
  readonly id: string;
  /** Who serves `id`; `providerOf(id)` when absent. */
  readonly provider?: ModelProvider;
  /** The next ids to try, in order, when `id` is unavailable or the home holds no key for its provider. */
  readonly fallbacks: readonly string[];
  /** Whether anything in this build spends this role today. A role that is not implemented is a reservation, not a promise. */
  readonly implemented: boolean;
  /** Where the role is spent, in a few words — for the catalogue and `isocan models`. */
  readonly usedBy: string;
  /** The older environment variable this role already honoured before the manifest; `ISOCAN_MODEL_<ROLE>` wins over it. */
  readonly legacyEnv?: string;
}

/** What `modelFor` answers: the id to ask, who serves it, the ladder after it, and where the id came from. */
export interface ResolvedModel {
  readonly role: ModelRole;
  readonly id: string;
  readonly provider: ModelProvider;
  readonly fallbacks: readonly string[];
  readonly implemented: boolean;
  /** `"user"` when per-account settings named the id, `"env"` when an env var did, else `"default"`. */
  readonly source: "user" | "env" | "default";
  readonly variable?: string;
}

/**
 * The manifest. Each `implemented` row names exactly what the spender it
 * cites named before this file existed, so moving the constant here moved
 * no behaviour. The unimplemented rows reserve the role with a current
 * Gemini checkpoint so a module that arrives for it (Open Stitch phase 3)
 * has a default to start from, and `isocan models` can say what is missing.
 */
export const MODELS: Readonly<Record<ModelRole, ModelEntry>> = {
  /** Primary reasoning and chat default (OS1 ADR 0341): Gemini 4 Neon with Hydrogen & Flash fallbacks. */
  chat: { id: "gemini-4-neon", fallbacks: ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.5-flash-lite"], implemented: true, usedBy: "the house agent and prototype builds" },
  /** Helper & ambient reasoning calls — Gemini 4 Hydrogen, never failing upward to Neon (OS1 ADR 0341). */
  utility: { id: "gemini-4-hydrogen", fallbacks: ["gemini-3.8-flash", "gemini-3.5-flash-lite"], implemented: true, usedBy: "helper calls, upload descriptions, and verification" },
  /** Dedicated ultra-fast non-tool text role at MINIMAL thinking (OS1 ADR 0341). */
  fastText: { id: "gemini-3.5-flash-lite", fallbacks: ["gemini-3.8-flash"], implemented: true, usedBy: "titles, group names, instant acks, and status lines" },
  /** Calibrated closed questions (`noul`/`choice`/`score`) on Google's GA Gemini Decisions API (OS1 ADR 0342). */
  decisions: { id: "gemini-decision-1", fallbacks: ["gemini-4-hydrogen"], implemented: true, usedBy: "mode routing and closed-question decisions" },
  embedding: { id: "gemini-embedding-2", fallbacks: [], implemented: true, usedBy: "memory recall and search" },
  /**
   * The moodboard's picture model: `mood.ts`'s `IMAGE_MODEL_DEFAULT`, Nano
   * Banana 2.1, chosen from Google's price page on 16 Oct 2026 ($0.0336 an
   * image; `mood.ts` keeps the price table). Pro is "Redraw in Pro", later.
   */
  image: { id: "gemini-nano-banana-2.1", fallbacks: ["gemini-3-pro-image"], implemented: true, usedBy: "`isocan mood`, `POST /api/image`", legacyEnv: "ISOCAN_IMAGE_MODEL" },
  video: { id: "gemini-omni-1.2-flash", fallbacks: ["veo-3.1-fast-generate-001"], implemented: true, usedBy: "`isocan video` clips" },
  music: { id: "lyria-3-clip-preview", fallbacks: ["lyria-3-pro-preview"], implemented: true, usedBy: "`isocan music` clips" },
  tts: { id: "gemini-3.8-flash-tts", fallbacks: ["gemini-3.1-flash-tts-preview"], implemented: true, usedBy: "`isocan speak` spoken lines" },
  /**
   * *Talk to the canvas*: the voice harness's `LIVE_MODEL`, with the
   * `models/` prefix the Live API's setup message wants. 3.8 Live verified
   * current on 15 Sep 2026; the `--model` flag and `LiveSessionOptions.model`
   * move with a preview name without a release.
   */
  live: { id: "models/gemini-3.8-live", fallbacks: ["models/gemini-3.1-flash-live-preview"], implemented: true, usedBy: "`isocan voice`, `POST /api/voice/token`" },
  transcribe: { id: "gemini-3.5-transcribe", fallbacks: [], implemented: true, usedBy: "`isocan transcribe` transcripts" },
  /**
   * `POST /api/judgment`: a typed question file, answered by TypeSafe's Jev
   * (`server/src/judgment.ts`'s `JUDGE_MODEL`). The vendor's moving alias,
   * on purpose. Its fallbacks are the text models that can answer a schema
   * when a home holds no TypeSafe key (`jev.ts`'s `envTextGenerator`).
   */
  judge: { id: "jev-latest", provider: "typesafe", fallbacks: ["claude-opus-5-5", "gpt-4o-mini"], implemented: true, usedBy: "`POST /api/judgment`, the CLI's own Jev" },
  /**
   * Semantic Zoom's summaries: `semantic-zoom.ts`'s `SUMMARY_MODEL`. A
   * summary is short, high-volume and low-stakes, so the cheapest Claude
   * tier; a home whose text key is not Claude's uses the text model's own
   * default instead (`server/src/summaries.ts`).
   */
  summary: { id: "claude-haiku-5-5", fallbacks: ["gpt-4o-mini"], implemented: true, usedBy: "`isocan summary`, `/api/projects/:id/summaries`", legacyEnv: "ISOCAN_SUMMARY_MODEL" },
  /**
   * `POST /api/text` and the CLI's own copy and wireframe answers:
   * `jev.ts`'s `CLAUDE_TEXT_MODEL` (Opus 5.5, the `claude-api` skill's
   * recommendation of 2 Oct 2026; its cost lever is `CLAUDE_TEXT_EFFORT`,
   * not a smaller model). The fallback is what the OpenAI-shaped generator
   * asks when the home's text key is not Claude's.
   */
  text: { id: "claude-opus-5-5", fallbacks: ["gpt-4o-mini"], implemented: true, usedBy: "`POST /api/text`, copy and wireframe answers", legacyEnv: "ISOCAN_TEXT_MODEL" },
};

/** Is this one of the roles the manifest knows? */
export function isModelRole(value: unknown): value is ModelRole {
  return typeof value === "string" && (MODEL_ROLES as readonly string[]).includes(value);
}

/** The uniform override for a role: `ISOCAN_MODEL_IMAGE`, `ISOCAN_MODEL_LIVE`, … */
export function modelEnvVariable(role: ModelRole): string {
  return `ISOCAN_MODEL_${role.toUpperCase()}`;
}

/**
 * Who serves an id, from its spelling. Vendor prefixes first (`fal:`,
 * `openai:`, `anthropic:`), then the shapes each vendor names its own
 * checkpoints by: `models/gemini-…` and `gemini-…`, `veo-`, `lyria-`,
 * `imagen-` are Google's; `claude-` is Anthropic's; `gpt-`, `o1`…`o4`,
 * `text-embedding-` are OpenAI's; `jev-` is TypeSafe's. Anything else is
 * `unknown` — the caller decides whether that is an error.
 */
export function providerOf(id: string | undefined): ModelProvider {
  const raw = id?.trim() ?? "";
  if (!raw) return "unknown";
  if (raw.startsWith("fal:") || raw.startsWith("fal-ai/")) return "fal";
  if (raw.startsWith("openai:")) return "openai";
  if (raw.startsWith("anthropic:")) return "anthropic";
  if (raw.startsWith("gemini:") || raw.startsWith("google:")) return "gemini";
  const bare = raw.replace(/^models\//, "");
  if (/^(gemini|veo|lyria|imagen)-/.test(bare)) return "gemini";
  if (/^claude-/.test(bare)) return "anthropic";
  if (/^(gpt-|o[1-4](-|$)|text-embedding-|chatgpt-)/.test(bare)) return "openai";
  if (/^jev-/.test(bare)) return "typesafe";
  return "unknown";
}

/** The vendor's own id — `openai:gpt-5.5` → `gpt-5.5`. Google's `models/` prefix and unprefixed ids pass through. */
export function bareModelId(id: string): string {
  return id.trim().replace(/^(openai|anthropic|gemini|google):/, "");
}

/** What `modelFor` reads: optional per-account settings, an environment, and optionally what the keystore holds. */
interface ModelForOptions {
  env?: Readonly<Record<string, string | undefined>>;
  /** Per-account model overrides mirrored at `/api/me/model-settings` (OS1 ADR 0329). */
  userSettings?: UserModelSettings | null | undefined;
  /** The providers this home holds a key for. When given, a primary whose provider has no key steps down the ladder to the first that does. */
  keys?: Readonly<Partial<Record<ModelProvider, boolean>>>;
}

/**
 * Silent request-time remaps for retired or 404 preview checkpoints (OS1 ADR 0341).
 * Stored user settings keep their original value; resolution remaps transparently.
 */
export const RETIRED_MODEL_ALIASES: Readonly<Record<string, string>> = {
  "gemini-4-argon": "gemini-4-neon",
  "gemini-3.7-flash": "gemini-4-hydrogen",
  "anthropic:claude-haiku-4-5-20251001": "gemini-4-neon",
  "claude-haiku-4-5-20251001": "gemini-4-neon",
  "gemini-2.5-flash-image": "gemini-nano-banana-2.1",
  "gemini-omni-1.1-flash": "gemini-omni-1.2-flash",
  "veo-3.1-fast-generate-preview": "veo-3.1-fast-generate-001",
  "veo-3.1-lite-generate-preview": "veo-3.1-lite-generate-001",
  "veo-3.1-generate-preview": "veo-3.1-generate-001",
};

/** Resolve a retired model id to its live replacement, or return the trimmed id unchanged. */
export function resolveRetiredModelAlias(id: string): string {
  const trimmed = id.trim();
  if (!trimmed) return "";
  if (Object.prototype.hasOwnProperty.call(RETIRED_MODEL_ALIASES, trimmed)) {
    return RETIRED_MODEL_ALIASES[trimmed]!;
  }
  const bare = bareModelId(trimmed);
  if (Object.prototype.hasOwnProperty.call(RETIRED_MODEL_ALIASES, bare)) {
    return RETIRED_MODEL_ALIASES[bare]!;
  }
  return trimmed;
}

/**
 * **The id a role asks for, now.** Per-account `userSettings` when present
 * (OS1 ADR 0329), else `ISOCAN_MODEL_<ROLE>`, else the role's older variable
 * (`legacyEnv`), else the manifest's default. With `keys`, a default whose
 * provider has no key steps down the fallbacks to the first whose provider
 * does — never past a user or environment override. Retired model ids remap
 * silently at request time without mutating stored settings (OS1 ADR 0341).
 * Pure: the environment and settings are arguments, and absent them the
 * answer is the manifest's.
 */
export function modelFor(role: ModelRole, opts: ModelForOptions = {}): ResolvedModel {
  const entry = MODELS[role];
  const rawUserId = opts.userSettings?.models?.[role]?.trim() || undefined;
  if (rawUserId) {
    const userId = resolveRetiredModelAlias(rawUserId);
    const fallbacks = [entry.id, ...entry.fallbacks].filter((f) => f !== userId);
    return { role, id: userId, provider: providerOf(userId), fallbacks, implemented: entry.implemented, source: "user" };
  }
  const env = opts.env ?? {};
  const read = (name: string | undefined): string | undefined => (name ? env[name]?.trim() || undefined : undefined);
  const uniform = modelEnvVariable(role);
  for (const variable of [uniform, entry.legacyEnv]) {
    const rawId = read(variable);
    if (rawId && variable) {
      const id = resolveRetiredModelAlias(rawId);
      const fallbacks = [entry.id, ...entry.fallbacks].filter((f) => f !== id);
      return { role, id, provider: providerOf(id), fallbacks, implemented: entry.implemented, source: "env", variable };
    }
  }
  const provider = entry.provider ?? providerOf(entry.id);
  if (opts.keys && !opts.keys[provider]) {
    const ladder = [entry.id, ...entry.fallbacks];
    for (const candidate of ladder) {
      const p = providerOf(candidate);
      if (opts.keys[p]) {
        return { role, id: candidate, provider: p, fallbacks: ladder.filter((f) => f !== candidate), implemented: entry.implemented, source: "default" };
      }
    }
  }
  return { role, id: entry.id, provider, fallbacks: entry.fallbacks, implemented: entry.implemented, source: "default" };
}

/**
 * **The catalogue, as an agent's prompt wants it**: one markdown table, a
 * row per role, with the id that would answer in `env` (the manifest's
 * when none is given), who serves it, the ladder after it, and whether the
 * role is wired. Short on purpose — it is pasted into system prompts.
 */
export function describeModelCatalog(opts: ModelForOptions = {}): string {
  const lines = ["| role | model | provider | fallbacks | status |", "|---|---|---|---|---|"];
  for (const role of MODEL_ROLES) {
    const m = modelFor(role, opts);
    const status = m.implemented ? (m.source === "env" ? `wired (${m.variable})` : "wired") : "reserved";
    lines.push(`| ${role} | \`${m.id}\` | ${m.provider} | ${m.fallbacks.length ? m.fallbacks.map((f) => `\`${f}\``).join(", ") : "—"} | ${status} |`);
  }
  return lines.join("\n");
}

/** Allowed reasoning/thinking depths for models that accept a thinking parameter (OS1 ADR 0315). */
type ThinkingLevel = "off" | "low" | "medium" | "high";

/** Independent settings slots that store per-model thinking preferences (OS1 ADR 0315). */
type ThinkingSlot = "chat" | "code" | "agent" | "live";

/** Per-(slot, modelId) thinking overrides. Keys are normalized via {@link bareModelId}. */
type PerModelThinkingPrefs = Readonly<Partial<Record<ThinkingSlot, Readonly<Record<string, ThinkingLevel>>>>>;

/** HTTP route mirroring per-account model & thinking preferences on the home (OS1 ADR 0329). */
export const USER_MODEL_SETTINGS_ROUTE = "/api/me/model-settings";

/** Hard body cap in bytes for `PUT /api/me/model-settings` (OS1 ADR 0329). */
export const USER_MODEL_SETTINGS_MAX_BYTES = 16 * 1024;

/** Normalized per-account model & thinking preferences mirrored on the home (OS1 ADR 0329). */
export interface UserModelSettings {
  readonly version: 1;
  readonly models?: Readonly<Partial<Record<ModelRole, string>>>;
  readonly thinking?: PerModelThinkingPrefs;
}

/** Response body of `GET /api/me/model-settings` and `PUT /api/me/model-settings`. */
export interface UserModelSettingsResponse {
  readonly modelSettings: UserModelSettings | null;
}

const THINKING_LEVELS: ReadonlySet<string> = new Set<ThinkingLevel>(["off", "low", "medium", "high"]);
const THINKING_SLOTS: ReadonlySet<string> = new Set<ThinkingSlot>(["chat", "code", "agent", "live"]);
const UNSAFE_SETTINGS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SAFE_MODEL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

/**
 * Strictly validate and normalize a `UserModelSettings` object from HTTP or
 * storage (OS1 ADR 0329). Rejects unknown fields, prototype-pollution keys,
 * malformed model IDs, or invalid thinking levels.
 */
export function validateUserModelSettings(
  raw: unknown,
): { ok: true; value: UserModelSettings } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "modelSettings must be a JSON object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    if (UNSAFE_SETTINGS_KEYS.has(k)) return { ok: false, error: `unsafe key "${k}"` };
    if (k !== "version" && k !== "models" && k !== "thinking") {
      return { ok: false, error: `unknown modelSettings key "${k}"` };
    }
  }
  if (obj.version !== undefined && obj.version !== 1) {
    return { ok: false, error: "modelSettings.version must be 1" };
  }

  let models: Partial<Record<ModelRole, string>> | undefined;
  if (obj.models !== undefined) {
    if (!obj.models || typeof obj.models !== "object" || Array.isArray(obj.models)) {
      return { ok: false, error: "modelSettings.models must be an object" };
    }
    const out: Partial<Record<ModelRole, string>> = {};
    for (const [role, value] of Object.entries(obj.models as Record<string, unknown>)) {
      if (UNSAFE_SETTINGS_KEYS.has(role) || !isModelRole(role)) {
        return { ok: false, error: `unknown model role "${role}"` };
      }
      if (value === undefined || value === null || value === "") continue;
      if (typeof value !== "string") {
        return { ok: false, error: `model for role "${role}" must be a string` };
      }
      const trimmed = value.trim();
      if (!SAFE_MODEL_ID_RE.test(trimmed)) {
        return { ok: false, error: `invalid model id for role "${role}"` };
      }
      out[role] = trimmed;
    }
    if (Object.keys(out).length > 0) models = out;
  }

  let thinking: Partial<Record<ThinkingSlot, Record<string, ThinkingLevel>>> | undefined;
  if (obj.thinking !== undefined) {
    if (!obj.thinking || typeof obj.thinking !== "object" || Array.isArray(obj.thinking)) {
      return { ok: false, error: "modelSettings.thinking must be an object" };
    }
    const out: Partial<Record<ThinkingSlot, Record<string, ThinkingLevel>>> = {};
    for (const [slot, slotVal] of Object.entries(obj.thinking as Record<string, unknown>)) {
      if (UNSAFE_SETTINGS_KEYS.has(slot) || !THINKING_SLOTS.has(slot)) {
        return { ok: false, error: `unknown thinking slot "${slot}"` };
      }
      if (!slotVal || typeof slotVal !== "object" || Array.isArray(slotVal)) {
        return { ok: false, error: `thinking.${slot} must be an object` };
      }
      const map: Record<string, ThinkingLevel> = {};
      for (const [modelId, level] of Object.entries(slotVal as Record<string, unknown>)) {
        if (UNSAFE_SETTINGS_KEYS.has(modelId) || !SAFE_MODEL_ID_RE.test(modelId.trim())) {
          return { ok: false, error: `invalid model id in thinking.${slot}` };
        }
        if (typeof level !== "string" || !THINKING_LEVELS.has(level)) {
          return { ok: false, error: `invalid thinking level for ${slot}/${modelId}` };
        }
        map[bareModelId(modelId)] = level as ThinkingLevel;
      }
      if (Object.keys(map).length > 0) out[slot as ThinkingSlot] = map;
    }
    if (Object.keys(out).length > 0) thinking = out;
  }

  return {
    ok: true,
    value: {
      version: 1,
      ...(models ? { models } : {}),
      ...(thinking ? { thinking } : {}),
    },
  };
}

/** Validate a `PUT /api/me/model-settings` request body (`{ modelSettings, createOnly? }`). */
export function validateUserModelSettingsBody(
  raw: unknown,
): { ok: true; modelSettings: UserModelSettings; createOnly: boolean } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "request body must be a JSON object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    if (UNSAFE_SETTINGS_KEYS.has(k)) return { ok: false, error: `unsafe key "${k}"` };
    if (k !== "modelSettings" && k !== "createOnly") {
      return { ok: false, error: `unknown request field "${k}"` };
    }
  }
  if (obj.createOnly !== undefined && typeof obj.createOnly !== "boolean") {
    return { ok: false, error: "`createOnly` must be a boolean" };
  }
  const parsed = validateUserModelSettings(obj.modelSettings);
  if (!parsed.ok) return parsed;
  return { ok: true, modelSettings: parsed.value, createOnly: obj.createOnly === true };
}

/** Default thinking depth per slot when no per-model override is stored (OS1 ADR 0315). */
export const DEFAULT_THINKING_FOR_SLOT: Readonly<Record<ThinkingSlot, ThinkingLevel>> = {
  chat: "medium",
  code: "high",
  agent: "high",
  live: "medium",
};

/**
 * Whether a model accepts a thinking/reasoning depth parameter (OS1 ADR 0315).
 *
 * - Media, embedding, and transcription models never accept thinking params.
 * - `gemini-3.8-live` omits `thinkingConfig` to avoid 1007 disconnects;
 *   only `gemini-3.8-live-extended-thinking` accepts it on the Live API.
 */
export function supportsThinking(modelId: string): boolean {
  const resolved = resolveRetiredModelAlias(modelId);
  const bare = bareModelId(resolved).replace(/^models\//, "").toLowerCase();
  if (!bare) return false;
  if (/(?:^|-)(?:image|tts|transcribe|embedding|nano-banana|omni|decision)(?:-|$)/.test(bare)) return false;
  if (/^(?:imagen|veo|lyria|text-embedding)-/.test(bare)) return false;
  if (bare.includes("-live")) return bare.includes("extended-thinking");
  if (/^gemini-4-(?:neon|hydrogen|carbon)\b/.test(bare)) return true;
  if (/^gemini-3\.\d+-(?:flash|pro)\b/.test(bare)) return true;
  if (/^claude-(?:opus|sonnet)-/.test(bare)) return true;
  if (/^(?:gpt-5|o[1-4](?:-|$))/.test(bare)) return true;
  return false;
}

/**
 * Resolve the effective thinking depth for `(slot, modelId)` (OS1 ADR 0315).
 *
 * - Returns `undefined` when the model does not support thinking so callers
 *   omit `thinkingConfig` altogether (preventing 1007 disconnects on Live).
 * - Reads only the entry keyed to this exact model id, so a `low` choice on
 *   one model never leaks onto an unconfigured sibling model.
 * - Enforces `minEffort: "medium"` on `gpt-5.5-pro`.
 */
export function thinkingFor(
  slot: ThinkingSlot,
  modelId: string,
  prefs?: PerModelThinkingPrefs,
): ThinkingLevel | undefined {
  if (!supportsThinking(modelId)) return undefined;
  const normalized = bareModelId(modelId).replace(/^models\//, "");
  const slotMap = prefs?.[slot];
  const explicit = slotMap?.[modelId] ?? slotMap?.[bareModelId(modelId)] ?? slotMap?.[normalized];
  let level: ThinkingLevel = explicit ?? DEFAULT_THINKING_FOR_SLOT[slot];
  if (normalized.toLowerCase().startsWith("gpt-5.5-pro") && (level === "off" || level === "low")) {
    level = "medium";
  }
  return level;
}
