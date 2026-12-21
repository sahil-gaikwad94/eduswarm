/**
 * Guarded outbound HTTP for Craft workers.
 *
 * Every external fetch (feed sources, ATS boards, arXiv, GitHub, ...) goes
 * through the same SSRF-safe pipeline as the Reading Room:
 *   - HTTPS/HTTP only, no embedded credentials, standard ports;
 *   - DNS resolved and checked against private/loopback/metadata ranges;
 *   - production transport pins the validated IP for every redirect hop;
 *   - hard byte cap + per-request timeout (default 45s).
 *
 * The registry URL is data, not an allowlist: operators can configure any
 * public feed/company endpoint, and the guard still blocks internal targets.
 */
import { makeGuardedFetch } from '../discovery/fetchGuard.js';
import type { DnsLookupFn } from '../reader.js';

export const CRAFT_FETCH_TIMEOUT_MS = 45_000;
/** Absolute ceiling for any Craft fetch (guarded, counted in memory). */
export const CRAFT_FETCH_MAX_BYTES = 16_000_000;
/** Default per-request cap: feeds and pages stay small; ATS boards opt up. */
export const CRAFT_FETCH_DEFAULT_MAX_BYTES = 2_000_000;

export type CraftFetchResult = {
  status: number;
  text: string;
  headers: Record<string, string>;
  finalUrl: string;
};

export type CraftFetch = (url: string, opts?: {
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBytes?: number;
}) => Promise<CraftFetchResult>;

export type CraftFetchDeps = {
  /** Test seams only. Production callers never pass these. */
  lookupFn?: DnsLookupFn;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
};

export function makeCraftFetch(deps: CraftFetchDeps = {}): CraftFetch {
  const defaultTimeout = deps.timeoutMs ?? CRAFT_FETCH_TIMEOUT_MS;
  const defaultMaxBytes = deps.maxBytes ?? CRAFT_FETCH_DEFAULT_MAX_BYTES;
  return async function craftFetch(url, opts = {}) {
    const timeoutMs = Math.max(1_000, Math.min(opts.timeoutMs ?? defaultTimeout, CRAFT_FETCH_TIMEOUT_MS));
    const maxBytes = Math.max(1_024, Math.min(opts.maxBytes ?? defaultMaxBytes, CRAFT_FETCH_MAX_BYTES));
    const guarded = makeGuardedFetch({
      lookupFn: deps.lookupFn,
      fetchImpl: deps.fetchImpl,
      timeoutMs,
      maxBytes,
    });
    // The discovery guard accepts an absolute deadline; compute one from now
    // so the underlying guardedFetch timeout equals our budget.
    const deadlineMs = Date.now() + timeoutMs;
    const result = await guarded(url, { headers: opts.headers, deadlineMs });
    return {
      status: result.status,
      text: result.text || '',
      headers: result.headers || {},
      finalUrl: result.finalUrl || url,
    };
  };
}

/** One structured log line per event; never includes credentials or bodies. */
export function craftLog(obj: Record<string, unknown>): void {
  console.error(JSON.stringify({ craft: true, at: new Date().toISOString(), ...obj }));
}
