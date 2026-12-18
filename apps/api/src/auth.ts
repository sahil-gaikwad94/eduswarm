/**
 * EduSwarm Token Auth
 * -------------------
 * Cross-origin session cookies (SameSite=None; Secure) are treated as
 * third-party trackers and blocked by Safari, Firefox, and Chrome Incognito —
 * which caused the endless "sign in with Google again" loop on new browsers.
 *
 * Fix: after OAuth, the API redirects to the web app with a single-use login
 * code. The app exchanges it for a short-lived (two-hour) signed Bearer access
 * token plus a rotating refresh token backed by a server-side session row;
 * the access token rides in the Authorization header. Cookies remain as a
 * best-effort fallback for same-origin deployments.
 *
 * Access tokens and login codes are HMAC-signed with SESSION_SECRET
 * (stateless). Refresh tokens are signed the same way but bound to a
 * server-side session row so they can rotate, expire and be revoked.
 *
 * Hardening (audit M1/M3): bearer tokens (`typ:'bearer'`) and single-use
 * login codes (`typ:'login'`) are different token types. The HMAC is computed
 * over `typ + '.' + payloadB64` (domain separation) AND the `typ` claim is
 * required and checked, so a login code can never be replayed as a bearer
 * token (or vice versa). Pre-launch breaking change: legacy typeless tokens
 * are rejected and clients must sign in again.
 *
 * Revocation (audit M3): bearer payloads carry `tv` (the user's
 * `tokenVersion`). Logout increments the stored version, which revokes every
 * bearer minted before it. `verifyBearerToken` exposes `tv` so `userFor` can
 * compare it against the stored user record.
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type TokenTyp = 'bearer' | 'login' | 'refresh';

const PLACEHOLDER_SECRETS = new Set([
  'replace-with-a-long-random-value',
  'development-only-session-secret',
]);
const PLACEHOLDER_SUBSTRINGS = ['replace-with', 'changeme', 'example', 'your-', 'placeholder'];

function isProductionEnv(): boolean {
  return String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production';
}

function isPlaceholderSecret(value: string): boolean {
  if (PLACEHOLDER_SECRETS.has(value)) return true;
  const lower = value.toLowerCase();
  return PLACEHOLDER_SUBSTRINGS.some((needle) => lower.includes(needle));
}

function secret(): string {
  const value = process.env.SESSION_SECRET || '';
  if (value) {
    if (isProductionEnv() && (isPlaceholderSecret(value) || value.length < 32)) {
      throw new Error('SESSION_SECRET is a placeholder or shorter than 32 characters — set a long random secret in production.');
    }
    return value;
  }
  // Dev fallback ONLY outside production. In production we refuse to sign
  // with a world-known secret (minutes of boot guard in server.ts throws
  // first; this is the backstop for direct importers of this module).
  if (isProductionEnv()) {
    throw new Error('SESSION_SECRET is required in production (refusing to fall back to the development secret).');
  }
  return 'development-only-session-secret';
}

/**
 * Access-token lifetime (audit P2/XSS mitigation): a stolen localStorage
 * bearer is useless after this window; the refresh token rotates on every
 * use and a replayed one revokes the family.
 */
export const ACCESS_TOKEN_TTL_MS = 1000 * 60 * 60 * 2;
export const REFRESH_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const CODE_TTL_MS = 1000 * 60 * 5;
/** Redeemed login codes → their expiry (ms). Insertion-ordered for eviction. */
const usedCodes = new Map<string, number>();
const MAX_USED_CODES = 5000;

/**
 * Bound memory by expiring codes and evicting the oldest entries.
 * Never `clear()` the whole set: that would reopen a replay window for every
 * code redeemed since the last clear.
 */
function pruneUsedCodes(): void {
  const nowMs = Date.now();
  for (const [code, exp] of usedCodes) {
    if (exp <= nowMs) usedCodes.delete(code);
  }
  while (usedCodes.size > MAX_USED_CODES) {
    const oldest = usedCodes.keys().next().value;
    if (oldest === undefined) break;
    usedCodes.delete(oldest);
  }
}

function b64urlEncode(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64url');
}

function b64urlDecode(text: string): string | null {
  try {
    return Buffer.from(text, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

/** Domain-separated signature: HMAC over `typ + '.' + payloadB64`. */
function signatureFor(typ: TokenTyp, payload: string): string {
  return createHmac('sha256', secret()).update(`${typ}.${payload}`).digest('base64url');
}

function verifiedPayload(token: string, expectedTyp: TokenTyp): Record<string, any> | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;
  // Signing over the expected typ means a token minted for the other typ
  // fails here; the explicit typ-claim check below is belt-and-braces.
  const expected = signatureFor(expectedTyp, payload);
  const actual = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  try {
    const parsed = JSON.parse(b64urlDecode(payload) || '');
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.typ !== expectedTyp) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Short-lived Bearer access token binding a user id + token version (`tv`). */
export function issueToken(userId: string, tokenVersion = 0, ttlMs: number = ACCESS_TOKEN_TTL_MS): string {
  const tv = Number.isFinite(Number(tokenVersion)) && Number(tokenVersion) >= 0 ? Math.trunc(Number(tokenVersion)) : 0;
  const payload = b64urlEncode(JSON.stringify({
    sub: userId, typ: 'bearer' satisfies TokenTyp, tv,
    iat: Date.now(), exp: Date.now() + ttlMs,
  }));
  return `${payload}.${signatureFor('bearer', payload)}`;
}

/**
 * Returns the user id when the token is a valid, unexpired token of the
 * expected type. Defaults to `'bearer'` (back-compat for existing callers);
 * pass `'login'` only via `redeemLoginCode` semantics. Legacy typeless
 * tokens are rejected.
 */
export function verifyToken(
  token: string | null | undefined,
  expectedTyp: TokenTyp = 'bearer',
): string | null {
  const parsed = verifiedPayload(token || '', expectedTyp);
  if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
  if (parsed.exp < Date.now()) return null;
  return parsed.sub;
}

/** Verified bearer payload (subject + token version) or null. */
export function verifyBearerToken(token: string | null | undefined): { sub: string; tv: number } | null {
  // (body below; `verifyBearer` alias exported after the definition)
  const parsed = verifiedPayload(token || '', 'bearer');
  if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
  if (parsed.exp < Date.now()) return null;
  const tv = Number.isFinite(Number(parsed.tv)) && Number(parsed.tv) >= 0 ? Math.trunc(Number(parsed.tv)) : 0;
  return { sub: parsed.sub, tv };
}
/** Alias matching the audit wording (`verifyBearer`). */
export const verifyBearer = verifyBearerToken;

/**
 * Refresh token: long-lived, but bound to a server-side session id (`sid`)
 * and the user's token version. The session row is deleted and re-created on
 * every rotation, so replaying an old refresh token is detectable.
 */
export function issueRefreshToken(
  userId: string, sessionId: string, tokenVersion = 0, ttlMs: number = REFRESH_TOKEN_TTL_MS,
): string {
  const tv = Number.isFinite(Number(tokenVersion)) && Number(tokenVersion) >= 0 ? Math.trunc(Number(tokenVersion)) : 0;
  const payload = b64urlEncode(JSON.stringify({
    sub: userId, typ: 'refresh' satisfies TokenTyp, sid: sessionId, tv,
    iat: Date.now(), exp: Date.now() + ttlMs,
  }));
  return `${payload}.${signatureFor('refresh', payload)}`;
}

/** Verified refresh payload, or null when malformed/expired/wrong type. */
export function verifyRefreshToken(
  token: string | null | undefined,
): { sub: string; sid: string; tv: number; exp: number } | null {
  const parsed = verifiedPayload(token || '', 'refresh');
  if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.sid !== 'string' || typeof parsed.exp !== 'number') return null;
  if (parsed.exp < Date.now()) return null;
  const tv = Number.isFinite(Number(parsed.tv)) && Number(parsed.tv) >= 0 ? Math.trunc(Number(parsed.tv)) : 0;
  return { sub: parsed.sub, sid: parsed.sid, tv, exp: parsed.exp };
}

/** Absolute expiry for a refresh session row. */
export function refreshExpiry(ttlMs: number = REFRESH_TOKEN_TTL_MS): Date {
  return new Date(Date.now() + ttlMs);
}

/** Single-use login code issued at the end of the OAuth dance (`typ:'login'`). */
export function issueLoginCode(userId: string): string {
  const nonce = randomBytes(16).toString('base64url');
  const payload = b64urlEncode(JSON.stringify({
    sub: userId, typ: 'login' satisfies TokenTyp, nonce, exp: Date.now() + CODE_TTL_MS,
  }));
  return `${payload}.${signatureFor('login', payload)}`;
}

/**
 * Redeems a login code exactly once; returns the user id or null.
 * Bearer tokens are rejected here (`typ:'bearer'` never redeems as a code).
 */
export function redeemLoginCode(code: string | null | undefined): string | null {
  const raw = String(code || '');
  if (!raw) return null;
  pruneUsedCodes();
  if (usedCodes.has(raw)) return null;
  const parsed = verifiedPayload(raw, 'login');
  if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
  if (parsed.exp < Date.now()) return null;
  usedCodes.set(raw, parsed.exp);
  pruneUsedCodes();
  return parsed.sub;
}

/** Extracts a Bearer token from an Authorization header value. */
export function bearerFromHeader(value: string | string[] | undefined): string | null {
  const header = Array.isArray(value) ? value[0] : value;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}
