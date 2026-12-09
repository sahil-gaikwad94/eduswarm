/**
 * Discovery fetch guard. Wraps reader.ts guardedFetch (SSRF DNS checks,
 * per-hop redirect re-validation) with a byte cap, deadline->signal
 * plumbing and ETag plumbing.
 *
 * Known gap inherited from reader.ts: the validated DNS result is not
 * pinned — fetch re-resolves the hostname, so DNS rebinding can race the
 * check (TOCTOU). Mitigation: discovery only fetches URLs from the source
 * registry, never user-supplied URLs.
 */
import { guardedFetch, readBodyCapped, type DnsLookupFn } from '../reader.js';
import type { GuardedTextResult } from './schemas.js';

export const MAX_FETCH_BYTES = 2_000_000;

export type FetchGuardDeps = {
  lookupFn?: DnsLookupFn;
  fetchImpl?: typeof fetch;
  maxBytes?: number;
  timeoutMs?: number;
};

export type FetchTextOpts = { headers?: Record<string, string>; signal?: AbortSignal; deadlineMs?: number };

export function makeGuardedFetch(deps: FetchGuardDeps = {}) {
  const maxBytes = deps.maxBytes ?? MAX_FETCH_BYTES;
  return async function fetchText(url: string, opts: FetchTextOpts = {}): Promise<GuardedTextResult> {
    let timeoutMs = deps.timeoutMs;
    let signal = opts.signal;
    if (opts.deadlineMs !== undefined) {
      const remaining = opts.deadlineMs - Date.now();
      if (remaining <= 0) throw new Error('deadline exceeded');
      timeoutMs = timeoutMs === undefined ? remaining : Math.min(timeoutMs, remaining);
      if (!signal && typeof AbortSignal.timeout === 'function') signal = AbortSignal.timeout(remaining);
    }
    const { response, finalUrl } = await guardedFetch(url, {
      lookupFn: deps.lookupFn,
      fetchImpl: deps.fetchImpl,
      headers: { accept: 'application/json,text/xml,application/atom+xml,application/rss+xml;q=0.9,*/*;q=0.5', ...(opts.headers || {}) },
      timeoutMs,
      signal,
    });
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => { headers[key.toLowerCase()] = value; });
    if (response.status === 304) {
      void response.body?.cancel();
      return { status: 304, text: '', etag: headers.etag, lastModified: headers['last-modified'], finalUrl, headers };
    }
    if (!response.ok) {
      const buf = await readBodyCapped(response, Math.min(maxBytes, 64_000)).catch(() => Buffer.alloc(0));
      return { status: response.status, text: buf.toString('utf8'), etag: headers.etag, lastModified: headers['last-modified'], finalUrl, headers };
    }
    const declared = Number(headers['content-length'] || 0);
    if (declared > maxBytes) throw new Error('Response too large.');
    const buffer = await readBodyCapped(response, maxBytes);
    return {
      status: response.status,
      text: new TextDecoder('utf-8').decode(buffer),
      etag: headers.etag,
      lastModified: headers['last-modified'],
      finalUrl,
      headers,
    };
  };
}
