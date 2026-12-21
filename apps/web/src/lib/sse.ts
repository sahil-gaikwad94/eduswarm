/**
 * SSE over POST.
 *
 * `EventSource` can only issue GET requests with no body or headers, but Swarm
 * Chat needs to POST the learner's message and a Bearer token. This reader
 * consumes the same `event:` / `data:` frame format straight from
 * `fetch`'s ReadableStream, with abort support and a frame-safe buffer split
 * across chunk boundaries.
 */
import { API, ApiError, clearTokens, getRefreshToken, getToken, refreshAccessToken } from './api';

export type SseEvent = { event: string; data: any };
export type SseHandler = (event: SseEvent) => void;

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getToken();
  return { ...extra, ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

/** Fetch with one silent refresh + replay when the access token expired. */
async function authorizedFetch(input: string, init: RequestInit): Promise<Response> {
  const send = () => fetch(input, { ...init, headers: authHeaders(init.headers as Record<string, string> | undefined) });
  let response = await send();
  if (response.status === 401 && getRefreshToken() && await refreshAccessToken()) {
    response = await send();
  }
  if (response.status === 401 && !getRefreshToken()) clearTokens();
  return response;
}

/** Parse one SSE block ("event: x\ndata: {...}") into an event. */
export function parseSseBlock(block: string): SseEvent | null {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trim());
    // comment lines (": keep-alive") and unknown fields are ignored
  }
  if (!data.length) return null;
  const raw = data.join('\n');
  try {
    return { event, data: JSON.parse(raw) };
  } catch {
    return { event, data: raw };
  }
}

/** Max gap between chunks before the stream is declared dead. The server
 *  heartbeats every 10s while a model thinks, so any chunk (incl. the
 *  `: keep-alive` comment) resets this — 150s of true silence means death. */
export const SSE_IDLE_TIMEOUT_MS = 150_000;

export async function postSse(
  path: string,
  body: unknown,
  onEvent: SseHandler,
  signal?: AbortSignal,
  idleTimeoutMs: number = SSE_IDLE_TIMEOUT_MS,
  extraHeaders?: Record<string, string>,
): Promise<void> {
  const response = await authorizedFetch(`${API}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json', accept: 'text/event-stream', ...(extraHeaders || {}) },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new ApiError(
      String((detail as any)?.error || `Chat failed (${response.status})`),
      response.status,
      (detail as any)?.code,
    );
  }
  if (!response.body) throw new Error('This browser cannot stream chat replies.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    let rejectIdle: ((error: Error) => void) | undefined;
    const idle = new Promise<never>((_resolve, reject) => { rejectIdle = reject; });
    const idleTimer = window.setTimeout(
      () => rejectIdle?.(new Error('The model took too long — try again.')),
      idleTimeoutMs,
    );
    let step: ReadableStreamReadResult<Uint8Array>;
    try {
      step = await Promise.race([reader.read(), idle]);
    } catch (error) {
      // Idle death (not a caller abort): cancel so the connection frees up.
      if (error instanceof Error && error.message.startsWith('The model took too long')) {
        try { void reader.cancel(); } catch { /* already closed */ }
      }
      throw error;
    } finally {
      window.clearTimeout(idleTimer);
    }
    const { done, value } = step;
    if (done) {
      buffer += decoder.decode();
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');
    let cut = buffer.indexOf('\n\n');
    while (cut >= 0) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const parsed = parseSseBlock(block);
      if (parsed) onEvent(parsed);
      cut = buffer.indexOf('\n\n');
    }
  }
  const tail = parseSseBlock(buffer.replace(/\r\n/g, '\n'));
  if (tail) onEvent(tail);
}

/** GET SSE via fetch-stream with the Authorization header (item 23). Replaces
 *  EventSource + `?token=` URLs for job progress: tokens no longer ride in
 *  URLs (logs/history/proxies), and the same idle-death guard applies. */
/** Resolves 'ended' when the stream reaches EOF. Callers must treat a clean
 *  EOF without their terminal event as a stall and recover (poll) — the
 *  server closing the socket is not proof the job finished. */
export async function streamGet(
  path: string,
  onEvent: SseHandler,
  signal?: AbortSignal,
  idleTimeoutMs: number = SSE_IDLE_TIMEOUT_MS,
): Promise<'ended'> {
  const response = await authorizedFetch(`${API}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: { accept: 'text/event-stream' },
    signal,
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new ApiError(
      String((detail as any)?.error || `Stream failed (${response.status})`),
      response.status,
      (detail as any)?.code,
    );
  }
  if (!response.body) throw new Error('This browser cannot stream job progress.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    let rejectIdle: ((error: Error) => void) | undefined;
    const idle = new Promise<never>((_resolve, reject) => { rejectIdle = reject; });
    const idleTimer = window.setTimeout(
      () => rejectIdle?.(new Error('The stream went quiet — reconnecting via refresh.')),
      idleTimeoutMs,
    );
    let step: ReadableStreamReadResult<Uint8Array>;
    try {
      step = await Promise.race([reader.read(), idle]);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('The stream went quiet')) {
        try { void reader.cancel(); } catch { /* already closed */ }
      }
      throw error;
    } finally {
      window.clearTimeout(idleTimer);
    }
    const { done, value } = step;
    if (done) {
      buffer += decoder.decode();
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');
    let cut = buffer.indexOf('\n\n');
    while (cut >= 0) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const parsed = parseSseBlock(block);
      if (parsed) onEvent(parsed);
      cut = buffer.indexOf('\n\n');
    }
  }
  const tail = parseSseBlock(buffer.replace(/\r\n/g, '\n'));
  if (tail) onEvent(tail);
  return 'ended';
}
