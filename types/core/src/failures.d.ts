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
 * **Plain-language failures** (Open Stitch Phase 2A, OS1 ADR 0017).
 *
 * One pure function turns any typed or untyped failure — precondition conflict,
 * provider rate limit, auth error, timeout, validation refusal — into the same
 * `{ headline, why, next, actions, retryable }` shape for CLI stderr, job
 * cards, and the context graph so people and agents talk about a failure in
 * the same words. Raw API keys and bearer tokens are always scrubbed.
 */
/** One concrete recovery action offered beside a failure. */
interface FailureAction {
    /** Machine-readable identifier (`retry`, `reread`, `keys`, `switch-model`). */
    id: string;
    /** Short human label for a button or bullet. */
    label: string;
    /** Optional CLI command that performs the recovery action. */
    command?: string;
}
/** Input fields accepted by {@link describeFailure}. */
interface FailureInput {
    /** Semantic failure category (e.g. `precondition-conflict`, `rate-limit`, `auth`, `timeout`). */
    kind?: string | undefined;
    /** Wire or domain error code (e.g. `edit-conflict`, `unknown-item`, `429`). */
    code?: string | undefined;
    /** HTTP status code, when the failure came over HTTP. */
    status?: number | undefined;
    /** Raw error message; always scrubbed of secrets before surfacing. */
    message?: string | undefined;
    /** Optional model identifier for generation/provider errors. */
    model?: string | undefined;
    /** Optional provider name (e.g. `gemini`, `openai`, `anthropic`). */
    provider?: string | undefined;
}
/** Shared plain-language failure object rendered by CLI, jobs, and context graph. */
export interface PlainFailure {
    /** Short title naming what failed (e.g. `Edit conflict`, `Gemini rate limit`). */
    headline: string;
    /** Plain-English explanation of why it failed, free of raw secrets. */
    why: string;
    /** Concrete next step a person or agent should take. */
    next: string;
    /** Actionable recovery options. */
    actions: FailureAction[];
    /** Whether retrying the same or refreshed request is reasonable. */
    retryable: boolean;
}
/** Scrub raw API keys, bearer tokens, and credential query values from text. */
export declare function scrubSecrets(text: string): string;
/**
 * Sanitize untrusted display text (workstation paths, hosts, status lines):
 * strips Unicode control (`\p{Cc}`) and format/bidi/zero-width (`\p{Cf}`)
 * characters, collapses whitespace, and slices by code points so surrogate
 * pairs are never split (OS1 ADR 0330).
 */
export declare function cleanDisplayLine(raw: string | null | undefined, maxCodePoints?: number): string;
/** Guard against prototype-pollution keys when merging untrusted property maps. */
export declare function isSafeObjectKey(key: string): boolean;
/** Own-property lookup on plain dictionaries keyed by untrusted strings (OS1 `e993c21d`). */
export declare function ownGet<T>(record: Readonly<Record<string, T>>, key: string): T | undefined;
/** Synchronous retry attempt mark visible to fetch wrappers/telemetry (OS1 `e3f0d21a`, `a77f1e81`). */
interface RetryAttemptMark {
    attempt: number;
    retriesLeft: number;
    signal?: AbortSignal | null | undefined;
}
/**
 * Invoke `fn` with `mark` visible to {@link peekRetryAttempt} synchronously
 * upon entry (before the first `await`), without mutating caller `RequestInit`.
 */
export declare function runWithRetryMark<T>(mark: RetryAttemptMark, fn: () => T): T;
/** Current retry attempt mark for a fetch call being entered right now, else `null`. */
export declare function peekRetryAttempt(): RetryAttemptMark | null;
/**
 * True when a retrying fetch wrapper will attempt another try after this
 * outcome, so telemetry should log a warning rather than a final API error.
 * Aborted requests are never retried, so their network `TypeError` is final
 * and must be recorded (OS1 `a77f1e81`).
 */
export declare function willRetryAfter(mark: RetryAttemptMark | null, outcome: {
    status?: number;
    error?: unknown;
}): boolean;
/**
 * Translate a typed or untyped failure into one plain-language object shared
 * across CLI stderr, job error metadata, and the context graph.
 */
export declare function describeFailure(input: FailureInput): PlainFailure;
/** One-line failure annotation embedded inside the context graph. */
export declare function formatFailureForGraph(failure: PlainFailure): string;
/** Input for `describeGcertStatus` classifying corp-auth expiry and offline recovery state. */
export interface GcertStatusInput {
    /** Seconds remaining on the current LOAS/CorpSSH cert, or `null`/`undefined` when unknown. */
    readonly remainingSec?: number | null;
    /** True when the 1P/corp home or bridge is currently unreachable. */
    readonly offline?: boolean;
    /** True when the workstation was previously paired/connected (shows recovery steps even when `remainingSec` is unknown). */
    readonly previouslyConnected?: boolean;
}
/** Classified corp-auth (`gcert`) health returned by `describeGcertStatus`. */
interface GcertStatus {
    readonly level: "ok" | "expiring" | "offline";
    readonly headline: string;
    readonly detail: string;
    readonly command: string;
    readonly remainingSec?: number;
}
/**
 * Classify corp-auth (`gcert`) health for proactive `<2h` expiry warnings and
 * clickable offline recovery popovers (OS1 ADR 0323 amendment `fa11a206`, `8256659e`).
 */
export declare function describeGcertStatus(input: GcertStatusInput): GcertStatus;
/** Multi-line human-readable rendering for CLI stderr. */
export declare function formatFailureForCli(failure: PlainFailure): string;
/** Transport failure (`critic_unavailable`) vs malformed model answer (`critic_invalid_output`). */
export type CriticErrorKind = "critic_unavailable" | "critic_invalid_output";
/**
 * Distinguish Critic transport failures from parseable-but-invalid answers (OS1 ADR 0340).
 * When no rung answered (timeout, abort, 429/5xx, network), returns `critic_unavailable`
 * so cleanly finished work can degrade to `Done, not reviewed` instead of failing.
 */
export declare function classifyCriticError(opts: {
    answeredCount: number;
    parseFailed?: boolean;
}): CriticErrorKind;
/** Consecutive transport failures before a run's Critic circuit breaker opens. */
export declare const CRITIC_BREAKER_THRESHOLD = 2;
/** Send one real half-open probe every Nth skipped step while the breaker is open. */
export declare const CRITIC_BREAKER_PROBE_INTERVAL = 3;
/** Per-run Critic circuit breaker state (never crosses runs; OS1 ADR 0340). */
export interface CriticBreakerState {
    readonly consecutiveTransportFailures: number;
    readonly open: boolean;
    readonly skippedSinceProbe: number;
}
/** Fresh closed Critic circuit breaker for a new run. */
export declare function createCriticBreaker(): CriticBreakerState;
/**
 * Whether this step should call the real Critic (closed breaker, or half-open probe
 * on every 3rd skipped step) vs short-circuit to `critic_unavailable`.
 */
export declare function shouldCallCritic(state: CriticBreakerState): boolean;
/** Record a transport failure; opens the breaker after 2 consecutive failures. */
export declare function recordCriticTransportFailure(state: CriticBreakerState): CriticBreakerState;
/** Record any answer from the Critic (parseable or not), closing the breaker immediately. */
export declare function recordCriticAnswer(): CriticBreakerState;
/** Record a step that skipped the Critic while open; advances the half-open probe counter. */
export declare function recordCriticSkippedStep(state: CriticBreakerState): CriticBreakerState;
/** Human-facing step labels distinguishing never-tried from unverified finishes (OS1 ADR 0340). */
export type GoalStepLabel = "Not attempted" | "Running" | "Done" | "Done, not reviewed" | "Failed" | "Stopped" | "Cancelled" | "Timed out";
/** Map raw step status + unverified flag + optional goal terminal status to {@link GoalStepLabel}. */
export declare function goalStepLabel(status: string, opts?: {
    unverified?: boolean;
    goalStatus?: string;
}): GoalStepLabel;
export {};
