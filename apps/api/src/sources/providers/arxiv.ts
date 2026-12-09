/**
 * arXiv import: abs page metadata (title/authors/abstract/categories,
 * DOI, version preserved) plus optional full PDF through the same PDF
 * pipeline when options.pdf is set. Abstracts are metadata, never
 * silently presented as the full paper.
 */
import { sanitizeText } from '../../discovery/schemas.js';
import { decodeHtmlEntities, stripHtmlNoise } from '../extraction/html.js';
import { extractPdf, PdfError } from '../extraction/pdf.js';
import { MAX_URL_PDF_BYTES, SourceImportError } from '../policy.js';
import { sanitizeExtractedText, type SectionDraft } from '../schemas.js';
import { fetchTextViaGuarded, fetchViaGuarded, parseArxivId, type ProviderDraft, type ProviderFetchCtx } from './web.js';

export type ArxivImportResult = ProviderDraft & { arxivId: string; version?: string; pdfError?: string };

function field(html: string, label: string): string {
  const m = new RegExp(`<span[^>]*class=["'][^"']*${label}[^"']*["'][^>]*>([\\s\\S]*?)<\\/span>`, 'i').exec(html);
  return m ? sanitizeExtractedText(decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' '))) : '';
}

export function parseArxivAbsPage(html: string): {
  title: string; authors: string[]; abstract: string; categories: string[]; subjects?: string; doi?: string; version?: string; submitted?: string;
} {
  const title = field(html, 'title') || sanitizeText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, ' ').trim() || '', 300);
  const abstractBlock = /<blockquote[^>]*class=["'][^"']*abstract[^"']*["'][^>]*>([\s\S]*?)<\/blockquote>/i.exec(html)?.[1];
  const abstract = (abstractBlock
    ? sanitizeExtractedText(decodeHtmlEntities(abstractBlock.replace(/<[^>]+>/g, ' ')))
    : field(html, 'abstract')).replace(/^Abstract:\s*/i, '');
  const authors = [...html.matchAll(/<a[^>]*href=["']\/a\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map((m) => sanitizeExtractedText(decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' ')))).filter(Boolean).slice(0, 20);
  const categories = [...html.matchAll(/<a[^>]*href=["']\/list\/([^/"']+)\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map((m) => sanitizeExtractedText(decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ')))).filter(Boolean).slice(0, 10);
  const doi = /(?:doi[:\s]*)(10\.\d{4,9}\/[^\s<>"']+)/i.exec(stripHtmlNoise(html))?.[1]?.replace(/[.,;]+$/, '');
  const versionMatch = /\((v\d+)\)/.exec(html) || /\[Submitted[^\]]*\]\s*(\(v\d+\))?/i.exec(html);
  const version = versionMatch?.[1] ? versionMatch[1].replace(/[()]/g, '') : undefined;
  const submitted = sanitizeText(/<div[^>]*class=["'][^"']*dateline[^"']*["'][^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1]?.replace(/<[^>]+>/g, ' ').trim() || '', 200) || undefined;
  return { title, authors, abstract, categories, doi, version, submitted };
}

export async function importArxiv(ctx: ProviderFetchCtx, rawUrl: string, opts: { pdf?: boolean } = {}): Promise<ArxivImportResult> {
  const parsed = parseArxivId(rawUrl);
  if (!parsed) throw new SourceImportError('That is not an arXiv abs/paper URL.', 'invalid_url');
  const absUrl = `https://arxiv.org/abs/${parsed.id}${parsed.version || ''}`;
  const page = await fetchTextViaGuarded(ctx, absUrl, 512 * 1024, { headers: { accept: 'text/html' } });
  const meta = parseArxivAbsPage(page.text);
  const version = meta.version || parsed.version;
  const warnings: string[] = [];
  const sections: SectionDraft[] = [];
  if (meta.abstract) {
    sections.push({ title: 'Abstract', text: meta.abstract, locator: { headingPath: ['Abstract'], paragraphIndex: 0 }, kind: 'prose' });
  }
  if (meta.title) {
    sections.push({
      title: 'Bibliographic details',
      text: [meta.title, meta.authors.length ? `Authors: ${meta.authors.join(', ')}` : '', meta.categories.length ? `Categories: ${meta.categories.join(', ')}` : '', meta.doi ? `DOI: ${meta.doi}` : '', version ? `Version: ${version}` : ''].filter(Boolean).join('\n'),
      locator: { headingPath: ['Bibliographic details'], paragraphIndex: sections.length },
      kind: 'prose',
    });
  }
  let storageBody: Buffer = Buffer.from(JSON.stringify({ arxivId: parsed.id, version, ...meta, fetchedAt: new Date().toISOString() }), 'utf8');
  let pdfError: string | undefined;
  if (opts.pdf) {
    try {
      const pdfUrl = `https://arxiv.org/pdf/${parsed.id}${version || ''}`;
      const pdf = await fetchViaGuarded(ctx, pdfUrl, MAX_URL_PDF_BYTES, { headers: { accept: 'application/pdf' } });
      const extracted = await extractPdf(pdf.buffer);
      if (!extracted.sections.length) {
        pdfError = 'scan_only';
        warnings.push('The arXiv PDF yielded no extractable text (scan-only or image-based); only the abstract and metadata were imported.');
      } else {
        sections.push(...extracted.sections);
        storageBody = pdf.buffer;
      }
    } catch (error) {
      pdfError = error instanceof PdfError ? error.code : error instanceof SourceImportError ? error.failureClass : 'http_error';
      warnings.push(`The arXiv PDF could not be imported (${pdfError}); abstract and metadata only.`);
    }
  } else {
    warnings.push('Abstract and metadata only — the full PDF was not fetched. Re-import with PDF enabled to include it.');
  }
  return {
    title: meta.title || `arXiv:${parsed.id}`,
    canonicalUrl: `https://arxiv.org/abs/${parsed.id}`,
    mime: opts.pdf && storageBody.subarray(0, 5).toString('ascii') === '%PDF-' ? 'application/pdf' : 'application/json',
    storageBody,
    sections,
    coverage: { sections: sections.length, pages: meta.abstract ? 0 : 0 },
    warnings,
    metadata: {
      arxivId: parsed.id, version, authors: meta.authors, categories: meta.categories,
      doi: meta.doi, submitted: meta.submitted, pdfIncluded: Boolean(opts.pdf && !pdfError),
    },
    etag: page.headers.etag,
    arxivId: parsed.id,
    version,
    pdfError,
  };
}
