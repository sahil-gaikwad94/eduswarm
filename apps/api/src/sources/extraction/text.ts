/**
 * Plain text / Markdown / code extraction. Structure-first: Markdown
 * headings become sections; code keeps line-range locators; plain text is
 * grouped by blank-line paragraphs. Control characters are sanitized.
 */
import { sanitizeExtractedText, type SectionDraft } from '../schemas.js';

export type TextKind = 'markdown' | 'text' | 'code';

export function extractTextSections(raw: string, opts: { kind: TextKind; filename?: string }): SectionDraft[] {
  const text = sanitizeExtractedText(String(raw || ''));
  if (!text) return [];
  if (opts.kind === 'code') {
    const lines = text.split('\n');
    const sections: SectionDraft[] = [];
    const CHUNK_LINES = 400;
    for (let i = 0; i < lines.length; i += CHUNK_LINES) {
      const slice = lines.slice(i, i + CHUNK_LINES);
      sections.push({
        title: opts.filename || 'Code',
        text: slice.join('\n'),
        locator: { filePath: opts.filename || undefined, lineStart: i + 1, lineEnd: i + slice.length },
        kind: 'code',
      });
    }
    return sections;
  }
  const lines = text.split('\n');
  const sections: SectionDraft[] = [];
  let title = sanitizeExtractedText(opts.filename || '') || (opts.kind === 'markdown' ? 'Document' : 'Text');
  let headingPath: string[] = [];
  let paras: string[] = [];
  let paraIndex = 0;
  const flush = () => {
    const body = paras.join('\n\n').trim();
    if (body) sections.push({ title, text: body, locator: { headingPath: [...headingPath], paragraphIndex: sections.length }, kind: 'prose' });
    paras = [];
  };
  for (const line of lines) {
    const heading = opts.kind === 'markdown' ? line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/) : null;
    if (heading) {
      flush();
      const level = heading[1].length;
      const h = heading[2].trim().slice(0, 300);
      title = h;
      headingPath.length = Math.max(0, level - 1);
      headingPath[level - 1] = h;
      headingPath.length = level;
      continue;
    }
    if (!line.trim()) continue;
    paras.push(line.trim());
    paraIndex += 1;
    if (paras.join('\n').length > 6000) flush();
  }
  flush();
  return sections.filter((s) => s.text.trim());
}

/** Code files from a repo: one section per line-range chunk of the file. */
export function extractCodeFileSections(content: string, filePath: string): SectionDraft[] {
  return extractTextSections(content, { kind: 'code', filename: filePath });
}
