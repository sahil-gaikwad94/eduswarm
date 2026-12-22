/**
 * Resilient per-(provider, modelClass) LLM routing primitives.
 *
 * Built on cockatiel v4:
 *  - ConsecutiveBreaker(3) + circuitBreaker(..., { halfOpenAfter: 45_000 })
 *    per `${provider.id}:${modelClass}` route so one dead model class never
 *    disables healthy siblings or another provider.
 *  - HTTP 429 is terminal for the provider call: Retry-After (seconds or
 *    HTTP-date, clamped 30s..1h, default 120s) marks `rateLimitedUntil` and
 *    routing moves straight to the next provider.
 *  - HTTP 5xx / network / timeout failures count toward the breaker.
 *  - HTTP 400/404/422 and empty/malformed 200 replies are harmless misses:
 *    they fall through without poisoning the circuit.
 *  - `interactive_fast` providers are protected from structured calls and
 *    skipped when their reported remaining request quota is <= 10.
 *  - Breaker state is persisted to Redis only on state transitions
 *    (onBreak/onHalfOpen/onReset), never per request, and hydrated via
 *    cockatiel's `initialState`.
 *
 * No model IDs, provider URLs or keys are defined here; all provider config
 * comes from environment-backed configuration in llm.ts.
 */
import {
  CircuitState,
  ConsecutiveBreaker,
  TimeoutStrategy,
  circuitBreaker,
  handleWhen,
  timeout,
  type IDefaultPolicyContext,
  type IPolicy,
} from 'cockatiel';

export type ProviderRole = 'interactive_fast' | 'workhorse' | 'overflow';
export type ModelClass = 'fast' | 'strong' | 'structured';
export type BreakerState = 'closed' | 'open' | 'half-open';

export type ProviderConfig = {
  id: string;
  baseUrl: string;
  apiKey: string;
  fastModel: string;
  strongModel: string;
  role: ProviderRole;
  maxTimeoutMs: number;
};

export type RouteBudgets = {
  providerMs: number;
  chainMs: number;
};

export const MODEL_CLASSES: readonly ModelClass[] = ['fast', 'strong', 'structured'] as const;

/** Wall-clock budgets from Phase 2A §2.2 (per provider · whole chain). */
export const ROUTE_BUDGETS: Record<ModelClass, RouteBudgets> = {
  fast: { providerMs: 12_000, chainMs: 30_000 },
  strong: { providerMs: 45_000, chainMs: 120_000 },
  structured: { providerMs: 45_000, chainMs: 120_000 },
};

export const BREAKER_FAILURE_THRESHOLD = 3;
export const BREAKER_HALF_OPEN_AFTER_MS = 45_000;

export const RATE_LIMIT_DEFAULT_MS = 120_000;
export const RATE_LIMIT_MIN_MS = 30_000;
export const RATE_LIMIT_MAX_MS = 3_600_000;

/** Reserve the last 10 requests of an interactive_fast quota for live chat. */
export const INTERACTIVE_FAST_RESERVE = 10;

export type BreakerSnapshot = {
  providerId: string;
  modelClass: ModelClass;
  key: string;
  state: BreakerState;
  rateLimitedUntil: number;
  remainingRequests: number | null;
  lastError: string | null;
};

export type RouterProviderHealth = {
  id: string;
  role: ProviderRole;
  state: BreakerState;
  remainingRequests: number | null;
};

export type RouterHealthSnapshot = {
  providerPoolConfigured: boolean;
  providerCount: number;
  healthyCount: number;
  openCircuits: number;
  providers: RouterProviderHealth[];
};

export type RouteResponseMeta = {
  remainingRequests?: number | null;
};

export type RouteContext = {
  /** Combined caller, overall-chain and per-provider timeout signal. */
  signal: AbortSignal;
  reportResponseMeta: (meta: RouteResponseMeta) => void;
};

export type RouteRunOptions<T = unknown> = {
  /** Caller cancellation (disconnect / turn abort). */
  signal?: AbortSignal;
  /** Overall chain deadline signal. */
  chainSignal?: AbortSignal;
  /** Optional tighter per-provider timeout (still capped by ROUTE_BUDGETS). */
  timeoutMs?: number;
  /** Optional final-result validator; invalid replies are treated as misses. */
  validate?: (value: T) => boolean;
  /** Whether JSON/structured output was requested (used by validators/tests). */
  json?: boolean;
};

export type BreakerPersistence = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
};

export type RedisLikePersistence = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
};

export function breakerRedisKey(key: string): string {
  return `llm:breaker:${key}`;
}

/** Adapt a node-redis / Upstash-like client to breaker persistence. */
export function createBreakerPersistence(client: RedisLikePersistence): BreakerPersistence {
  return {
    get: async (key) => {
      try { return await client.get(key); } catch { return null; }
    },
    set: async (key, value) => {
      try { return await client.set(key, value); } catch { return null; }
    },
  };
}

/** Clamp + parse a Retry-After header (delta seconds or HTTP-date). */
export function parseRetryAfterMs(value: unknown, now: number = Date.now()): number {
  const clamp = (ms: number) => Math.min(RATE_LIMIT_MAX_MS, Math.max(RATE_LIMIT_MIN_MS, Math.round(ms)));
  if (value === null || value === undefined) return RATE_LIMIT_DEFAULT_MS;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? clamp(value * 1_000) : RATE_LIMIT_DEFAULT_MS;
  }
  const raw = String(value).trim();
  if (!raw) return RATE_LIMIT_DEFAULT_MS;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    const seconds = Number(raw);
    return Number.isFinite(seconds) ? clamp(seconds * 1_000) : RATE_LIMIT_DEFAULT_MS;
  }
  const date = Date.parse(raw);
  if (!Number.isNaN(date)) return clamp(date - now);
  return RATE_LIMIT_DEFAULT_MS;
}

/** Derive the model class requested by llm.ts options. */
export function modelClassFor(options: { json?: boolean; tier?: string } = {}): ModelClass {
  if (options.json) return 'structured';
  if (options.tier === 'fast') return 'fast';
  return 'strong';
}

/**
 * Router-side response validator for non-streaming replies.
 * Rejects empty/whitespace replies, obvious HTML error pages and malformed
 * JSON when the caller requested JSON and the model actually emitted JSON.
 * Plain text returned to a JSON-mode legacy caller stays accepted so the
 * existing BYO fallback remains byte-compatible.
 */
export function validateResponseText(text: unknown, options: { json?: boolean } = {}): boolean {
  if (typeof text !== 'string') return false;
  const clean = text.trim();
  if (!clean) return false;
  if (/^<(?:!doctype|html|head|body)\b/i.test(clean)) return false;
  if (clean.length > 4_000_000) return false;
  if (options.json && (clean.startsWith('{') || clean.startsWith('['))) {
    try { JSON.parse(clean); } catch { return false; }
  }
  return true;
}

export class RouterSkippedError extends Error {
  readonly reason: 'rate_limited' | 'low_quota' | 'structured_disabled' | 'circuit_open' | 'budget';
  readonly retryAfterMs: number | null;
  override readonly cause: unknown;

  constructor(
    reason: 'rate_limited' | 'low_quota' | 'structured_disabled' | 'circuit_open' | 'budget',
    message: string,
    cause?: unknown,
    retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'RouterSkippedError';
    this.reason = reason;
    this.cause = cause;
    this.retryAfterMs = retryAfterMs;
  }
}

export class RouteTransientError extends Error {
  readonly status: number | null;
  override readonly cause: unknown;

  constructor(message: string, status: number | null = null, cause?: unknown) {
    super(message);
    this.name = 'RouteTransientError';
    this.status = status;
    this.cause = cause;
  }
}

export class RouteMissError extends Error {
  override readonly cause: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'RouteMissError';
    this.cause = cause;
  }
}

export class RouteAbortedError extends Error {
  override readonly cause: unknown;

  constructor(message = 'request aborted', cause?: unknown) {
    super(message);
    this.name = 'RouteAbortedError';
    this.cause = cause;
  }
}

type BreakerEntry = {
  providerId: string;
  modelClass: ModelClass;
  key: string;
  policy: ReturnType<typeof circuitBreaker>;
  rateLimitedUntil: number;
  remainingRequests: number | null;
  lastError: string | null;
  state: BreakerState;
};

type ProviderMeta = {
  rateLimitedUntil: number;
  remainingRequests: number | null;
};

export type LlmRouterOptions = {
  providers: ProviderConfig[];
  /** Injection seam for tests / production Redis adapter. */
  persistence?: BreakerPersistence | null;
  /** Alias for persistence. */
  redis?: BreakerPersistence | null;
  now?: () => number;
};

type QueueItem<T> = { kind: 'chunk'; value: T } | { kind: 'end' } | { kind: 'error'; error: unknown };

function stateName(state: CircuitState): BreakerState {
  if (state === CircuitState.Open || state === CircuitState.Isolated) return 'open';
  if (state === CircuitState.HalfOpen) return 'half-open';
  return 'closed';
}

function combineSignals(signals: Array<AbortSignal | undefined>): AbortSignal {
  const active = signals.filter((signal): signal is AbortSignal => Boolean(signal));
  if (!active.length) return new AbortController().signal;
  if (active.length === 1) return active[0];
  return AbortSignal.any(active);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return String(error.message || error.name || 'provider failure').slice(0, 240);
  return String(error ?? 'provider failure').slice(0, 240);
}

function errorStatus(error: unknown): number | null {
  const value = Number((error as any)?.status);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function errorKind(error: unknown): string {
  return String((error as any)?.kind || '').toLowerCase();
}

function isTaskCancelledError(error: unknown): boolean {
  return Boolean((error as any)?.isTaskCancelledError || (error as any)?.name === 'TaskCancelledError');
}

function isBrokenCircuitError(error: unknown): boolean {
  return Boolean((error as any)?.isBrokenCircuitError || (error as any)?.name === 'BrokenCircuitError');
}

function isRateLimitError(error: unknown): boolean {
  return errorStatus(error) === 429 || errorKind(error).startsWith('rate_limited');
}

function isTransientFailure(error: unknown): boolean {
  if (error instanceof RouteTransientError) return true;
  const status = errorStatus(error);
  if (status !== null && (status >= 500 || status === 408)) return true;
  const kind = errorKind(error);
  if (status === null && (kind === 'transient' || kind === 'timeout')) return true;
  if (isTaskCancelledError(error)) return true;
  return false;
}

/** A model call timed out / network aborted without the caller or chain signal. */
function isAbortLike(error: unknown): boolean {
  const name = String((error as any)?.name || '');
  const code = String((error as any)?.code || '');
  return name === 'AbortError' || code === 'ABORT_ERR' || /aborted|timeout|timed out/i.test(errorMessage(error));
}

export class LlmRouter {
  private readonly providers: ProviderConfig[];
  private readonly providerById = new Map<string, ProviderConfig>();
  private readonly entries = new Map<string, BreakerEntry>();
  private readonly meta = new Map<string, ProviderMeta>();
  private readonly persistence: BreakerPersistence | null;
  private readonly now: () => number;
  private hydrated = false;
  private hydrateInFlight: Promise<void> | null = null;

  constructor(options: LlmRouterOptions) {
    this.providers = options.providers;
    this.persistence = options.persistence ?? options.redis ?? null;
    this.now = options.now ?? (() => Date.now());
    for (const provider of this.providers) {
      if (!this.providerById.has(provider.id)) this.providerById.set(provider.id, provider);
      if (!this.meta.has(provider.id)) this.meta.set(provider.id, { rateLimitedUntil: 0, remainingRequests: null });
    }
    this.seedRoutes();
  }

  private routeKey(providerId: string, modelClass: ModelClass): string {
    return `${providerId}:${modelClass}`;
  }

  private seedRoutes(): void {
    for (const provider of this.providers) {
      for (const modelClass of MODEL_CLASSES) {
        const key = this.routeKey(provider.id, modelClass);
        if (!this.entries.has(key)) this.entries.set(key, this.createEntry(provider.id, modelClass, key));
      }
    }
  }

  private createEntry(providerId: string, modelClass: ModelClass, key: string, initialState?: unknown): BreakerEntry {
    const breaker = new ConsecutiveBreaker(BREAKER_FAILURE_THRESHOLD);
    const policy = circuitBreaker(
      handleWhen((error) => error instanceof RouteTransientError),
      {
        breaker,
        halfOpenAfter: BREAKER_HALF_OPEN_AFTER_MS,
        ...(initialState ? { initialState } : {}),
      },
    );
    const meta = this.meta.get(providerId);
    const entry: BreakerEntry = {
      providerId,
      modelClass,
      key,
      policy,
      rateLimitedUntil: meta?.rateLimitedUntil ?? 0,
      remainingRequests: meta?.remainingRequests ?? null,
      lastError: null,
      state: stateName(policy.state),
    };
    const persist = () => {
      if (!this.persistence) return;
      try {
        const value = JSON.stringify(policy.toJSON());
        void Promise.resolve(this.persistence.set(breakerRedisKey(key), value)).catch(() => undefined);
      } catch { /* serialisation must never break routing */ }
    };
    policy.onBreak(() => { entry.state = 'open'; this.syncEntry(entry); persist(); });
    policy.onHalfOpen(() => { entry.state = 'half-open'; this.syncEntry(entry); persist(); });
    policy.onReset(() => { entry.state = 'closed'; this.syncEntry(entry); persist(); });
    return entry;
  }

  /**
   * Hydrate breakers from persistence (`initialState`) once on startup.
   * Safe to call repeatedly; every provider×modelClass is loaded before use.
   */
  async ready(): Promise<void> {
    if (this.hydrated) return;
    if (!this.persistence) {
      this.seedRoutes();
      this.hydrated = true;
      return;
    }
    if (!this.hydrateInFlight) {
      this.hydrateInFlight = (async () => {
        const loaded = await Promise.all(this.providers.flatMap((provider) =>
          MODEL_CLASSES.map(async (modelClass) => {
            const key = this.routeKey(provider.id, modelClass);
            try {
              const raw = await this.persistence!.get(breakerRedisKey(key));
              if (!raw) return null;
              const parsed = JSON.parse(raw);
              if (!parsed || typeof parsed !== 'object') return null;
              return { providerId: provider.id, modelClass, key, initialState: parsed };
            } catch {
              return null;
            }
          }),
        ));
        for (const item of loaded) {
          if (!item) continue;
          this.entries.set(item.key, this.createEntry(item.providerId, item.modelClass, item.key, item.initialState));
        }
        this.seedRoutes();
        this.hydrated = true;
      })().finally(() => { this.hydrateInFlight = null; });
    }
    await this.hydrateInFlight;
  }

  private ensureEntry(providerId: string, modelClass: ModelClass): BreakerEntry {
    const key = this.routeKey(providerId, modelClass);
    let entry = this.entries.get(key);
    if (!entry) {
      entry = this.createEntry(providerId, modelClass, key);
      this.entries.set(key, entry);
    }
    return entry;
  }

  private ensureMeta(providerId: string): ProviderMeta {
    let meta = this.meta.get(providerId);
    if (!meta) {
      meta = { rateLimitedUntil: 0, remainingRequests: null };
      this.meta.set(providerId, meta);
    }
    return meta;
  }

  private syncEntry(entry: BreakerEntry): void {
    entry.state = stateName(entry.policy.state);
  }

  private recordResponseMeta(providerId: string, meta: RouteResponseMeta): void {
    if (meta.remainingRequests === undefined) return;
    const value = meta.remainingRequests === null
      ? null
      : Math.max(0, Math.floor(Number(meta.remainingRequests)));
    if (value !== null && !Number.isFinite(value)) return;
    const providerMeta = this.ensureMeta(providerId);
    providerMeta.remainingRequests = value;
    for (const entry of this.entries.values()) {
      if (entry.providerId === providerId) entry.remainingRequests = value;
    }
  }

  /** Feed a server response header value (`x-ratelimit-remaining-requests`). */
  recordRemainingRequests(providerId: string, remaining: number | null): void {
    this.recordResponseMeta(providerId, { remainingRequests: remaining });
  }

  setRemainingRequests(providerId: string, remaining: number | null): void {
    this.recordRemainingRequests(providerId, remaining);
  }

  private markRateLimited(providerId: string, retryAfter: unknown): number {
    const now = this.now();
    const delay = parseRetryAfterMs(retryAfter, now);
    const meta = this.ensureMeta(providerId);
    meta.rateLimitedUntil = Math.max(meta.rateLimitedUntil, now + delay);
    for (const entry of this.entries.values()) {
      if (entry.providerId === providerId) entry.rateLimitedUntil = meta.rateLimitedUntil;
    }
    return delay;
  }

  private availabilityError(
    provider: ProviderConfig,
    modelClass: ModelClass,
    entry: BreakerEntry,
  ): RouterSkippedError | null {
    const meta = this.ensureMeta(provider.id);
    if (provider.role === 'interactive_fast' && modelClass === 'structured') {
      return new RouterSkippedError('structured_disabled', `${provider.id}: structured calls are disabled on interactive_fast providers`);
    }
    if (provider.role === 'interactive_fast' && meta.remainingRequests !== null && meta.remainingRequests <= INTERACTIVE_FAST_RESERVE) {
      return new RouterSkippedError('low_quota', `${provider.id}: interactive_fast reserve (${meta.remainingRequests} requests remaining)`);
    }
    const now = this.now();
    const until = Math.max(meta.rateLimitedUntil, entry.rateLimitedUntil);
    if (until > now) {
      return new RouterSkippedError(
        'rate_limited',
        `${provider.id}: rate limited for another ${Math.ceil((until - now) / 1000)}s`,
        undefined,
        until - now,
      );
    }
    return null;
  }

  /** Why a provider route cannot be attempted right now, or null when usable. */
  checkAvailability(provider: ProviderConfig, modelClass: ModelClass): RouterSkippedError | null {
    return this.availabilityError(provider, modelClass, this.ensureEntry(provider.id, modelClass));
  }

  private resolveProviderTimeoutMs(provider: ProviderConfig, modelClass: ModelClass, override?: number): number {
    const routeBudget = ROUTE_BUDGETS[modelClass].providerMs;
    let value = routeBudget;
    if (Number.isFinite(provider.maxTimeoutMs) && provider.maxTimeoutMs > 0) {
      value = Math.min(value, Math.floor(provider.maxTimeoutMs));
    }
    if (override !== undefined && Number.isFinite(override) && override > 0) {
      value = Math.min(value, Math.floor(override));
    }
    return Math.max(1, value);
  }

  private normalizeFailure(
    error: unknown,
    provider: ProviderConfig,
    modelClass: ModelClass,
    entry: BreakerEntry,
    options: RouteRunOptions<any>,
    timeoutMs: number,
  ): unknown {
    if (
      error instanceof RouteTransientError
      || error instanceof RouterSkippedError
      || error instanceof RouteMissError
      || error instanceof RouteAbortedError
    ) return error;

    if (options.signal?.aborted) {
      entry.lastError = errorMessage(error);
      return new RouteAbortedError(errorMessage(error), error);
    }
    if (options.chainSignal?.aborted) {
      return new RouterSkippedError('budget', 'the time budget for this reply was exhausted', error);
    }
    if (isTaskCancelledError(error)) {
      return new RouteTransientError(`provider ${provider.id} timed out after ${timeoutMs}ms`, null, error);
    }

    const status = errorStatus(error);
    const kind = errorKind(error);
    const message = errorMessage(error);

    if (isRateLimitError(error)) {
      const retryAfter = (error as any)?.retryAfter ?? (error as any)?.retryAfterHeader ?? null;
      const delay = this.markRateLimited(provider.id, retryAfter);
      entry.lastError = message;
      return new RouterSkippedError('rate_limited', message, error, delay);
    }

    if (isTransientFailure(error) || (status === null && isAbortLike(error))) {
      entry.lastError = message;
      return new RouteTransientError(message, status, error);
    }

    // 400/404/422, auth refusals, cancellations and unusable 200s: do not
    // poison the breaker; let the caller advance to the next model/provider.
    if (status !== null && status >= 400 || kind) entry.lastError = message;
    return error;
  }

  private async execute<T>(
    provider: ProviderConfig,
    modelClass: ModelClass,
    entry: BreakerEntry,
    timeoutMs: number,
    options: RouteRunOptions<T>,
    fn: (context: RouteContext) => Promise<T>,
  ): Promise<T> {
    const timeoutPolicy = timeout(timeoutMs, TimeoutStrategy.Aggressive);
    const baseSignal = combineSignals([options.signal, options.chainSignal]);
    return entry.policy.execute(async (breakerContext: IDefaultPolicyContext) => {
      try {
        return await timeoutPolicy.execute(async (timeoutContext) => {
          const signal = combineSignals([
            options.signal,
            options.chainSignal,
            breakerContext.signal,
            timeoutContext.signal,
          ]);
          try {
            const value = await fn({
              signal,
              reportResponseMeta: (meta) => this.recordResponseMeta(provider.id, meta),
            });
            if (options.validate) {
              if (!options.validate(value)) throw new RouteMissError('provider returned an unusable response');
            } else if (typeof value === 'string' && !validateResponseText(value, { json: options.json })) {
              // Default 200-OK guard: empty / whitespace / HTML error pages
              // are route misses, never breaker failures.
              throw new RouteMissError('provider returned an unusable response');
            }
            entry.lastError = null;
            this.syncEntry(entry);
            return value;
          } catch (error) {
            throw this.normalizeFailure(error, provider, modelClass, entry, options, timeoutMs);
          }
        }, baseSignal);
      } catch (error) {
        if (isTaskCancelledError(error)) {
          if (options.signal?.aborted) throw new RouteAbortedError(errorMessage(error), error);
          if (options.chainSignal?.aborted) throw new RouterSkippedError('budget', 'the time budget for this reply was exhausted', error);
          throw new RouteTransientError(`provider ${provider.id} timed out after ${timeoutMs}ms`, null, error);
        }
        throw error;
      }
    }, baseSignal);
  }

  private afterRouteError(entry: BreakerEntry, error: unknown): void {
    if (error instanceof RouteAbortedError || error instanceof RouterSkippedError && error.reason === 'budget') {
      // Cancellation / overall budget is not a provider problem.
    } else if (error instanceof Error && error.message && !(error instanceof RouterSkippedError && error.reason === 'circuit_open')) {
      entry.lastError = error.message.slice(0, 240);
    }
    this.syncEntry(entry);
  }

  /**
   * Execute one provider route (which may try several model IDs internally).
   * The callback receives the combined AbortSignal and may throw errors with
   * `{ status, kind, retryAfter }` fields; those are classified here.
   */
  async runProvider<T>(
    provider: ProviderConfig,
    modelClass: ModelClass,
    options: RouteRunOptions<T>,
    fn: (context: RouteContext) => Promise<T>,
  ): Promise<T> {
    await this.ready();
    const entry = this.ensureEntry(provider.id, modelClass);
    const blocked = this.availabilityError(provider, modelClass, entry);
    if (blocked) {
      if (blocked.reason === 'rate_limited') entry.lastError = blocked.message;
      throw blocked;
    }
    const timeoutMs = this.resolveProviderTimeoutMs(provider, modelClass, options.timeoutMs);
    try {
      const result = await this.execute(provider, modelClass, entry, timeoutMs, options, fn);
      this.syncEntry(entry);
      return result;
    } catch (error) {
      if (isBrokenCircuitError(error)) {
        const skipped = new RouterSkippedError('circuit_open', `${provider.id}: ${modelClass} circuit open`, error);
        this.afterRouteError(entry, skipped);
        throw skipped;
      }
      if (error instanceof RouteAbortedError) throw error;
      this.afterRouteError(entry, error);
      throw error;
    }
  }

  /** Convenience lookup by configured provider id. */
  async runProviderById<T>(
    providerId: string,
    modelClass: ModelClass,
    options: RouteRunOptions<T>,
    fn: (context: RouteContext) => Promise<T>,
  ): Promise<T> {
    const provider = this.providerById.get(providerId);
    if (!provider) throw new RouterSkippedError('circuit_open', `${providerId}: provider not configured`);
    return this.runProvider(provider, modelClass, options, fn);
  }

  /**
   * Stream a provider route without buffering the whole response: chunks
   * arrive through an async queue while cockatiel wraps the full execution.
   */
  async *streamProvider<T>(
    provider: ProviderConfig,
    modelClass: ModelClass,
    options: RouteRunOptions<T>,
    fn: (context: RouteContext) => AsyncGenerator<T>,
  ): AsyncGenerator<T> {
    await this.ready();
    const queue: Array<QueueItem<T>> = [];
    let waiter: (() => void) | null = null;
    let finished = false;
    const wake = () => {
      const next = waiter;
      waiter = null;
      next?.();
    };
    const push = (item: QueueItem<T>) => {
      queue.push(item);
      wake();
    };
    const consumerAbort = new AbortController();
    const combinedSignal = options.signal
      ? AbortSignal.any([options.signal, consumerAbort.signal])
      : consumerAbort.signal;
    const runOptions: RouteRunOptions<void> = {
      signal: combinedSignal,
      chainSignal: options.chainSignal,
      timeoutMs: options.timeoutMs,
      json: options.json,
    };
    const execution = this.runProvider<void>(provider, modelClass, runOptions, async (context) => {
      for await (const chunk of fn(context)) push({ kind: 'chunk', value: chunk });
    })
      .then(
        () => { push({ kind: 'end' }); },
        (error) => { push({ kind: 'error', error }); },
      )
      .finally(() => {
        finished = true;
        wake();
      });
    try {
      while (true) {
        while (queue.length) {
          const item = queue.shift()!;
          if (item.kind === 'chunk') yield item.value;
          else if (item.kind === 'end') return;
          else throw item.error;
        }
        if (finished) return;
        await new Promise<void>((resolve) => { waiter = resolve; });
      }
    } finally {
      consumerAbort.abort();
      void execution.catch(() => undefined);
    }
  }

  private providerSnapshot(provider: ProviderConfig): RouterProviderHealth & { healthy: boolean; open: boolean } {
    let state: BreakerState = 'closed';
    let anyOpen = false;
    let anyHalf = false;
    for (const modelClass of MODEL_CLASSES) {
      const entry = this.entries.get(this.routeKey(provider.id, modelClass));
      if (!entry) continue;
      const current = stateName(entry.policy.state);
      if (current === 'open') anyOpen = true;
      else if (current === 'half-open') anyHalf = true;
    }
    if (anyOpen) state = 'open';
    else if (anyHalf) state = 'half-open';
    const meta = this.ensureMeta(provider.id);
    const open = state === 'open';
    const lowQuota = provider.role === 'interactive_fast'
      && meta.remainingRequests !== null
      && meta.remainingRequests <= INTERACTIVE_FAST_RESERVE;
    const rateLimited = meta.rateLimitedUntil > this.now();
    const healthy = Boolean(provider.apiKey) && !open && !lowQuota && !rateLimited;
    return {
      id: provider.id,
      role: provider.role,
      state,
      remainingRequests: meta.remainingRequests,
      healthy,
      open,
    };
  }

  /** Blueprint-shaped health snapshot (no keys, URLs or query strings). */
  health(): RouterHealthSnapshot {
    const snapshots = this.providers.map((provider) => this.providerSnapshot(provider));
    const providers: RouterProviderHealth[] = snapshots.map(({ id, role, state, remainingRequests }) => ({
      id, role, state, remainingRequests,
    }));
    return {
      providerPoolConfigured: providers.length > 0,
      providerCount: providers.length,
      healthyCount: snapshots.filter((provider) => provider.healthy).length,
      openCircuits: snapshots.filter((provider) => provider.open).length,
      providers,
    };
  }

  getSnapshot(): RouterHealthSnapshot {
    return this.health();
  }

  /** Per-(provider, modelClass) breaker state for tests/observability. */
  breakerSnapshots(): BreakerSnapshot[] {
    return [...this.entries.values()].map((entry) => ({
      providerId: entry.providerId,
      modelClass: entry.modelClass,
      key: entry.key,
      state: stateName(entry.policy.state),
      rateLimitedUntil: Math.max(entry.rateLimitedUntil, this.ensureMeta(entry.providerId).rateLimitedUntil),
      remainingRequests: this.ensureMeta(entry.providerId).remainingRequests,
      lastError: entry.lastError,
    }));
  }

  getEntry(providerId: string, modelClass: ModelClass): BreakerSnapshot | null {
    const entry = this.entries.get(this.routeKey(providerId, modelClass));
    if (!entry) return null;
    return this.breakerSnapshots().find((item) => item.key === entry.key) ?? null;
  }
}

export function createLlmRouter(options: LlmRouterOptions): LlmRouter {
  return new LlmRouter(options);
}

/** Helper to unwrap the provider error attached to a router error. */
export function routeErrorCause(error: unknown): unknown {
  return (error as any)?.cause ?? error;
}
