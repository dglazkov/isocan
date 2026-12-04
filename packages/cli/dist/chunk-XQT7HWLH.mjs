import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);

// packages/core/src/models.ts
var MODEL_ROLES = ["chat", "utility", "fastText", "decisions", "embedding", "image", "video", "music", "tts", "live", "transcribe", "judge", "summary", "text"];
var MODELS = {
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
  text: { id: "claude-opus-5-5", fallbacks: ["gpt-4o-mini"], implemented: true, usedBy: "`POST /api/text`, copy and wireframe answers", legacyEnv: "ISOCAN_TEXT_MODEL" }
};
function isModelRole(value) {
  return typeof value === "string" && MODEL_ROLES.includes(value);
}
function modelEnvVariable(role) {
  return `ISOCAN_MODEL_${role.toUpperCase()}`;
}
function providerOf(id) {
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
function bareModelId(id) {
  return id.trim().replace(/^(openai|anthropic|gemini|google):/, "");
}
var RETIRED_MODEL_ALIASES = {
  "gemini-4-argon": "gemini-4-neon",
  "gemini-3.7-flash": "gemini-4-hydrogen",
  "anthropic:claude-haiku-4-5-20251001": "gemini-4-neon",
  "claude-haiku-4-5-20251001": "gemini-4-neon",
  "gemini-2.5-flash-image": "gemini-nano-banana-2.1",
  "gemini-omni-1.1-flash": "gemini-omni-1.2-flash",
  "veo-3.1-fast-generate-preview": "veo-3.1-fast-generate-001",
  "veo-3.1-lite-generate-preview": "veo-3.1-lite-generate-001",
  "veo-3.1-generate-preview": "veo-3.1-generate-001"
};
function resolveRetiredModelAlias(id) {
  const trimmed = id.trim();
  if (!trimmed) return "";
  if (Object.prototype.hasOwnProperty.call(RETIRED_MODEL_ALIASES, trimmed)) {
    return RETIRED_MODEL_ALIASES[trimmed];
  }
  const bare = bareModelId(trimmed);
  if (Object.prototype.hasOwnProperty.call(RETIRED_MODEL_ALIASES, bare)) {
    return RETIRED_MODEL_ALIASES[bare];
  }
  return trimmed;
}
function modelFor(role, opts = {}) {
  const entry = MODELS[role];
  const rawUserId = opts.userSettings?.models?.[role]?.trim() || void 0;
  if (rawUserId) {
    const userId = resolveRetiredModelAlias(rawUserId);
    const fallbacks = [entry.id, ...entry.fallbacks].filter((f) => f !== userId);
    return { role, id: userId, provider: providerOf(userId), fallbacks, implemented: entry.implemented, source: "user" };
  }
  const env = opts.env ?? {};
  const read = (name) => name ? env[name]?.trim() || void 0 : void 0;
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
function describeModelCatalog(opts = {}) {
  const lines = ["| role | model | provider | fallbacks | status |", "|---|---|---|---|---|"];
  for (const role of MODEL_ROLES) {
    const m = modelFor(role, opts);
    const status = m.implemented ? m.source === "env" ? `wired (${m.variable})` : "wired" : "reserved";
    lines.push(`| ${role} | \`${m.id}\` | ${m.provider} | ${m.fallbacks.length ? m.fallbacks.map((f) => `\`${f}\``).join(", ") : "\u2014"} | ${status} |`);
  }
  return lines.join("\n");
}
var USER_MODEL_SETTINGS_ROUTE = "/api/me/model-settings";
var USER_MODEL_SETTINGS_MAX_BYTES = 16 * 1024;
var THINKING_LEVELS = /* @__PURE__ */ new Set(["off", "low", "medium", "high"]);
var THINKING_SLOTS = /* @__PURE__ */ new Set(["chat", "code", "agent", "live"]);
var UNSAFE_SETTINGS_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var SAFE_MODEL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;
function validateUserModelSettings(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "modelSettings must be a JSON object" };
  }
  const obj = raw;
  for (const k of Object.keys(obj)) {
    if (UNSAFE_SETTINGS_KEYS.has(k)) return { ok: false, error: `unsafe key "${k}"` };
    if (k !== "version" && k !== "models" && k !== "thinking") {
      return { ok: false, error: `unknown modelSettings key "${k}"` };
    }
  }
  if (obj.version !== void 0 && obj.version !== 1) {
    return { ok: false, error: "modelSettings.version must be 1" };
  }
  let models;
  if (obj.models !== void 0) {
    if (!obj.models || typeof obj.models !== "object" || Array.isArray(obj.models)) {
      return { ok: false, error: "modelSettings.models must be an object" };
    }
    const out = {};
    for (const [role, value] of Object.entries(obj.models)) {
      if (UNSAFE_SETTINGS_KEYS.has(role) || !isModelRole(role)) {
        return { ok: false, error: `unknown model role "${role}"` };
      }
      if (value === void 0 || value === null || value === "") continue;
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
  let thinking;
  if (obj.thinking !== void 0) {
    if (!obj.thinking || typeof obj.thinking !== "object" || Array.isArray(obj.thinking)) {
      return { ok: false, error: "modelSettings.thinking must be an object" };
    }
    const out = {};
    for (const [slot, slotVal] of Object.entries(obj.thinking)) {
      if (UNSAFE_SETTINGS_KEYS.has(slot) || !THINKING_SLOTS.has(slot)) {
        return { ok: false, error: `unknown thinking slot "${slot}"` };
      }
      if (!slotVal || typeof slotVal !== "object" || Array.isArray(slotVal)) {
        return { ok: false, error: `thinking.${slot} must be an object` };
      }
      const map = {};
      for (const [modelId, level] of Object.entries(slotVal)) {
        if (UNSAFE_SETTINGS_KEYS.has(modelId) || !SAFE_MODEL_ID_RE.test(modelId.trim())) {
          return { ok: false, error: `invalid model id in thinking.${slot}` };
        }
        if (typeof level !== "string" || !THINKING_LEVELS.has(level)) {
          return { ok: false, error: `invalid thinking level for ${slot}/${modelId}` };
        }
        map[bareModelId(modelId)] = level;
      }
      if (Object.keys(map).length > 0) out[slot] = map;
    }
    if (Object.keys(out).length > 0) thinking = out;
  }
  return {
    ok: true,
    value: {
      version: 1,
      ...models ? { models } : {},
      ...thinking ? { thinking } : {}
    }
  };
}
function validateUserModelSettingsBody(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "request body must be a JSON object" };
  }
  const obj = raw;
  for (const k of Object.keys(obj)) {
    if (UNSAFE_SETTINGS_KEYS.has(k)) return { ok: false, error: `unsafe key "${k}"` };
    if (k !== "modelSettings" && k !== "createOnly") {
      return { ok: false, error: `unknown request field "${k}"` };
    }
  }
  if (obj.createOnly !== void 0 && typeof obj.createOnly !== "boolean") {
    return { ok: false, error: "`createOnly` must be a boolean" };
  }
  const parsed = validateUserModelSettings(obj.modelSettings);
  if (!parsed.ok) return parsed;
  return { ok: true, modelSettings: parsed.value, createOnly: obj.createOnly === true };
}
var DEFAULT_THINKING_FOR_SLOT = {
  chat: "medium",
  code: "high",
  agent: "high",
  live: "medium"
};
function supportsThinking(modelId) {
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
function thinkingFor(slot, modelId, prefs) {
  if (!supportsThinking(modelId)) return void 0;
  const normalized = bareModelId(modelId).replace(/^models\//, "");
  const slotMap = prefs?.[slot];
  const explicit = slotMap?.[modelId] ?? slotMap?.[bareModelId(modelId)] ?? slotMap?.[normalized];
  let level = explicit ?? DEFAULT_THINKING_FOR_SLOT[slot];
  if (normalized.toLowerCase().startsWith("gpt-5.5-pro") && (level === "off" || level === "low")) {
    level = "medium";
  }
  return level;
}

export {
  MODEL_ROLES,
  MODELS,
  isModelRole,
  modelEnvVariable,
  providerOf,
  bareModelId,
  RETIRED_MODEL_ALIASES,
  resolveRetiredModelAlias,
  modelFor,
  describeModelCatalog,
  USER_MODEL_SETTINGS_ROUTE,
  USER_MODEL_SETTINGS_MAX_BYTES,
  validateUserModelSettings,
  validateUserModelSettingsBody,
  DEFAULT_THINKING_FOR_SLOT,
  supportsThinking,
  thinkingFor
};
