/**
 * Pure attachment model (Phase 1): extension/mime pair classification and
 * image scaling math, mirrored from the server contract. Dependency-free so
 * it is unit-testable outside Vite; `chatFiles.ts` owns the transport.
 */

export const MAX_ATTACHMENTS_PER_MESSAGE = 3;
export const MAX_TUTORIALS_PER_MESSAGE = 3;
export const TEXT_DECODED_CAP = 512 * 1024;
export const IMAGE_DECODED_CAP = 2 * 1024 * 1024;
export const PDF_DECODED_CAP = 12 * 1024 * 1024;
export const IMAGE_MAX_DIMENSION = 1024;
export const IMAGE_TARGET_BYTES = 180 * 1024;

export type AttachmentKind = 'text' | 'code' | 'json' | 'image' | 'pdf';

export const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.c', '.h', '.cpp', '.cs',
  '.go', '.rs', '.sql', '.css', '.sh', '.html',
]);
export const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif',
};

export const ATTACH_ACCEPT = [
  '.txt', '.md', '.pdf', ...CODE_EXTENSIONS, '.json', ...Object.keys(IMAGE_MIME_BY_EXTENSION),
].join(',');

const TYPE_NOT_ALLOWED = 'That file type is not supported. Attach a .txt, .md, code, .json or image file.';

export function extensionOf(name: string): string {
  const clean = String(name || '').split(/[\\/]/).pop() || '';
  const dot = clean.lastIndexOf('.');
  return dot > 0 ? clean.slice(dot).toLowerCase() : '';
}

export function kindForExtension(extension: string): AttachmentKind | null {
  if (extension === '.txt' || extension === '.md') return 'text';
  if (extension === '.json') return 'json';
  if (extension === '.pdf') return 'pdf';
  if (CODE_EXTENSIONS.has(extension)) return 'code';
  if (IMAGE_MIME_BY_EXTENSION[extension]) return 'image';
  return null;
}

function mimeAllowedForPair(kind: AttachmentKind, extension: string, mime: string): boolean {
  if (!mime) return true; // advisory: browsers leave .md/.ts types blank — the server re-derives
  if (kind === 'pdf') return mime === 'application/pdf';
  if (kind === 'text') return mime === 'text/plain' || mime === 'text/markdown';
  if (kind === 'json') return mime === 'application/json' || mime === 'text/plain';
  if (kind === 'code') {
    return mime.startsWith('text/x-')
      || ['text/plain', 'text/html', 'text/javascript', 'application/javascript',
        'text/typescript', 'application/typescript', 'text/css'].includes(mime);
  }
  const canonical = IMAGE_MIME_BY_EXTENSION[extension];
  return mime === canonical || (canonical === 'image/jpeg' && mime === 'image/jpg');
}

export type FileVerdict =
  | { ok: true; kind: AttachmentKind }
  | { ok: false; error: string };

/** Local mirror of the server pair rule: extension AND mime must fit. */
export function classifyFile(name: string, mime: string, size: number): FileVerdict {
  const clean = String(name || '').split(/[\\/]/).pop() || '';
  const parts = clean.split('.');
  const extension = extensionOf(clean);
  if (!clean || parts.length !== 2 || !extension) {
    return { ok: false, error: TYPE_NOT_ALLOWED };
  }
  const kind = kindForExtension(extension);
  if (!kind) {
    return { ok: false, error: TYPE_NOT_ALLOWED };
  }
  if (!mimeAllowedForPair(kind, extension, String(mime || '').split(';')[0].trim().toLowerCase())) {
    return { ok: false, error: TYPE_NOT_ALLOWED };
  }
  const cap = kind === 'image' ? IMAGE_DECODED_CAP : kind === 'pdf' ? PDF_DECODED_CAP : TEXT_DECODED_CAP;
  if (size > cap) {
    return {
      ok: false,
      error: kind === 'image'
        ? 'That image is too large — images can be at most 2 MB.'
        : kind === 'pdf'
          ? 'That PDF is too large — PDFs can be at most 12 MB.'
          : 'That file is too large — text and code files can be at most 512 KB.',
    };
  }
  return { ok: true, kind };
}

/** Longest-side-preserving scale target (pure; unit-tested). */
export function scaledImageDimensions(width: number, height: number, maxDimension = IMAGE_MAX_DIMENSION): { width: number; height: number } {
  const w = Math.max(1, Math.round(width) || 1);
  const h = Math.max(1, Math.round(height) || 1);
  const longest = Math.max(w, h);
  if (longest <= maxDimension) return { width: w, height: h };
  const scale = maxDimension / longest;
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}
