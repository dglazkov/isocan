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

const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  // Provider key prefixes (Anthropic, OpenAI, Google API keys, GitHub/Slack/etc.)
  /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{12,}\b/g,
  /\bAIza[0-9A-Za-z_-]{16,}\b/g,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/g,
  // Bearer / authorization tokens
  /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi,
  // Query or key=value secret assignments
  /(\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|secret|password|token)\s*[:=]\s*["']?)[^\s"'&,;}{]+/gi,
];

/** Scrub raw API keys, bearer tokens, and credential query values from text. */
export function scrubSecrets(text: string): string {
  let clean = text;
  clean = clean.replace(SECRET_PATTERNS[0]!, "[redacted]");
  clean = clean.replace(SECRET_PATTERNS[1]!, "[redacted]");
  clean = clean.replace(SECRET_PATTERNS[2]!, "[redacted]");
  clean = clean.replace(SECRET_PATTERNS[3]!, "[redacted]");
  clean = clean.replace(SECRET_PATTERNS[4]!, "Bearer [redacted]");
  clean = clean.replace(SECRET_PATTERNS[5]!, "$1[redacted]");
  return clean.trim();
}

/**
 * Sanitize untrusted display text (workstation paths, hosts, status lines):
 * strips Unicode control (`\p{Cc}`) and format/bidi/zero-width (`\p{Cf}`)
 * characters, collapses whitespace, and slices by code points so surrogate
 * pairs are never split (OS1 ADR 0330).
 */
export function cleanDisplayLine(raw: string | null | undefined, maxCodePoints = 160): string {
  if (!raw) return "";
  const cleaned = scrubSecrets(raw)
    .replace(/[\p{Cc}\p{Cf}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  const limit = Math.max(1, Math.floor(maxCodePoints));
  const points = Array.from(cleaned);
  if (points.length <= limit) return cleaned;
  return `${points.slice(0, Math.max(1, limit - 1)).join("")}…`;
}

const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Guard against prototype-pollution keys when merging untrusted property maps. */
export function isSafeObjectKey(key: string): boolean {
  return !UNSAFE_OBJECT_KEYS.has(key);
}

/** Own-property lookup on plain dictionaries keyed by untrusted strings (OS1 `e993c21d`). */
export function ownGet<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

/** Synchronous retry attempt mark visible to fetch wrappers/telemetry (OS1 `e3f0d21a`, `a77f1e81`). */
interface RetryAttemptMark {
  attempt: number;
  retriesLeft: number;
  signal?: AbortSignal | null | undefined;
}

let activeRetryAttempt: RetryAttemptMark | null = null;

/**
 * Invoke `fn` with `mark` visible to {@link peekRetryAttempt} synchronously
 * upon entry (before the first `await`), without mutating caller `RequestInit`.
 */
export function runWithRetryMark<T>(mark: RetryAttemptMark, fn: () => T): T {
  const prev = activeRetryAttempt;
  activeRetryAttempt = mark;
  try {
    return fn();
  } finally {
    activeRetryAttempt = prev;
  }
}

/** Current retry attempt mark for a fetch call being entered right now, else `null`. */
export function peekRetryAttempt(): RetryAttemptMark | null {
  return activeRetryAttempt;
}

/** True for transient gateway HTTP statuses that bounded retries may recover. */
function isTransientGatewayStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

/**
 * True when a retrying fetch wrapper will attempt another try after this
 * outcome, so telemetry should log a warning rather than a final API error.
 * Aborted requests are never retried, so their network `TypeError` is final
 * and must be recorded (OS1 `a77f1e81`).
 */
export function willRetryAfter(
  mark: RetryAttemptMark | null,
  outcome: { status?: number; error?: unknown },
): boolean {
  if (!mark || mark.retriesLeft <= 0) return false;
  if (outcome.status !== undefined) return isTransientGatewayStatus(outcome.status);
  return outcome.error instanceof TypeError && !mark.signal?.aborted;
}

function subjectLabel(input: FailureInput): string {
  const parts = [input.provider, input.model].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(" / ") : "Request";
}

function cleanedMessage(raw: string | undefined): string {
  if (!raw) return "";
  const scrubbed = scrubSecrets(raw).replace(/\s+/g, " ").trim();
  return scrubbed.length > 240 ? `${scrubbed.slice(0, 237)}…` : scrubbed;
}

/**
 * Translate a typed or untyped failure into one plain-language object shared
 * across CLI stderr, job error metadata, and the context graph.
 */
export function describeFailure(input: FailureInput): PlainFailure {
  const kind = (input.kind ?? "").trim().toLowerCase();
  const code = (input.code ?? "").trim().toLowerCase();
  const status = input.status;
  const detail = cleanedMessage(input.message);
  const subject = subjectLabel(input);

  // 1. Precondition / concurrent edit conflict
  if (
    kind === "precondition-conflict" ||
    kind === "conflict" ||
    code === "precondition-conflict" ||
    code === "edit-conflict" ||
    code === "writer-fenced" ||
    status === 409
  ) {
    return {
      headline: "Edit conflict",
      why: detail || "The item changed after you last read it, so nothing was overwritten.",
      next: "Re-read the latest version of the item and re-apply your edit against it.",
      actions: [
        { id: "reread", label: "Re-read item", command: "isocan get <item>" },
        { id: "versions", label: "Check versions", command: "isocan versions <item>" },
      ],
      retryable: true,
    };
  }

  // 2. Rate limit / quota exhaustion
  if (
    kind === "rate-limit" ||
    kind === "quota" ||
    code === "rate-limit" ||
    code === "rate_limit_exceeded" ||
    code === "resource_exhausted" ||
    status === 429 ||
    /\brate[\s_-]?limit|\btoo many requests|\bquota\b/i.test(detail)
  ) {
    return {
      headline: `${subject} hit a rate limit`,
      why: detail || `${subject} temporarily rejected requests because the quota or rate limit was reached.`,
      next: "Wait a moment and retry, or switch to another model.",
      actions: [
        { id: "retry", label: "Retry" },
        { id: "switch-model", label: "Try another model", command: "isocan models" },
      ],
      retryable: true,
    };
  }

  // 2b. Corp SSO / gcert expiry (OS1 ADR 0323 D6: paused_auth)
  if (
    kind === "paused_auth" ||
    code === "paused_auth" ||
    /\bgcert\b|corp\s*sso|corpssh|sso cookie/i.test(detail)
  ) {
    return {
      headline: "Corp authentication expired (paused)",
      why: detail || "Your CorpSSO cookie or CorpSSH certificate expired, so 1P work is paused rather than failing silently.",
      next: "Run `gcert` to refresh your credentials, then resume.",
      actions: [{ id: "gcert", label: "Refresh corp auth", command: "gcert" }],
      retryable: true,
    };
  }

  // 3. Missing key / auth / admission refusal
  if (
    kind === "auth" ||
    kind === "missing-key" ||
    kind === "permission" ||
    code === "unauthorized" ||
    code === "forbidden" ||
    code === "not-admitted" ||
    code === "missing-key" ||
    code === "invalid-key" ||
    status === 401 ||
    status === 403 ||
    /\bunauthorized\b|\binvalid api key\b|\bapi key\b|\bpermission denied\b/i.test(detail)
  ) {
    const providerHint = input.provider ? ` for ${input.provider}` : "";
    return {
      headline: status === 403 ? "Access refused" : `Authentication failed${providerHint}`,
      why: detail || `Credentials${providerHint} were missing, expired, or rejected.`,
      next: status === 403
        ? "Check that your badge or account has edit access on this canvas."
        : `Configure a valid key${providerHint} and retry.`,
      actions: status === 403
        ? [{ id: "who", label: "Check identity", command: "isocan whoami" }]
        : [{ id: "keys", label: "Configure API key", command: "isocan keys --mine" }],
      retryable: false,
    };
  }

  // 4. Timeout / cancellation
  if (
    kind === "timeout" ||
    kind === "aborted" ||
    code === "timeout" ||
    code === "aborted" ||
    status === 408 ||
    status === 504 ||
    /\btimed?\s*out\b|\bdeadline exceeded\b/i.test(detail)
  ) {
    return {
      headline: `${subject} timed out`,
      why: detail || `${subject} did not finish within the allowed time window.`,
      next: "Retry the operation, or check whether the daemon or provider is slow.",
      actions: [{ id: "retry", label: "Retry" }],
      retryable: true,
    };
  }

  // 5. Missing target (item, canvas, thread, session)
  if (
    kind === "not-found" ||
    code === "unknown-item" ||
    code === "unknown-canvas" ||
    code === "unknown-thread" ||
    code === "unknown-session" ||
    status === 404
  ) {
    return {
      headline: "Target not found",
      why: detail || "The referenced item, thread, or canvas does not exist or was moved to the trash.",
      next: "Refresh the canvas listing to verify the current ids.",
      actions: [{ id: "ls", label: "List canvas items", command: "isocan ls" }],
      retryable: false,
    };
  }

  // 6a. Sticky MCP transport disconnect (OS1 ADR 0332 / 40c15044)
  if (
    kind === "mcp-disconnected" ||
    code === "mcp-disconnected" ||
    /\bmcp\b.*\b(disconnected|connection closed|closed)\b/i.test(detail)
  ) {
    return {
      headline: "Canvas MCP connection lost",
      why: detail || "The MCP client connection to the canvas server closed.",
      next: "Stop canvas work for this turn and tell the user; reconnecting or restarting the host MCP session is required.",
      actions: [{ id: "status", label: "Check daemon status", command: "isocan status" }],
      retryable: false,
    };
  }

  // 6. Upstream / transient server failure
  if (
    kind === "unavailable" ||
    kind === "network" ||
    code === "unavailable" ||
    (status !== undefined && status >= 500) ||
    /\beconnrefused\b|\bfetch failed\b|\bservice unavailable\b/i.test(detail)
  ) {
    return {
      headline: `${subject} is temporarily unavailable`,
      why: detail || `${subject} returned a server or network error.`,
      next: "Retry shortly; if this persists, verify the daemon or provider status.",
      actions: [
        { id: "retry", label: "Retry" },
        { id: "status", label: "Check daemon status", command: "isocan status" },
      ],
      retryable: true,
    };
  }

  // 7. Validation / malformed request
  if (kind === "validation" || code === "bad-op" || code === "bad-request" || status === 400) {
    return {
      headline: "Invalid request",
      why: detail || "The operation arguments failed validation.",
      next: "Adjust the arguments and try again.",
      actions: [],
      retryable: false,
    };
  }

  // 8. Generic fallback
  return {
    headline: input.model || input.provider ? `${subject} failed` : "Operation failed",
    why: detail || "An unexpected error prevented the operation from completing.",
    next: "Inspect the error details and retry if the problem is transient.",
    actions: [{ id: "retry", label: "Retry" }],
    retryable: true,
  };
}

/** One-line failure annotation embedded inside the context graph. */
export function formatFailureForGraph(failure: PlainFailure): string {
  return `(FAILED: ${failure.headline} — ${failure.why})`;
}

/** Proactive warning threshold (seconds) before `gcert` expires (OS1 ADR 0323 amendment `fa11a206`). */
const GCERT_WARN_THRESHOLD_SEC = 2 * 60 * 60;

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
export function describeGcertStatus(input: GcertStatusInput): GcertStatus {
  const remaining =
    typeof input.remainingSec === "number" && Number.isFinite(input.remainingSec)
      ? Math.max(0, Math.floor(input.remainingSec))
      : null;

  if (input.offline && (input.previouslyConnected || remaining === 0)) {
    return {
      level: "offline",
      headline: "Corp connection offline",
      detail:
        remaining === 0
          ? "Your corp certificate expired. Refresh credentials, then re-check the connection."
          : "Could not reach your corp home or bridge — your certificate may have expired.",
      command: "gcert",
      ...(remaining !== null ? { remainingSec: remaining } : {}),
    };
  }

  if (remaining !== null && remaining <= 0) {
    return {
      level: "offline",
      headline: "Corp auth expired",
      detail: "Your corp certificate has expired. Run `gcert` to refresh credentials.",
      command: "gcert",
      remainingSec: 0,
    };
  }

  if (remaining !== null && remaining < GCERT_WARN_THRESHOLD_SEC) {
    const mins = Math.max(1, Math.ceil(remaining / 60));
    const label = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
    return {
      level: "expiring",
      headline: `Corp auth expires in ${label}`,
      detail: "Refresh your corp certificate soon so live work does not pause mid-turn.",
      command: "gcert",
      remainingSec: remaining,
    };
  }

  return {
    level: "ok",
    headline: "Corp auth active",
    detail: "Credentials are valid.",
    command: "gcert",
    ...(remaining !== null ? { remainingSec: remaining } : {}),
  };
}

/** Multi-line human-readable rendering for CLI stderr. */
export function formatFailureForCli(failure: PlainFailure): string {
  const lines = [`error: ${failure.headline} — ${failure.why}`, `  next: ${failure.next}`];
  for (const action of failure.actions) {
    if (action.command) lines.push(`  try:  ${action.command} (${action.label})`);
  }
  return lines.join("\n");
}

// ---------- Critic failure split, per-run breaker & goal step labels (OS1 ADR 0340)

/** Transport failure (`critic_unavailable`) vs malformed model answer (`critic_invalid_output`). */
export type CriticErrorKind = "critic_unavailable" | "critic_invalid_output";

/**
 * Distinguish Critic transport failures from parseable-but-invalid answers (OS1 ADR 0340).
 * When no rung answered (timeout, abort, 429/5xx, network), returns `critic_unavailable`
 * so cleanly finished work can degrade to `Done, not reviewed` instead of failing.
 */
export function classifyCriticError(opts: {
  answeredCount: number;
  parseFailed?: boolean;
}): CriticErrorKind {
  if (opts.answeredCount > 0 && opts.parseFailed !== false) return "critic_invalid_output";
  return "critic_unavailable";
}

/** Consecutive transport failures before a run's Critic circuit breaker opens. */
export const CRITIC_BREAKER_THRESHOLD = 2;
/** Send one real half-open probe every Nth skipped step while the breaker is open. */
export const CRITIC_BREAKER_PROBE_INTERVAL = 3;

/** Per-run Critic circuit breaker state (never crosses runs; OS1 ADR 0340). */
export interface CriticBreakerState {
  readonly consecutiveTransportFailures: number;
  readonly open: boolean;
  readonly skippedSinceProbe: number;
}

/** Fresh closed Critic circuit breaker for a new run. */
export function createCriticBreaker(): CriticBreakerState {
  return { consecutiveTransportFailures: 0, open: false, skippedSinceProbe: 0 };
}

/**
 * Whether this step should call the real Critic (closed breaker, or half-open probe
 * on every 3rd skipped step) vs short-circuit to `critic_unavailable`.
 */
export function shouldCallCritic(state: CriticBreakerState): boolean {
  if (!state.open) return true;
  return state.skippedSinceProbe >= CRITIC_BREAKER_PROBE_INTERVAL - 1;
}

/** Record a transport failure; opens the breaker after 2 consecutive failures. */
export function recordCriticTransportFailure(state: CriticBreakerState): CriticBreakerState {
  const failures = state.consecutiveTransportFailures + 1;
  return {
    consecutiveTransportFailures: failures,
    open: state.open || failures >= CRITIC_BREAKER_THRESHOLD,
    skippedSinceProbe: 0,
  };
}

/** Record any answer from the Critic (parseable or not), closing the breaker immediately. */
export function recordCriticAnswer(): CriticBreakerState {
  return createCriticBreaker();
}

/** Record a step that skipped the Critic while open; advances the half-open probe counter. */
export function recordCriticSkippedStep(state: CriticBreakerState): CriticBreakerState {
  if (!state.open) return state;
  return { ...state, skippedSinceProbe: state.skippedSinceProbe + 1 };
}

/** Human-facing step labels distinguishing never-tried from unverified finishes (OS1 ADR 0340). */
export type GoalStepLabel =
  | "Not attempted"
  | "Running"
  | "Done"
  | "Done, not reviewed"
  | "Failed"
  | "Stopped"
  | "Cancelled"
  | "Timed out";

/** Map raw step status + unverified flag + optional goal terminal status to {@link GoalStepLabel}. */
export function goalStepLabel(
  status: string,
  opts: { unverified?: boolean; goalStatus?: string } = {},
): GoalStepLabel {
  const s = status.toLowerCase();
  if (s === "running" || s === "in_progress") return "Running";
  if (s === "done" || s === "passed" || s === "completed") {
    return opts.unverified ? "Done, not reviewed" : "Done";
  }
  if (s === "stopped") return "Stopped";
  if (s === "cancelled" || s === "canceled") return "Cancelled";
  if (s === "timed_out" || s === "timeout") return "Timed out";
  if (s === "failed" || s === "error") return "Failed";
  if (opts.goalStatus?.toLowerCase() === "stopped") return "Stopped";
  return "Not attempted";
}

/**
 * Scrub secrets and clamp a persisted or surfaced `lastError` string to a safe
 * display length (OS1 `a06fce98`).
 */
export function clampLastError(raw: unknown, maxCodePoints = 240): string {
  if (raw instanceof Error) return cleanDisplayLine(raw.message, maxCodePoints);
  if (typeof raw === "string") return cleanDisplayLine(raw, maxCodePoints);
  return "";
}
