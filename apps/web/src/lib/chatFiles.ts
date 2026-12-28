/**
 * Chat attachment transport (Phase 1). The server re-validates everything;
 * classification/scaling math lives in the pure `attachmentModel` module.
 * Images are compressed and PDFs text-extracted client-side before upload;
 * public GitHub repos can be ingested as context text.
 */
import { apiPost } from './api';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  IMAGE_TARGET_BYTES, extensionOf, scaledImageDimensions,
  type AttachmentKind,
} from './attachmentModel';

export {
  ATTACH_ACCEPT, IMAGE_DECODED_CAP, IMAGE_MAX_DIMENSION, IMAGE_TARGET_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE, MAX_TUTORIALS_PER_MESSAGE, PDF_DECODED_CAP, TEXT_DECODED_CAP,
  classifyFile, extensionOf, kindForExtension, scaledImageDimensions,
} from './attachmentModel';
export type { AttachmentKind, FileVerdict } from './attachmentModel';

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

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

/* ------------------------------------------------- client-side ingestion */

/**
 * Compress an image to <=1024px WebP (<180KB target) in the browser so the
 * vision turn stays cheap on phones. Falls back to the original file when
 * canvas/WebP is unavailable.
 */
export async function compressImageFile(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = scaledImageDimensions(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    for (const quality of [0.82, 0.7, 0.58]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
      if (blob && (blob.size <= IMAGE_TARGET_BYTES || quality === 0.58)) return blob;
    }
    return file;
  } catch {
    return file;
  }
}

/** Extract text layer from a PDF in-browser (pdf.js worker); capped output. */
export async function extractPdfText(file: File, maxChars = 12_000): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const data = new Uint8Array(await file.arrayBuffer());
  const document = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  let total = 0;
  const pageCount = Math.min(document.numPages, 40);
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item: any) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) { pages.push(text); total += text.length + 2; }
    if (total >= maxChars) break;
  }
  await (document as any).destroy?.().catch(() => undefined);
  return pages.join('\n\n').slice(0, maxChars);
}

export interface GitHubRepoText {
  name: string;
  text: string;
  repo: string;
}

function parseGitHubRepoUrl(url: string): { owner: string; repo: string } {
  const match = String(url || '').match(/github\.com[/:]([^/\s]+)\/([^/\s#?]+?)(?:\.git)?(?:[/#?]|$)/i);
  if (!match) throw new Error('Paste a public GitHub repo URL like https://github.com/owner/repo.');
  return { owner: match[1], repo: match[2] };
}

/** Fetch a public repo's README + file tree client-side (GitHub REST). */
export async function fetchGitHubRepoText(url: string): Promise<GitHubRepoText> {
  const { owner, repo } = parseGitHubRepoUrl(url);
  const headers = { accept: 'application/vnd.github+json' };
  const repoResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { headers });
  if (!repoResponse.ok) throw new Error('That GitHub repo could not be read — check the URL and that it is public.');
  const info: any = await repoResponse.json();
  const branch = String(info.default_branch || 'main');
  let readme = '';
  try {
    const readmeResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`, {
      headers: { accept: 'application/vnd.github.raw+json' },
    });
    if (readmeResponse.ok) readme = await readmeResponse.text();
  } catch { /* tree-only context is still useful */ }
  let treeLines: string[] = [];
  try {
    const treeResponse = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers },
    );
    if (treeResponse.ok) {
      const tree: any = await treeResponse.json();
      treeLines = (tree.tree || [])
        .filter((entry: any) => entry.type === 'blob')
        .slice(0, 300)
        .map((entry: any) => entry.path);
    }
  } catch { /* README-only context */ }
  const text = [
    `# ${owner}/${repo}`,
    info.description ? String(info.description) : '',
    treeLines.length ? `## Files\n${treeLines.join('\n')}` : '',
    readme ? `## README\n${readme.slice(0, 6000)}` : '',
  ].filter(Boolean).join('\n\n').slice(0, 12_000);
  if (!text.trim()) throw new Error('That repo had no readable README or files.');
  return { name: `${repo}.md`, text, repo: `${owner}/${repo}` };
}

/** Upload already-extracted text (PDF/GitHub ingestion) as a .txt attachment. */
export async function uploadTextAttachment(name: string, text: string): Promise<UploadedAttachment> {
  const bytes = new TextEncoder().encode(text.slice(0, 512 * 1024));
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return apiPost('/api/chat/attachments', { name, mime: 'text/plain', dataBase64: btoa(binary) });
}

/* -------------------------------------------------------------- transport */

/** Chunked base64 encode (no spread — a 2 MB image would blow the stack). */
export async function fileToBase64(file: File | Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  }
  return btoa(binary);
}

/**
 * Stage one file server-side. Images are compressed and PDFs text-extracted
 * client-side first; everything else uploads as-is for server validation.
 */
export async function uploadAttachment(file: File): Promise<UploadedAttachment> {
  if (file.type.startsWith('image/')) {
    const compressed = await compressImageFile(file);
    const isWebp = compressed.type === 'image/webp';
    return apiPost('/api/chat/attachments', {
      name: isWebp ? file.name.replace(/\.[^.]+$/, '.webp') : file.name,
      mime: compressed.type || file.type,
      dataBase64: await fileToBase64(compressed),
    });
  }
  if (extensionOf(file.name) === '.pdf') {
    let text: string;
    try {
      text = await extractPdfText(file);
    } catch {
      throw new Error('That PDF could not be read — it may be scanned images without a text layer. Paste the text instead.');
    }
    if (!text.trim()) throw new Error('That PDF has no readable text layer — paste the text instead.');
    return uploadTextAttachment(file.name.replace(/\.pdf$/i, '.txt'), text);
  }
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
