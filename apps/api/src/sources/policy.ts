/**
 * Part II import policy: caps, magic-byte sniffing, extension/MIME
 * allowlists, URL validation reusing reader.ts SSRF guard, and the
 * sanitized failure-class taxonomy. No failure message ever echoes source
 * text or secrets upstream.
 */
import { assertPublicUrl, guardedFetch, readBodyCapped, robotsDisallows, type DnsLookupFn } from '../reader.js';
import type { SourceKind } from './schemas.js';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_URL_BODY_BYTES = 5 * 1024 * 1024;
export const MAX_URL_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_REPO_FILES = 60;
export const MAX_REPO_FILE_BYTES = 256 * 1024;
export const MAX_REPO_TOTAL_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_PAGES_EXTRACTED = 500;
export const MAX_CHUNK_TEXT_BYTES_PER_VERSION = 5 * 1024 * 1024;

export type FailureClass =
  | 'invalid_url' | 'blocked_destination' | 'unsupported_type' | 'corrupt_file'
  | 'encrypted_pdf' | 'scan_only' | 'paywall_or_login' | 'provider_rate_limited'
  | 'extraction_timeout' | 'parser_error' | 'index_error' | 'needs_attention'
  | 'robots_disallowed' | 'http_error' | 'too_large' | 'hash_mismatch'
  | 'cancelled' | 'model_unavailable' | 'validation_failed';

export class SourceImportError extends Error {
  constructor(message: string, readonly failureClass: FailureClass, readonly retryable = false) {
    super(message);
    this.name = 'SourceImportError';
  }
}

export function classifyUrlError(error: unknown): FailureClass {
  const msg = String((error as Error)?.message || error).toLowerCase();
  if (/private|not available|metadata|blocked|credentials/.test(msg)) return 'blocked_destination';
  if (/valid url|http\(s\)|protocol/.test(msg)) return 'invalid_url';
  if (/robots/.test(msg)) return 'robots_disallowed';
  if (/too large/.test(msg)) return 'too_large';
  if (/resolve/.test(msg)) return 'blocked_destination';
  return 'http_error';
}

export async function validatePublicUrl(raw: string, lookupFn?: DnsLookupFn): Promise<URL> {
  try {
    return await assertPublicUrl(raw, lookupFn);
  } catch (error) {
    throw new SourceImportError(String((error as Error)?.message || 'Invalid URL.'), classifyUrlError(error));
  }
}

export type GuardedFetchFn = (
  url: string,
  opts?: { headers?: Record<string, string>; timeoutMs?: number; signal?: AbortSignal; lookupFn?: DnsLookupFn; fetchImpl?: typeof fetch },
) => Promise<{ response: Response; finalUrl: string }>;

export const defaultGuardedFetch: GuardedFetchFn = (url, opts = {}) => guardedFetch(url, opts);

/** robots.txt via the same guarded path; unreachable robots allows (reader convention). Throws SourceImportError when disallowed. */
export async function assertRobotsAllowedForImport(url: URL, fetchFn: GuardedFetchFn, lookupFn?: DnsLookupFn): Promise<void> {
  let text: string | null = null;
  try {
    const { response } = await fetchFn(`${url.origin}/robots.txt`, { timeoutMs: 2_500, lookupFn });
    if (response.ok) {
      const buf = await readBodyCapped(response, 32_768).catch(() => Buffer.alloc(0));
      text = buf.toString('utf8');
    } else {
      void response.body?.cancel();
    }
  } catch { text = null; }
  if (text && robotsDisallows(text, url.pathname)) {
    throw new SourceImportError('The site robots.txt does not allow importing this page.', 'robots_disallowed');
  }
}

export async function fetchBytesCapped(
  fetchFn: GuardedFetchFn, url: string, maxBytes: number,
  opts: { headers?: Record<string, string>; timeoutMs?: number; lookupFn?: DnsLookupFn; fetchImpl?: typeof fetch } = {},
): Promise<{ buffer: Buffer; contentType: string; finalUrl: string; status: number; headers: Record<string, string> }> {
  let response: Response;
  let finalUrl: string;
  try {
    ({ response, finalUrl } = await fetchFn(url, opts));
  } catch (error) {
    if (error instanceof SourceImportError) throw error;
    const fc = classifyUrlError(error);
    throw new SourceImportError(String((error as Error)?.message || 'Fetch failed.'), fc === 'http_error' ? 'http_error' : fc, true);
  }
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  const contentType = (headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (!response.ok) {
    void response.body?.cancel();
    throw new SourceImportError(`The host returned HTTP ${response.status}.`, response.status === 401 || response.status === 403 ? 'paywall_or_login' : response.status === 429 ? 'provider_rate_limited' : 'http_error', response.status >= 500 || response.status === 429);
  }
  const declared = Number(headers['content-length'] || 0);
  if (declared > maxBytes) {
    void response.body?.cancel();
    throw new SourceImportError('The file is too large to import.', 'too_large');
  }
  let buffer: Buffer;
  try {
    buffer = await readBodyCapped(response, maxBytes);
  } catch (error) {
    throw new SourceImportError(String((error as Error)?.message || 'Response too large.'), classifyUrlError(error) === 'blocked_destination' ? 'blocked_destination' : 'too_large');
  }
  return { buffer, contentType, finalUrl, status: response.status, headers };
}

export async function fetchTextCappedVia(
  fetchFn: GuardedFetchFn, url: string, maxBytes: number,
  opts: { headers?: Record<string, string>; timeoutMs?: number; lookupFn?: DnsLookupFn } = {},
): Promise<{ text: string; contentType: string; finalUrl: string; status: number; headers: Record<string, string> }> {
  const r = await fetchBytesCapped(fetchFn, url, maxBytes, opts);
  return { text: new TextDecoder('utf-8').decode(r.buffer), contentType: r.contentType, finalUrl: r.finalUrl, status: r.status, headers: r.headers };
}

// ------------------------------------------------------------ type sniffing

export type SniffedKind = 'pdf' | 'zip' | 'image' | 'text' | 'unknown';
export function sniffKind(buf: Buffer): SniffedKind {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return 'zip';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image';
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'image';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image';
  const sample = buf.subarray(0, 8192);
  if (sample.includes(0)) return 'unknown';
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(sample);
    return buf.length ? 'text' : 'unknown';
  } catch { return 'unknown'; }
}

export const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.c', '.h', '.cpp', '.hpp', '.cs',
  '.go', '.rs', '.sql', '.css', '.sh', '.html', '.htm', '.json', '.yaml', '.yml', '.toml', '.xml',
]);

export type ExtensionInfo = { kind: SourceKind; mime: string; family: 'pdf' | 'office' | 'image' | 'text' | 'html' };

export const EXTENSION_ALLOWLIST: Record<string, ExtensionInfo> = {
  '.pdf': { kind: 'pdf', mime: 'application/pdf', family: 'pdf' },
  '.docx': { kind: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', family: 'office' },
  '.pptx': { kind: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', family: 'office' },
  '.md': { kind: 'markdown', mime: 'text/markdown', family: 'text' },
  '.txt': { kind: 'text', mime: 'text/plain', family: 'text' },
  '.json': { kind: 'code', mime: 'application/json', family: 'text' },
  '.png': { kind: 'image', mime: 'image/png', family: 'image' },
  '.jpg': { kind: 'image', mime: 'image/jpeg', family: 'image' },
  '.jpeg': { kind: 'image', mime: 'image/jpeg', family: 'image' },
  '.gif': { kind: 'image', mime: 'image/gif', family: 'image' },
  '.webp': { kind: 'image', mime: 'image/webp', family: 'image' },
  '.html': { kind: 'web', mime: 'text/html', family: 'html' },
  '.htm': { kind: 'web', mime: 'text/html', family: 'html' },
};
for (const ext of CODE_EXTENSIONS) {
  if (!EXTENSION_ALLOWLIST[ext]) EXTENSION_ALLOWLIST[ext] = { kind: ext === '.html' || ext === '.htm' ? 'web' : 'code', mime: 'text/plain', family: ext === '.html' || ext === '.htm' ? 'html' : 'text' };
}

export function extensionOf(filename: string): string {
  const base = String(filename || '').split(/[\\/]/).pop() || '';
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot).toLowerCase() : '';
}

export function sanitizeFilename(raw: unknown): string {
  let name = String(raw || '').split(/[\\/]/).pop() || '';
  name = name.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (name.length > 120) {
    const dot = name.lastIndexOf('.');
    const ext = dot > 0 ? name.slice(dot) : '';
    name = ext && ext.length < 20 ? `${name.slice(0, 120 - ext.length)}${ext}` : name.slice(0, 120);
  }
  return name;
}

/** Magic-vs-extension check for uploads. Throws unsupported_type on mismatch. */
export function assertMagicMatchesExtension(ext: string, buf: Buffer): ExtensionInfo {
  const info = EXTENSION_ALLOWLIST[ext];
  if (!info) throw new SourceImportError(`Files of type ${ext || '(none)'} are not supported.`, 'unsupported_type');
  const sniff = sniffKind(buf);
  if (info.family === 'pdf' && sniff !== 'pdf') throw new SourceImportError('The file bytes do not match a PDF.', 'unsupported_type');
  if (info.family === 'office' && sniff !== 'zip') throw new SourceImportError('The file bytes do not match an Office document.', 'unsupported_type');
  if (info.family === 'image' && sniff !== 'image') throw new SourceImportError('The file bytes do not match an image.', 'unsupported_type');
  if ((info.family === 'text' || info.family === 'html') && sniff !== 'text') throw new SourceImportError('The file bytes are not readable text.', 'unsupported_type');
  return info;
}
