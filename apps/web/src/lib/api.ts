/** Typed EduSwarm API client with timeouts and consistent errors. */

/**
 * API origin. In the Vite dev server we stay same-origin so the proxy in
 * vite.config.ts forwards /api to the local Express server — that keeps
 * browser previews (and anyone running the repo) working without env setup.
 * Production builds get an explicit VITE_API_URL.
 */
export const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'http://localhost:4000');

export type Page =
  | 'dashboard' | 'plan' | 'lesson' | 'flashcards' | 'practice' | 'kit-practice'
  | 'discover' | 'library' | 'sources' | 'progress' | 'mistakes' | 'profile' | 'chat'
  | 'spaces' | 'missions';
/** 'practice' is the ONE practice destination (Quests/Drills/Challenges/Community).
 *  'kit-practice' remains in the union only as a legacy alias: navigate() in
 *  store.tsx normalizes it to 'practice' + Quests tab + quiz runner preselect.
 *  'plan' is Today's page (Mission) and is never aliased. */

export type Topic = {
  id: string; module: string; title: string; description: string;
  prerequisites: string[]; status: string; minutes: number;
};

export type GenerationMode = 'complete_chapter' | 'quick_revision' | 'deep_mastery';
export type ReadingLevel = 'beginner' | 'intermediate' | 'advanced';

export type Pack = {
  topicId: string; title: string; verification: any; depth?: string;
  /** Guest/baseline markers returned by the public read-only kit endpoint. */
  guest?: boolean; baseline?: boolean; local?: boolean;
  readingMinutes?: number; generatedAt?: string;
  /** Generation intent (separate from explanation style) + authored scope contract. */
  generationMode?: GenerationMode; readingLevel?: ReadingLevel;
  manifest?: any; edition?: any; editionId?: string; version?: number; wordCount?: number;
  notes: { sections: any[] }; videos: any[]; flashcards: any[]; quiz: any[]; pyqs: any[];
  codeExamples?: any[]; diagrams?: any[]; cheatSheet?: string[];
  localCompanion?: { title: string; summary: string; sources?: any[]; sections?: any[] };
};

export type Agent = {
  id: string; name: string; role: string; description: string; bestFor: string; icon: string;
};

const TOKEN_KEY = 'eduswarm.token';
const REFRESH_KEY = 'eduswarm.refresh';

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private mode */ }
}

/** Rotating refresh token (audit P2). Kept beside the short-lived access
 *  token; both are cleared on sign-out or a failed refresh. */
export function getRefreshToken(): string | null {
  try { return localStorage.getItem(REFRESH_KEY); } catch { return null; }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch { /* private mode */ }
}

/** Clear both credentials (401 after a failed refresh, sign-out). */
export function clearTokens(): void {
  setToken(null);
  setRefreshToken(null);
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Exchange the refresh token for a new access/refresh pair exactly once,
 * even when several requests hit 401 together. False when there is nothing
 * to refresh or the server refused (the credentials are cleared).
 */
export function refreshAccessToken(): Promise<boolean> {
  const presented = getRefreshToken();
  if (!presented) return Promise.resolve(false);
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API}/api/auth/refresh`, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ refreshToken: presented }),
        });
        if (!response.ok) { clearTokens(); return false; }
        const data = await response.json().catch(() => ({}));
        const access = String(data?.accessToken || data?.token || '');
        if (!access) { clearTokens(); return false; }
        setToken(access);
        if (data?.refreshToken) setRefreshToken(String(data.refreshToken));
        return true;
      } catch {
        // Network failure: keep the credentials so a later retry can work.
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

/** Model-calling POSTs (doubt, feynman, code-verify, explore, transforms):
 *  aligned with the server chain budget — never the 20s read timeout. */
export const MODEL_TIMEOUT_MS = 1_800_000;

async function requestOnce(path: string, init: RequestInit, timeoutMs: number, externalSignal?: AbortSignal): Promise<any> {
  const controller = new AbortController();
  let timedOut = false;
  if (externalSignal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = window.setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    const token = getToken();
    if (token && !headers.Authorization && !headers.authorization) headers.Authorization = `Bearer ${token}`;
    const send = () => fetch(`${API}${path}`, { credentials: 'include', ...init, headers, signal: controller.signal });
    let response = await send();
    // Short-lived access token (audit P2): one silent refresh + replay when
    // it expires. Refresh/exchange calls themselves never recurse.
    if (response.status === 401 && !/^\/api\/auth\/(exchange|refresh)$/.test(path) && getRefreshToken()) {
      if (await refreshAccessToken()) {
        delete headers.authorization;
        const renewed = getToken();
        if (renewed) headers.Authorization = `Bearer ${renewed}`;
        response = await send();
      }
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // A revoked/expired credential must not loop forever: drop both tokens
      // (a network-failed refresh keeps them so a later retry can succeed);
      // the app store owns the signed-out state.
      if (response.status === 401 && !getRefreshToken()) clearTokens();
      throw new ApiError(
        String((data as any)?.error || (data as any)?.message || `Request failed (${response.status})`),
        response.status,
        (data as any)?.code,
        data as Record<string, unknown>,
      );
    }
    return data;
  } catch (error: any) {
    if (externalSignal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (error?.name === 'AbortError') {
      // Honest copy: a long model call that ran out its budget is not a
      // "waking up" blip, and never surface the raw abort text.
      throw new Error(timedOut && timeoutMs >= 60_000
        ? 'The model took too long — try again.'
        : 'The request timed out — services may be waking up. Please retry.');
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function request(path: string, init: RequestInit = {}, timeoutMs = 20000, signal?: AbortSignal): Promise<any> {
  try {
    return await requestOnce(path, init, timeoutMs, signal);
  } catch (error: any) {
    if (error?.name === 'AbortError' && signal?.aborted) throw error;
    // Idempotent reads only: one retry with jittered backoff on timeout /
    // network failure. Never retry a 4xx (or any answered ApiError).
    const method = String(init.method || 'GET').toUpperCase();
    const retryable = method === 'GET' && !(error instanceof ApiError);
    if (!retryable) throw error;
    await new Promise((resolve) => window.setTimeout(resolve, 300 + Math.round(Math.random() * 500)));
    return requestOnce(path, init, timeoutMs, signal);
  }
}

export class ApiError extends Error {
  status?: number;
  code?: string;
  /** Full parsed error body (e.g. runId on a 429 REFRESH_COOLDOWN). */
  body?: Record<string, unknown>;
  constructor(message: string, status?: number, code?: string, body?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export type RequestOpts = { timeoutMs?: number; headers?: Record<string, string>; signal?: AbortSignal };

export const apiGet = (path: string, opts?: RequestOpts) => request(path, {}, opts?.timeoutMs ?? 20000, opts?.signal);
export const apiPost = (path: string, body?: unknown, opts?: RequestOpts) =>
  request(path, { method: 'POST', headers: { 'content-type': 'application/json', ...(opts?.headers || {}) }, body: JSON.stringify(body ?? {}) }, opts?.timeoutMs ?? 20000);
export const apiPut = (path: string, body?: unknown, opts?: RequestOpts) =>
  request(path, { method: 'PUT', headers: { 'content-type': 'application/json', ...(opts?.headers || {}) }, body: JSON.stringify(body ?? {}) }, opts?.timeoutMs ?? 20000);
export const apiPatch = (path: string, body?: unknown, opts?: RequestOpts) =>
  request(path, { method: 'PATCH', headers: { 'content-type': 'application/json', ...(opts?.headers || {}) }, body: JSON.stringify(body ?? {}) }, opts?.timeoutMs ?? 20000);
export const apiDelete = (path: string, opts?: RequestOpts & { body?: unknown }) =>
  request(path, opts?.body !== undefined
    ? { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify(opts.body ?? {}) }
    : { method: 'DELETE' }, opts?.timeoutMs ?? 20000);

/** Raw PUT for source uploads: file bytes as-is, bearer token attached by request(). */
export const apiPutRaw = (path: string, body: Blob, opts?: RequestOpts) =>
  request(path, { method: 'PUT', headers: { 'content-type': 'application/octet-stream', ...(opts?.headers || {}) }, body }, opts?.timeoutMs ?? 120000);

export function greeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
