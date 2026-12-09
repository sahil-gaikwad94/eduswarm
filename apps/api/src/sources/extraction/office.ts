/**
 * DOCX/PPTX extraction with proven libraries: mammoth for DOCX (HTML
 * output walked with linkedom), JSZip + fast-xml-parser for PPTX slide
 * XML. Only document XML is read; macro parts (vbaProject.bin) are
 * detected by name, warned about, and never read or executed.
 */
import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import mammoth from 'mammoth';
import { parseHTML } from 'linkedom';
import { sanitizeExtractedText, type SectionDraft } from '../schemas.js';
import { SourceImportError } from '../policy.js';

const MACRO_WARNING = 'macro_content_ignored';
const MAX_SLIDES_EXTRACTED = 500;
const MAX_SLIDE_TEXT_CHARS = 50_000;
// Zip-bomb posture: JSZip reports each entry's declared uncompressed size
// from the central directory WITHOUT inflating. Reject absurd declarations
// (and entry counts) before any decompression or XML parse happens — a
// 31 KB PPTX otherwise expands to a 30 MB slide string and ~1 GB RSS.
// Declared sizes can lie in a hand-crafted archive; post-decompression
// length checks below still bound what reaches the parsers.
const MAX_ZIP_ENTRIES = 10_000;
const MAX_SLIDE_XML_BYTES = 5 * 1024 * 1024;
const MAX_SLIDES_XML_TOTAL_BYTES = 25 * 1024 * 1024;
const MAX_DOCX_XML_ENTRY_BYTES = 20 * 1024 * 1024;
const MAX_DOCX_XML_TOTAL_BYTES = 50 * 1024 * 1024;

function declaredUncompressedSize(file: JSZip.JSZipObject): number {
  const n = Number((file as any)?._data?.uncompressedSize || 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function readBoundedEntryText(file: JSZip.JSZipObject, maxBytes: number): Promise<string> {
  if (declaredUncompressedSize(file) > maxBytes) {
    throw new SourceImportError('This Office file contains an oversized document part.', 'too_large');
  }
  const xml = await file.async('string');
  if (xml.length > maxBytes) {
    throw new SourceImportError('This Office file contains an oversized document part.', 'too_large');
  }
  return xml;
}

function cleanInline(text: string): string {
  return sanitizeExtractedText(String(text || '').replace(/\s+/g, ' '));
}

async function loadZip(buffer: Buffer): Promise<JSZip> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new SourceImportError('This Office file could not be read.', 'corrupt_file');
  }
  if (Object.keys(zip.files).length > MAX_ZIP_ENTRIES) {
    throw new SourceImportError('This Office file has too many parts to read safely.', 'too_large');
  }
  return zip;
}

function hasMacroPart(zip: JSZip): boolean {
  return Object.keys(zip.files).some((name) => /vbaProject/i.test(name));
}

// ------------------------------------------------------------------- DOCX

export async function extractDocx(buffer: Buffer): Promise<{ sections: SectionDraft[]; warnings: string[] }> {
  const warnings: string[] = [];
  const zip = await loadZip(buffer);
  if (hasMacroPart(zip)) warnings.push(MACRO_WARNING);
  // Bound mammoth's decompression: total declared XML+rels size and the
  // document part itself must be sane BEFORE mammoth inflates anything.
  // (Non-XML parts such as media are never read by the extractor.)
  let docxXmlTotal = 0;
  for (const [name, file] of Object.entries(zip.files)) {
    if (!/\.(xml|rels)$/i.test(name)) continue;
    const sz = declaredUncompressedSize(file);
    if (sz > MAX_DOCX_XML_ENTRY_BYTES) throw new SourceImportError('This DOCX contains an oversized document part.', 'too_large');
    docxXmlTotal += sz;
    if (docxXmlTotal > MAX_DOCX_XML_TOTAL_BYTES) throw new SourceImportError('This DOCX contains too much document XML to read safely.', 'too_large');
  }

  let html: string;
  try {
    // Node build of mammoth takes { buffer }; { arrayBuffer } is the
    // browser-build input and is rejected by the Node unzipper.
    const result = await mammoth.convertToHtml({ buffer });
    html = result.value || '';
  } catch {
    throw new SourceImportError('This DOCX could not be read.', 'corrupt_file');
  }
  if (!html.trim()) {
    throw new SourceImportError('This DOCX has no readable document body.', 'unsupported_type');
  }

  // linkedom treats a bare fragment as document-level siblings; wrap it
  // in a full document so body children are the mammoth blocks in order.
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  const sections: SectionDraft[] = [];
  let title = 'Document';
  let headingPath: string[] = [];
  let paras: string[] = [];
  const flush = () => {
    const body = paras.join('\n\n').trim();
    if (body) sections.push({ title, text: body, locator: { headingPath: [...headingPath], paragraphIndex: sections.length }, kind: 'prose' });
    paras = [];
  };

  const walk = (node: any): void => {
    for (const el of Array.from(node.children || []) as any[]) {
      const tag = String(el.tagName || '').toLowerCase();
      if (/^h[1-6]$/.test(tag)) {
        const text = cleanInline(el.textContent || '');
        if (!text) continue;
        flush();
        const level = Number(tag[1]);
        title = text.slice(0, 300);
        headingPath.length = Math.max(0, level - 1);
        headingPath[level - 1] = title;
        headingPath.length = level;
        continue;
      }
      if (tag === 'table') {
        const rows = Array.from(el.querySelectorAll('tr') as any[]).map((row: any) =>
          Array.from(row.children as any[])
            .map((cell: any) => cleanInline(cell.textContent || ''))
            .filter(Boolean)
            .join(' | '));
        const text = rows.filter(Boolean).join('\n');
        if (text) paras.push(text);
        continue;
      }
      if (tag === 'p' || tag === 'blockquote' || tag === 'li') {
        const text = cleanInline(el.textContent || '');
        if (text) paras.push(text);
        continue;
      }
      // Containers (ul/ol/div/section/...): descend in document order.
      walk(el);
    }
  };
  walk(document.body);
  flush();

  if (!sections.length) {
    throw new SourceImportError('This DOCX has no readable document body.', 'unsupported_type');
  }
  return { sections, warnings };
}

// ------------------------------------------------------------------- PPTX

const xmlParser = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true });

function nodeText(node: unknown): string {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join('');
  if (typeof node === 'object') {
    const record = node as Record<string, unknown>;
    let out = '';
    if ('#text' in record) out += nodeText(record['#text']);
    for (const [key, value] of Object.entries(record)) {
      if (key.startsWith('@_') || key === '#text') continue;
      out += nodeText(value);
    }
    return out;
  }
  return '';
}

/** Text of every `tag` node under `node`, in document order. */
function collectTagText(node: unknown, tag: string, out: string[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectTagText(item, tag, out);
    return;
  }
  if (!node || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key.startsWith('@_')) continue;
    if (key === tag) {
      // Repeated elements parse as an array: one entry per paragraph.
      if (Array.isArray(value)) for (const item of value) out.push(nodeText(item));
      else out.push(nodeText(value));
    } else collectTagText(value, tag, out);
  }
}

/** Paragraph lines (a:p) from every text body (txBody) in a slide tree. */
function slideParagraphs(root: unknown): string[] {
  const bodies: unknown[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (key.startsWith('@_')) continue;
      if (key === 'txBody') bodies.push(value);
      else visit(value);
    }
  };
  visit(root);
  const lines: string[] = [];
  for (const body of bodies) {
    const paras: string[] = [];
    collectTagText(body, 'p', paras);
    for (const para of paras) {
      const line = sanitizeExtractedText(para);
      if (line) lines.push(line);
    }
  }
  return lines;
}

function slideText(xml: string): string {
  let parsed: unknown;
  try {
    parsed = xmlParser.parse(xml);
  } catch {
    return '';
  }
  return slideParagraphs(parsed).join('\n');
}

export async function extractPptx(buffer: Buffer): Promise<{ sections: SectionDraft[]; warnings: string[] }> {
  const zip = await loadZip(buffer);
  const warnings: string[] = [];
  if (hasMacroPart(zip)) warnings.push(MACRO_WARNING);

  const slideNames = Object.keys(zip.files)
    .map((n) => /^ppt\/slides\/slide(\d+)\.xml$/.exec(n))
    .filter((x): x is RegExpExecArray => !!x)
    .sort((a, b) => Number(a[1]) - Number(b[1]));
  if (!slideNames.length) throw new SourceImportError('This PPTX has no readable slides.', 'unsupported_type');
  if (slideNames.length > MAX_SLIDES_EXTRACTED) {
    warnings.push(`Only the first ${MAX_SLIDES_EXTRACTED} of ${slideNames.length} slides were extracted.`);
  }

  const sections: SectionDraft[] = [];
  let slidesXmlTotal = 0;
  for (const match of slideNames.slice(0, MAX_SLIDES_EXTRACTED)) {
    const n = Number(match[1]);
    const file = zip.file(match[0]);
    if (!file) continue;
    let xml: string;
    try {
      xml = await readBoundedEntryText(file, MAX_SLIDE_XML_BYTES);
    } catch (error) {
      if (error instanceof SourceImportError) throw error;
      throw new SourceImportError('This PPTX could not be read.', 'corrupt_file');
    }
    slidesXmlTotal += declaredUncompressedSize(file);
    if (slidesXmlTotal > MAX_SLIDES_XML_TOTAL_BYTES) throw new SourceImportError('This PPTX contains too much slide XML to read safely.', 'too_large');
    const text = slideText(xml).slice(0, MAX_SLIDE_TEXT_CHARS);
    if (text) {
      const firstLine = text.split('\n').find(Boolean) || `Slide ${n}`;
      sections.push({ title: firstLine.slice(0, 120), text, locator: { slide: n, headingPath: [`Slide ${n}`] }, kind: 'prose' });
    }
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${n}.xml`);
    if (notesFile) {
      let notesXml = '';
      try { notesXml = await readBoundedEntryText(notesFile, MAX_SLIDE_XML_BYTES); } catch { notesXml = ''; }
      slidesXmlTotal += declaredUncompressedSize(notesFile);
      if (slidesXmlTotal > MAX_SLIDES_XML_TOTAL_BYTES) throw new SourceImportError('This PPTX contains too much slide XML to read safely.', 'too_large');
      const noteText = slideText(notesXml).slice(0, MAX_SLIDE_TEXT_CHARS);
      if (noteText) sections.push({ title: `Notes for slide ${n}`, text: noteText, locator: { slide: n, part: 'notes', headingPath: [`Slide ${n}`, 'Notes'] }, kind: 'prose' });
    }
  }
  return { sections, warnings };
}

const OFFICE_DEADLINE_MS = 30_000;

export async function extractOffice(buffer: Buffer, kind: 'docx' | 'pptx'): Promise<{ sections: SectionDraft[]; warnings: string[] }> {
  // Same 30s race as PDF extraction (audit M6): a hostile DOCX must not hold
  // the import job forever. Promise.race bounds the wait only — it does not
  // cancel mammoth/JSZip CPU work already in flight (documented residual).
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new SourceImportError('Office extraction timed out.', 'extraction_timeout')), OFFICE_DEADLINE_MS);
  });
  try {
    return await Promise.race([kind === 'docx' ? extractDocx(buffer) : extractPptx(buffer), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
