/**
 * Structure-first chunking: prose splits at ~3000 chars with 200-char
 * overlap; code/table sections stay intact up to 8000 chars. Each chunk
 * carries an anchor locator, prev/next links and a content hash.
 */
import { createHash } from 'node:crypto';
import type { SectionDraft, StoredChunk } from './schemas.js';
import { MAX_CHUNK_TEXT_BYTES_PER_VERSION } from './policy.js';

export const PROSE_CHUNK_CHARS = 3000;
export const CODE_CHUNK_CHARS = 8000;
export const CHUNK_OVERLAP_CHARS = 200;

function splitProse(text: string, maxChars: number, overlap: number): string[] {
  if (text.length <= maxChars) return [text];
  const out: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + maxChars);
    if (end < text.length) {
      const window = text.slice(start, end);
      const paraBreak = window.lastIndexOf('\n\n');
      const sentenceBreak = Math.max(window.lastIndexOf('. '), window.lastIndexOf('? '), window.lastIndexOf('! '));
      const cut = paraBreak >= maxChars * 0.4 ? paraBreak : sentenceBreak >= maxChars * 0.4 ? sentenceBreak + 1 : end;
      end = start + cut;
    }
    const piece = text.slice(start, end).trim();
    if (piece) out.push(piece);
    if (end >= text.length) break;
    let nextStart = Math.max(start + 1, end - overlap);
    const space = text.indexOf(' ', nextStart);
    if (space > 0 && space < end) nextStart = space + 1;
    start = nextStart;
  }
  return out;
}

function splitCode(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const lines = text.split('\n');
  const out: string[] = [];
  let cur: string[] = [];
  let curLen = 0;
  for (const line of lines) {
    if (line.length > maxChars) {
      if (cur.length) { out.push(cur.join('\n')); cur = []; curLen = 0; }
      for (let i = 0; i < line.length; i += maxChars) out.push(line.slice(i, i + maxChars));
      continue;
    }
    if (curLen + line.length + 1 > maxChars && cur.length) { out.push(cur.join('\n')); cur = []; curLen = 0; }
    cur.push(line);
    curLen += line.length + 1;
  }
  if (cur.length) out.push(cur.join('\n'));
  return out;
}

export type ChunkResult = { chunks: Omit<StoredChunk, 'createdAt'>[]; truncated: boolean };

export function chunkSections(
  sections: SectionDraft[],
  ids: { sourceId: string; ownerId: string; versionId: string },
): ChunkResult {
  const raw: Array<Omit<StoredChunk, 'prevId' | 'nextId' | 'createdAt'>> = [];
  let totalChars = 0;
  let truncated = false;
  sections.forEach((section, sectionIndex) => {
    if (truncated) return;
    const isCode = section.kind === 'code';
    const pieces = isCode ? splitCode(section.text, CODE_CHUNK_CHARS) : splitProse(section.text, PROSE_CHUNK_CHARS, CHUNK_OVERLAP_CHARS);
    for (const piece of pieces) {
      if (totalChars + piece.length > MAX_CHUNK_TEXT_BYTES_PER_VERSION) { truncated = true; break; }
      totalChars += piece.length;
      const index = raw.length;
      raw.push({
        id: `${ids.versionId}-c${index}`,
        sourceId: ids.sourceId,
        ownerId: ids.ownerId,
        versionId: ids.versionId,
        index,
        text: piece,
        locator: section.locator,
        sectionPath: [...(section.locator.headingPath || [section.title].filter(Boolean))],
        sectionIndex,
        tokenEst: Math.max(1, Math.ceil(piece.length / 4)),
        hash: createHash('sha256').update(piece).digest('hex').slice(0, 16),
      });
    }
  });
  const chunks = raw.map((c, i) => ({
    ...c,
    ...(i > 0 ? { prevId: raw[i - 1].id } : {}),
    ...(i < raw.length - 1 ? { nextId: raw[i + 1].id } : {}),
  }));
  return { chunks, truncated };
}
