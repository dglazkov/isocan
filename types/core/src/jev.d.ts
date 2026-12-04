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
 * **The answerer seam** (design §4, *The answerer is a seam*).
 *
 * A round is a question file in Jev's own request shape — one `state`, named
 * questions — and its answers come back in Jev's response shape. Four things
 * answer it: Jev over HTTP with a key of your own, the home (Jev through the
 * home's `/api/judgment`, with the home's key — what the web uses, so no key
 * ever reaches a browser), a seeded uniform stub, and an agent through
 * `isocan wire questions` / `wire answer`. The composer never knows which.
 *
 * Shaped as judge's `Judgment` seam will be (`docs/projects/judge/design.md`):
 * the full distribution comes back, `confidence` is kept apart from the
 * probability, and what a call cost is returned rather than estimated — so
 * when judge phase 2 lands that interface in core, `jevAnswerer` becomes one
 * implementation of it rather than a second client.
 *
 * Pure except for `fetch`, which every surface has. No Node import.
 *
 * **Moved to core on 23 Sep 2026** (voice-agent phase 6) from the wireframe
 * module, whose `answerer.ts` now re-exports it: the talk module's fast path
 * is the second caller, and a module importing another module is a module
 * that cannot be removed on its own. A subpath (`@isocan/core/jev`) rather
 * than the barrel, so nothing here can reach a first visit's bytes.
 */
import type { TextRequest } from "./text.js";
/** Where Jev answers for a caller holding its own key — the CLI and the measurement scripts; the web never calls it (the home does). */
export declare const JEV_URL = "https://api.typesafe.ai/v1/systemone";
/** Google's GA Gemini Decisions API endpoint replacing TypeSafe Jev (OS1 ADR 0342). */
export declare const GEMINI_DECISIONS_URL = "https://generativelanguage.googleapis.com/v1beta/decisions";
/** The vendor's moving alias, named in every request so an upgrade needs no deploy; the versioned model that answered comes back as `by`. The manifest's `judge` row (`models.ts`). */
export declare const JEV_MODEL: string;
/** Default Gemini Decisions checkpoint from the manifest's `decisions` row (OS1 ADR 0342). */
export declare const GEMINI_DECISIONS_MODEL: string;
/** $ per input token — $0.042 per million, output billed at zero (judge phase 0). */
export declare const JEV_INPUT_PRICE: number;
/** One named question in Jev's own request shape — yes/no, a choice among named options, or a level on a scale. */
export type JevQuestion = {
    type: "noul";
    instructions: string;
    criteria?: {
        true: string;
        false: string;
    };
} | {
    type: "choice";
    instructions: string;
    criteria: Record<string, string | null>;
} | {
    type: "score";
    instructions: string;
    criteria: string[];
};
/** A question file: one `state` the questions are about, and the questions by name — what every answerer takes. */
export interface JevRequest {
    model: string;
    state: unknown;
    questions: Record<string, JevQuestion>;
}
/** One answer, typed like its question; a choice or score carries its whole distribution, which is what a threshold is read from. */
export type JevAnswer = {
    type: "noul";
    noul: number;
} | {
    type: "choice";
    choice: string;
    probabilities: Record<string, number>;
    confidence?: number;
} | {
    type: "score";
    score: number;
    probabilities: Record<string, number>;
    legend?: Record<string, string>;
    confidence?: number;
};
/** A question file answered: one answer per question, and the input tokens that priced it. */
export interface JevResponse {
    model?: string;
    answers: Record<string, JevAnswer>;
    usage?: {
        input_tokens: number;
        output_tokens: number;
    };
}
/** One call answered, with what it cost — measured by the caller, as judge's `spent` is. */
export interface Answered {
    response: JevResponse;
    ms: number;
    /** Which answerer, and for Jev the versioned model that answered (`jev-1.13.0`). */
    by: string;
}
/** The seam every surface asks through — Jev with a key, Gemini Decisions, the home, or the seeded stub — so a composer never knows which answered. */
export interface Answerer {
    /** The agent answers through `wire questions` / `wire answer`, not through this interface. */
    name: "jev" | "gemini-decisions" | "stub" | "home" | "local";
    answer(request: JevRequest): Promise<Answered>;
}
/** What getting a local judge ready cost, each part apart, and which backend it ended up on. */
export interface Readiness {
    /** `gpu` or `cpu` — the backend that actually ran, never the one asked for. */
    backend: "gpu" | "cpu";
    /** Model bytes fetched and how long that took; 0 bytes when Cache Storage already had it. */
    download: {
        bytes: number;
        ms: number;
        cached: boolean;
    };
    /** The wasm runtime fetched, compiled and instantiated (MediaPipe's fileset and module). */
    loadMs: number;
    /** The model handed to the runtime and its engine created on the backend — weights uploaded, kernels compiled. */
    compileMs: number;
    /** `prewarm` over the questions' shared prefix. */
    prewarmMs: number;
}
/**
 * **The judge in the tab** (local-judge phase 0; design *The seam*): answers
 * in this browser, in a Worker, with EmbeddingGemma 2 through MediaPipe
 * Decision Maker. `by` names the model and the backend that actually ran,
 * because a CPU fallback is a different instrument and is reported apart.
 * The client is `packages/web/src/judge/local.ts`, behind a dynamic import;
 * the mapping is `@isocan/core/local-judge`.
 */
export interface LocalAnswerer extends Answerer {
    name: "local";
    /** Load, compile and prewarm — separate from answering, so the cost of the first answer is never mistaken for the cost of every answer. */
    ready(questions: JevQuestion[]): Promise<Readiness>;
}
/**
 * **Every way a response can fail its request, in words** — and a 422's own
 * body among them. Empty means every question has an answer of its own type
 * over its own options. The composer refuses a response with any of these,
 * so an agent's hand-written answer file cannot put an option on a screen
 * that the question never offered.
 */
export declare function responseProblems(request: JevRequest, body: unknown): string[];
/** Throws with every problem, or returns the response typed. */
export declare function readResponse(request: JevRequest, body: unknown, from?: string): JevResponse;
/**
 * **The option an answer picks — argmax, never a sample.** A choice carries
 * its own argmax; a score's is the most probable level, a tie going to the
 * level nearest the weighted `score`; a noul is yes at 0.5 or more.
 */
export declare function chosenOption(q: JevQuestion, a: JevAnswer): {
    value: string;
    p: number;
    distribution: Record<string, number>;
};
/** mulberry32: small, seedable, and the same on every platform. */
export declare function seeded(seed: number): () => number;
/**
 * **The uniform stub** — judge's first-class stand-in. Its distributions are
 * flat (`1/n` on every option, 0.5 on every yes/no), so they honestly say "no
 * idea"; its pick is a uniform draw, deterministic under the seed and the
 * question's own id, so one request answers the same way every time and two
 * rounds never share a stream. What the tests use, and what runs with no key.
 */
export declare function stubAnswerer(seed?: number): Answerer;
interface JevOptions {
    key: string | undefined;
    fetch?: typeof fetch;
    /** Waits before each retry of a 429 or 529, in ms. */
    backoff?: readonly number[];
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
}
/**
 * **Jev, over HTTP.** `POST /v1/systemone` with the key as a bearer token.
 * A 429 or 529 is retried with backoff (the documented advice); a 401 or 422
 * is a refusal that says what Jev said, in either of its two body shapes. No
 * key is a refusal before any request — never a silent fall back to the stub,
 * which would put random screens on a canvas under Jev's name.
 */
export declare function jevAnswerer(opts: JevOptions): Answerer;
/** Content block accepted in Gemini Decisions `input` (text or inline base64 image). */
export type GeminiDecisionInputBlock = {
    type: "text";
    text: string;
} | {
    type: "image";
    mime_type: string;
    data: string;
};
/** Build the `POST /v1beta/decisions` request payload from a {@link JevRequest} (OS1 ADR 0342). */
export declare function buildGeminiDecisionsBody(request: JevRequest): {
    model: string;
    input: string | readonly GeminiDecisionInputBlock[];
    questions: Record<string, JevQuestion>;
};
/** Normalize Gemini Decisions usage fields (`total_input_tokens` / `total_output_tokens`) into {@link JevResponse}. */
export declare function normalizeGeminiDecisionsResponse(body: unknown): unknown;
/**
 * **Gemini Decisions API, over HTTP** (OS1 ADR 0342).
 *
 * Calls `POST https://generativelanguage.googleapis.com/v1beta/decisions`
 * with `x-goog-api-key`, answering the exact same `noul`, `choice`, and
 * `score` question types as Jev using the existing Gemini key.
 */
export declare function geminiDecisionsAnswerer(opts: JevOptions & {
    url?: string;
}): Answerer;
/** A question file, as the home's judgment route takes it: Jev's request shape, and the canvas it is for. */
type HomeQuestion = JevRequest & {
    canvasId: string;
};
/**
 * **Jev, through the home** — `POST /api/judgment` with the home's key, so
 * the web composes with Jev and never holds a key, and a CLI on a machine
 * with no key of its own composes with its home's. `post` is the surface's
 * own authenticated call (the web's dialog host, the CLI's daemon client);
 * it throws on a refusal, with the refusal's `code` on the error. The answer
 * is checked against the question exactly as Jev's is, and says who answered:
 * the versioned model, via the home.
 */
export declare function homeAnswerer(post: (question: HomeQuestion) => Promise<unknown>, canvasId: string, now?: () => number): Answerer;
/** Did the home refuse because it holds no key — the one refusal a fallback may answer. */
export declare function isNoJudge(error: unknown): boolean;
/**
 * **The home, else the stub — said out loud.** What the CLI answers with
 * when it holds no key: its home's judge, and when the home has none either,
 * the seeded stub, with `onFallback` told once so the person reads which
 * answered. Only the no-judge refusal falls back; any other failure (a
 * refusal of the badge, the judge unreachable) is a failure, never random
 * screens under Jev's name.
 */
export declare function homeOrStub(home: Answerer, stub: Answerer, onFallback: (error: unknown) => void): Answerer;
/** Default Shannon entropy ceiling in bits above which a root decision asks for disambiguation. */
export declare const DEFAULT_ENTROPY_GATE = 1;
/** Default minimum top-option probability below which a root decision asks for disambiguation. */
export declare const DEFAULT_CONFIDENCE_FLOOR = 0.5;
/**
 * Compute the Shannon entropy in bits ($H = -\sum p_i \log_2 p_i$) of a
 * probability distribution. Normalizes positive entries so slight rounding in
 * Jev's returned probabilities does not skew the bit count; returns `0` for
 * empty, all-zero, or single-option distributions.
 */
export declare function entropyBits(probabilities: Record<string, number> | readonly number[]): number;
/** One candidate option surfaced by `gatedChoice`, ordered most likely first. */
export interface GatedChoiceOption {
    /** Option identifier from the question's criteria. */
    value: string;
    /** Probability assigned by the answerer (`0..1`). */
    p: number;
}
/** Options controlling `gatedChoice` disambiguation thresholds and overrides. */
export interface GatedChoiceOptions {
    /** Shannon entropy ceiling in bits (default `DEFAULT_ENTROPY_GATE` = `1.0`). */
    maxEntropyBits?: number;
    /** Minimum top-option probability (default `DEFAULT_CONFIDENCE_FLOOR` = `0.5`). */
    minConfidence?: number;
    /** Maximum number of top candidate options to surface on an ask (default `3`). */
    topK?: number;
    /** Pinned value from `WireSpec.pinned` or `--pin key=value`; bypasses the gate when valid. */
    pinned?: string;
    /** When `true` (`--no-ask`), never pauses for `/ask`; resolves to argmax even when uncertain. */
    noAsk?: boolean;
}
/** The outcome of evaluating a Jev answer through `gatedChoice`. */
export interface GatedChoiceResult {
    /** `"pinned"` when `opts.pinned` matched; `"ask"` when entropy exceeds `maxEntropyBits` or top `p < minConfidence` (unless `noAsk`); otherwise `"confident"`. */
    status: "confident" | "ask" | "pinned";
    /** Chosen or pinned option value. */
    value: string;
    /** Probability of `value` in the answer's distribution. */
    p: number;
    /** Shannon entropy of the answer's distribution in bits. */
    entropy: number;
    /** Top `k` options sorted by descending probability. */
    options: GatedChoiceOption[];
    /** True when the distribution itself was uncertain (`entropy > maxEntropyBits` or `p < minConfidence`). */
    uncertain: boolean;
}
/**
 * Evaluate a Jev answer against an entropy and confidence gate.
 * When `opts.pinned` names a valid option, returns `status: "pinned"` with
 * that option immediately. Otherwise, if `entropy > maxEntropyBits` or
 * `p < minConfidence`, returns `status: "ask"` (or `"confident"` when
 * `opts.noAsk` is true) with the top `topK` options and their probabilities.
 */
export declare function gatedChoice(q: JevQuestion, a: JevAnswer, opts?: GatedChoiceOptions): GatedChoiceResult;
/** Priority lane for `PriorityGate`: `"high"` preempts queued `"normal"` work. */
export type JevPriority = "high" | "normal";
/** Configuration for `PriorityGate`. */
export interface PriorityGateOptions {
    /** Maximum concurrent in-flight calls (default `3`). */
    concurrency?: number;
    /** Alias for `concurrency` (default `3`). */
    maxConcurrent?: number;
    /** Maximum retries on transient `429` or `529` errors (default `3`). */
    maxRetries?: number;
    /** Backoff delays in ms between retries (default `[200, 500, 1000]`). */
    backoffMs?: readonly number[];
    /** Base backoff delay in ms when `backoffMs` is not given. */
    baseDelayMs?: number;
    /** Custom sleep function for deterministic tests. */
    sleep?: (ms: number) => Promise<void>;
}
/**
 * Two-lane (`high` / `normal`) concurrency semaphore and retry wrapper around
 * an `Answerer`. Interactive composer, edit, and `/ask` calls run on the
 * `"high"` lane and always dequeue ahead of queued `"normal"` background work
 * (such as class polish).
 */
export declare class PriorityGate {
    readonly inner: Answerer | undefined;
    readonly concurrency: number;
    readonly maxRetries: number;
    private readonly backoffMs;
    private readonly sleep;
    private active;
    private readonly highQueue;
    private readonly normalQueue;
    constructor(innerOrOpts?: Answerer | PriorityGateOptions, maybeOpts?: PriorityGateOptions);
    /** Number of currently in-flight calls across both lanes. */
    get inFlight(): number;
    /** Number of queued calls waiting for a slot (`high` + `normal`). */
    get pending(): number;
    private acquire;
    private release;
    /** Run an arbitrary async operation through the priority semaphore with transient retry. */
    run<T>(first: JevPriority | (() => Promise<T>), second?: (() => Promise<T>) | JevPriority): Promise<T>;
    /** Answer a `JevRequest` at the given priority (`"high"` by default). */
    answer(request: JevRequest, priority?: JevPriority): Promise<Answered>;
    /** View this gate as a standard `Answerer` bound to the given priority lane. */
    asAnswerer(first?: Answerer | JevPriority, second?: JevPriority): Answerer;
}
/** Minimal JSON Schema subset used for structured text generation (`wire copy --ai`, `wire name`). */
export interface JsonSchema {
    type: "object" | "array" | "string" | "number" | "boolean";
    description?: string;
    properties?: Record<string, JsonSchema>;
    required?: readonly string[];
    items?: JsonSchema;
    minItems?: number;
    maxItems?: number;
    enum?: readonly string[];
    additionalProperties?: boolean | JsonSchema;
}
/**
 * Vendor-neutral structured text generator seam.
 *
 * Implementations:
 * - `stubTextGenerator(seed)`: deterministic offline generator that synthesizes valid JSON conforming to `schema`.
 * - `httpTextGenerator(opts)`: an OpenAI-shaped HTTPS JSON-schema completion (zero SDK dependencies).
 * - `claudeTextGenerator(opts)`: Claude's Messages API with structured outputs (zero SDK dependencies).
 * - `envTextGenerator(opts)`: whichever of the two the environment names (`ISOCAN_TEXT_PROVIDER`, else the key's shape).
 * - `homeTextGenerator(post, canvasId)`: the home's `/api/text`, with the home's key — what the web uses.
 */
export interface TextGenerator {
    readonly name: string;
    generateJson<T = unknown>(prompt: string, schema: JsonSchema): Promise<T>;
}
/** Options for `httpTextGenerator`. */
export interface HttpTextGeneratorOptions {
    apiKey?: string;
    model?: string;
    endpoint?: string;
    fetch?: typeof globalThis.fetch;
    /** The system line, in place of the default "Return only valid JSON…" — a caller with a job of its own (Semantic Zoom's summaries) says what it is. */
    system?: string;
}
/**
 * Deterministic, offline `TextGenerator` that synthesizes schema-valid JSON
 * from the prompt and schema structure without network calls.
 */
export declare function stubTextGenerator(seed?: number): TextGenerator;
/**
 * The model the OpenAI-shaped generator asks when `ISOCAN_TEXT_MODEL` names
 * none: the manifest's `text` row's fallback (`models.ts`) — the other
 * provider's default, for a home whose text key is not Claude's.
 */
export declare const OPENAI_TEXT_MODEL: string;
/**
 * Standard HTTPS JSON-schema `TextGenerator` using `fetch` with zero SDK dependencies.
 * Reads `ISOCAN_TEXT_API_KEY` and `ISOCAN_TEXT_MODEL` when not passed in `opts`.
 */
export declare function httpTextGenerator(opts?: HttpTextGeneratorOptions): TextGenerator;
/** Where Claude answers: the Messages API. `ISOCAN_TEXT_ENDPOINT` overrides it, as it does the OpenAI-shaped one. */
export declare const CLAUDE_MESSAGES_URL = "https://api.anthropic.com/v1/messages";
/**
 * The Claude model a text request names when `ISOCAN_TEXT_MODEL` names none:
 * Claude Opus 5.5, the current default model (the `claude-api` skill's
 * recommendation, 2 Oct 2026). Its cost lever is `CLAUDE_TEXT_EFFORT`, not a
 * smaller model: a screen's labels are short structured copy, which low effort
 * writes well and fast. The id lives in the manifest's `text` row (`models.ts`).
 */
export declare const CLAUDE_TEXT_MODEL: string;
/**
 * How hard Claude thinks before writing a screen's words. Low: the output is a
 * few dozen labels held to a schema, the dialog is waiting on it, and the
 * skill's guidance is `low` for simple, latency-sensitive work (Opus 5.5's
 * own default is `medium`, so it is set explicitly).
 */
export declare const CLAUDE_TEXT_EFFORT = "low";
/**
 * **A picture sent with a prompt** — base64 bytes and their format, as
 * Claude's image blocks take them. Semantic Zoom's summaries that look at
 * pictures (design §11) are the one caller; only Claude's generator takes
 * them.
 */
export interface TextImage {
    mediaType: string;
    data: string;
}
/** Options for `claudeTextGenerator`. */
interface ClaudeTextGeneratorOptions {
    apiKey?: string;
    model?: string;
    endpoint?: string;
    fetch?: typeof globalThis.fetch;
    /**
     * The system line. Absent, the copywriting one every `/wire` caller has
     * always had; Semantic Zoom's summaries pass their own (phase 0 found a
     * summary asked through the default was asked of a copywriter).
     */
    system?: string;
    /**
     * Ask for `fallbacks: "default"` (and its beta). Absent, true — what every
     * existing caller sends. A caller naming a model with no server-side
     * fallback (the cheap tier a summary asks for) turns it off.
     */
    fallbacks?: boolean;
    /** Pictures sent before the prompt, in order, as image blocks in the one user turn. Absent, the turn is the prompt alone, as it always was. */
    images?: readonly TextImage[];
}
/**
 * The schema as Claude's structured outputs accept it: every object closed
 * (`additionalProperties: false` is required), `description` stripped so nested
 * copy schemas stay below Anthropic's grammar-size limit, and array lengths
 * dropped (only `minItems` of 0 or 1 is supported). What is dropped is checked
 * by the caller's own validation (`validateCopyPayload` and its kin), as it is
 * for every generator.
 */
export declare function claudeSchema(schema: JsonSchema): JsonSchema;
/**
 * **Claude, writing to a schema** — the Messages API with structured outputs
 * (`output_config.format`), over `fetch` with no SDK: core is isomorphic and
 * loads in the browser, and the seam it implements is a `fetch` an injected
 * test transport can stand in for. The key travels as `x-api-key` and never
 * appears in an error this throws; a refusal and a truncated answer are
 * errors in words, never half a schema.
 */
export declare function claudeTextGenerator(opts?: ClaudeTextGeneratorOptions): TextGenerator;
/** The text-model vendors core can call. */
export type TextProvider = "anthropic" | "openai";
/**
 * **Which provider a key is for.** `ISOCAN_TEXT_PROVIDER` says so when set
 * (`anthropic` or `openai`); otherwise the key's own shape decides — an
 * Anthropic key starts `sk-ant-` — and anything else is the OpenAI-shaped
 * endpoint, which is what `ISOCAN_TEXT_API_KEY` meant before Claude was a
 * choice, so no existing setup changes meaning.
 */
export declare function textProvider(apiKey?: string | undefined, named?: string | undefined): TextProvider;
/** Options for `envTextGenerator`: each overrides the environment. */
interface EnvTextGeneratorOptions {
    apiKey?: string;
    model?: string;
    provider?: TextProvider;
    fetch?: typeof globalThis.fetch;
    /** The system line, for either provider; absent, each provider's default. */
    system?: string;
    /** Claude's `fallbacks: "default"`; absent, on, as it always was. */
    fallbacks?: boolean;
    /** Pictures sent with the prompt — Claude's only; asking the OpenAI-shaped endpoint with any throws, rather than dropping them unsaid. */
    images?: readonly TextImage[];
}
/**
 * The text generator the environment names — the CLI's with a key of its own,
 * and the home's behind `/api/text`. Core is isomorphic, so this reads only
 * the environment; on a machine with stored keys (`~/.isocan/keys.json`) the
 * node-side callers resolve the key first (`@isocan/core/keystore`'s
 * `resolveTextKey`) and pass `apiKey`, `provider` and `model` in.
 */
export declare function envTextGenerator(opts?: EnvTextGeneratorOptions): TextGenerator;
/**
 * **Words, through the home** — `POST /api/text` with the home's key, so the
 * web writes copy with a real model and never holds a key. `post` is the
 * surface's own authenticated call (the dialog host's `generate`); it throws
 * on a refusal, with the refusal's `code` on the error. Says who wrote the
 * words: the model the home named, via the home.
 */
export declare function homeTextGenerator(post: (request: TextRequest) => Promise<unknown>, canvasId: string): TextGenerator;
/** The home's text route's refusal when it holds no text-model key (`text.ts` re-exports it with the route's other codes). */
export declare const TEXT_UNAVAILABLE = "text-unavailable";
/**
 * **The home, else placeholder words — said out loud.** `homeOrStub`'s twin
 * for words: the home's text model, and when the home has none (only that
 * refusal; any other failure is a failure), the given stub, with `onFallback`
 * told once. The stub's `name` is what the person reads, so name it as what
 * it is.
 */
export declare function homeTextOrStub(home: TextGenerator, stub: TextGenerator, onFallback: (error: unknown) => void): TextGenerator;
export {};
