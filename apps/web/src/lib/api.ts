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
  | 'discover' | 'library' | 'sources' | 'progress' | 'mistakes' | 'profile' | 'chat' | 'agora';

export type Topic = {
  id: string; module: string; title: string; description: string;
  prerequisites: string[]; status: string; minutes: number;
};

export type Pack = {
  topicId: string; title: string; verification: any; depth?: string;
  /** Guest/baseline markers returned by the public read-only kit endpoint. */
  guest?: boolean; baseline?: boolean; local?: boolean;
  readingMinutes?: number; generatedAt?: string;
  notes: { sections: any[] }; videos: any[]; flashcards: any[]; quiz: any[]; pyqs: any[];
  codeExamples?: any[]; diagrams?: any[]; cheatSheet?: string[];
  localCompanion?: { title: string; summary: string; sources?: any[]; sections?: any[] };
};

export type Agent = {
  id: string; name: string; role: string; description: string; bestFor: string; icon: string;
};

const TOKEN_KEY = 'eduswarm.token';

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private mode */ }
}

async function request(path: string, init: RequestInit = {}, timeoutMs = 20000): Promise<any> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    const token = getToken();
    if (token && !headers.Authorization && !headers.authorization) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${API}${path}`, { credentials: 'include', ...init, headers, signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // A revoked/expired bearer must not loop forever (audit follow-up):
      // drop the stored token; the app store owns the signed-out state.
      if (response.status === 401) setToken(null);
      throw new ApiError(
        String((data as any)?.error || (data as any)?.message || `Request failed (${response.status})`),
        response.status,
        (data as any)?.code,
        data as Record<string, unknown>,
      );
    }
    return data;
  } catch (error: any) {
    if (error?.name === 'AbortError') throw new Error('The request timed out — services may be waking up. Please retry.');
    throw error;
  } finally {
    window.clearTimeout(timer);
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

export type RequestOpts = { timeoutMs?: number; headers?: Record<string, string> };

export const apiGet = (path: string, opts?: RequestOpts) => request(path, {}, opts?.timeoutMs ?? 20000);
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
