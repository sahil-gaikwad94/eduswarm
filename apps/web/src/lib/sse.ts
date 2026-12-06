/**
 * SSE over POST.
 *
 * `EventSource` can only issue GET requests with no body or headers, but Swarm
 * Chat needs to POST the learner's message and a Bearer token. This reader
 * consumes the same `event:` / `data:` frame format straight from
 * `fetch`'s ReadableStream, with abort support and a frame-safe buffer split
 * across chunk boundaries.
 */
import { API, getToken } from './api';

export type SseEvent = { event: string; data: any };
export type SseHandler = (event: SseEvent) => void;

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getToken();
  return { ...extra, ...(token ? { authorization: `Bearer ${token}` } : {}) };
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

export async function postSse(
  path: string,
  body: unknown,
  onEvent: SseHandler,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'content-type': 'application/json', accept: 'text/event-stream' }),
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    const error = new Error(String((detail as any)?.error || `Chat failed (${response.status})`));
    (error as any).status = response.status;
    (error as any).code = (detail as any)?.code;
    throw error;
  }
  if (!response.body) throw new Error('This browser cannot stream chat replies.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut = buffer.indexOf('\n\n');
    while (cut >= 0) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const parsed = parseSseBlock(block);
      if (parsed) onEvent(parsed);
      cut = buffer.indexOf('\n\n');
    }
  }
  const tail = parseSseBlock(buffer);
  if (tail) onEvent(tail);
}

/** Open an authenticated EventSource stream via a query token (jobs). */
export function jobEventUrl(jobId: string): string {
  const token = getToken();
  return `${API}/api/jobs/${jobId}/events${token ? `?token=${encodeURIComponent(token)}` : ''}`;
}
