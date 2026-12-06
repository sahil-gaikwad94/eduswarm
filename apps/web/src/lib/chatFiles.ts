/**
 * Client mirror of the chat attachment contract (docs/wiki/agent-chat-design
 * §6.5). The server re-validates everything; these constants only give
 * instant, per-file feedback before the upload round-trip.
 */
import { apiPost } from './api';

export const MAX_ATTACHMENTS_PER_MESSAGE = 3;
export const MAX_TUTORIALS_PER_MESSAGE = 3;
export const TEXT_DECODED_CAP = 512 * 1024;
export const IMAGE_DECODED_CAP = 2 * 1024 * 1024;

export type AttachmentKind = 'text' | 'code' | 'json' | 'image';

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.c', '.h', '.cpp', '.cs',
  '.go', '.rs', '.sql', '.css', '.sh', '.html',
]);
const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif',
};

export const ATTACH_ACCEPT = [
  '.txt', '.md', ...CODE_EXTENSIONS, '.json', ...Object.keys(IMAGE_MIME_BY_EXTENSION),
].join(',');

export type UploadedAttachment = {
  id: string; name: string; kind: AttachmentKind; mime: string; size: number;
  extractedChars: number; preview: string;
  image: { dataUrl: string; width: number; height: number } | null;
  expiresAt: string;
};

/** A file staged in the composer, before it rides on a message. */
export type StagedFile = {
  clientId: string;
  name: string;
  kind: AttachmentKind | null;
  mime: string;
  size: number;
  status: 'uploading' | 'ready' | 'error';
  attachmentId?: string;
  /** Local objectURL for the staged image thumbnail (never sent anywhere). */
  objectUrl?: string;
  error?: string;
};

/** Attachment/tutorial refs as persisted on a transcript user bubble. */
export type DeanAttachmentRef = {
  id: string; name: string; kind: string; mime: string; size: number;
  extractedChars?: number;
  imageDataUrl?: string;
  /** Local-only thumbnail for a just-sent image (the staged objectURL). */
  objectUrl?: string;
  width?: number; height?: number;
};
export type DeanTutorialRef = { topicId: string; title: string; module?: string };

/* ------------------------------------------------------------ plain copy */

const CODE_COPY: Record<string, string> = {
  ATTACHMENT_TYPE_NOT_ALLOWED: 'That file type is not supported. Attach a .txt, .md, code, .json or image file.',
  ATTACHMENT_TOO_LARGE: 'That file is too large to attach.',
  ATTACHMENT_CORRUPT: 'That attachment could not be read — please re-attach the file.',
  ATTACHMENT_TOO_MANY_STAGED: 'You already have 10 attachments staged — send or remove one first.',
  ATTACHMENT_TOO_MANY: 'Attach at most 3 files to one message.',
  ATTACHMENT_NOT_FOUND: 'That attachment is no longer available — please attach it again.',
  TUTORIAL_NOT_FOUND: 'That tutorial was not found.',
  TUTORIAL_TOO_MANY: 'Attach at most 3 tutorials to one message.',
};

export function attachmentErrorCopy(code: string | undefined, fallback = ''): string {
  return (code && CODE_COPY[code]) || fallback;
}

/** Map any upload failure to the server's plain reason (by stable code). */
export function attachmentErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code && CODE_COPY[code]) return CODE_COPY[code];
  const message = (error as Error)?.message;
  if (message && !/^Request failed \(\d+\)$/.test(message)) return message;
  return 'That attachment could not be uploaded — please try again.';
}

/* --------------------------------------------------------- classification */

export function extensionOf(name: string): string {
  const clean = String(name || '').split(/[\\/]/).pop() || '';
  const dot = clean.lastIndexOf('.');
  return dot > 0 ? clean.slice(dot).toLowerCase() : '';
}

export function kindForExtension(extension: string): AttachmentKind | null {
  if (extension === '.txt' || extension === '.md') return 'text';
  if (extension === '.json') return 'json';
  if (CODE_EXTENSIONS.has(extension)) return 'code';
  if (IMAGE_MIME_BY_EXTENSION[extension]) return 'image';
  return null;
}

function mimeAllowedForPair(kind: AttachmentKind, extension: string, mime: string): boolean {
  if (!mime) return true; // advisory: browsers leave .md/.ts types blank — the server re-derives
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

/** Local mirror of the server pair rule (§6.5): extension AND mime must fit. */
export function classifyFile(name: string, mime: string, size: number): FileVerdict {
  const clean = String(name || '').split(/[\\/]/).pop() || '';
  const parts = clean.split('.');
  const extension = extensionOf(clean);
  // Double extensions (x.php.jpg) and extensionless names fail the pair rule.
  if (!clean || parts.length !== 2 || !extension) {
    return { ok: false, error: CODE_COPY.ATTACHMENT_TYPE_NOT_ALLOWED };
  }
  const kind = kindForExtension(extension);
  if (!kind) {
    return {
      ok: false,
      error: extension === '.pdf'
        ? 'PDF text extraction isn’t supported yet — paste the text or attach .md/.txt.'
        : CODE_COPY.ATTACHMENT_TYPE_NOT_ALLOWED,
    };
  }
  if (!mimeAllowedForPair(kind, extension, String(mime || '').split(';')[0].trim().toLowerCase())) {
    return { ok: false, error: CODE_COPY.ATTACHMENT_TYPE_NOT_ALLOWED };
  }
  const cap = kind === 'image' ? IMAGE_DECODED_CAP : TEXT_DECODED_CAP;
  if (size > cap) {
    return {
      ok: false,
      error: kind === 'image'
        ? 'That image is too large — images can be at most 2 MB.'
        : 'That file is too large — text and code files can be at most 512 KB.',
    };
  }
  return { ok: true, kind };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

/* -------------------------------------------------------------- transport */

/** Chunked base64 encode (no spread — a 2 MB image would blow the stack). */
export async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  }
  return btoa(binary);
}

/** Stage one file server-side; validates + extracts there, returns its id. */
export async function uploadAttachment(file: File): Promise<UploadedAttachment> {
  const dataBase64 = await fileToBase64(file);
  return apiPost('/api/chat/attachments', {
    name: file.name,
    mime: file.type || undefined,
    dataBase64,
  });
}

/* ----------------------------------------------------------- paste / drop */

/** Files carried by a drop or a clipboard paste (either event shape works). */
export function filesFromDataTransfer(data: DataTransfer | null | undefined): File[] {
  if (!data) return [];
  if (data.files?.length) return [...data.files];
  const files: File[] = [];
  for (const item of [...(data.items || [])]) {
    if (item.kind === 'file') {
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  return files;
}

export function filesFromDrop(event: React.DragEvent): File[] {
  return filesFromDataTransfer(event.dataTransfer);
}

export function filesFromPaste(event: React.ClipboardEvent): File[] {
  return filesFromDataTransfer(event.clipboardData);
}

/** True when a drag payload looks like it carries files (for the overlay). */
export function dragCarriesFiles(event: React.DragEvent): boolean {
  return [...(event.dataTransfer?.types || [])].includes('Files');
}
