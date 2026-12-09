/**
 * PDF text extraction via unpdf (bundled serverless pdfjs build).
 * One section per page; the downstream chunker splits long page prose.
 * Encrypted PDFs are refused (PasswordException) and corrupt PDFs are an
 * explicit error — scanned/image-only PDFs simply yield no text and the
 * service maps that to scan_only. No OCR is performed.
 */
import { extractText, getDocumentProxy } from 'unpdf';
import { sanitizeExtractedText, type SectionDraft, type SourceCoverage } from '../schemas.js';
import { MAX_PDF_PAGES_EXTRACTED } from '../policy.js';

export class PdfError extends Error {
  constructor(message: string, readonly code: 'encrypted_pdf' | 'corrupt_file' | 'extraction_timeout' | 'parser_error') {
    super(message);
    this.name = 'PdfError';
  }
}

export type PdfExtraction = { sections: SectionDraft[]; coverage: SourceCoverage; warnings: string[] };

// unpdf's bundled serverless pdfjs build is used as-is: with pdfjs-dist
// installed alongside, unpdf auto-wires its standard fonts, packed CJK
// cMaps and wasm decoders in Node. (Importing pdfjs-dist's legacy build
// instead costs ~8x the heap under tsx and OOMs small containers.)
function errorName(error: unknown): string {
  return (error as { name?: string })?.name || '';
}

function mapPdfError(error: unknown): PdfError {
  if (error instanceof PdfError) return error;
  if (errorName(error) === 'PasswordException') {
    return new PdfError('This PDF is encrypted; its text cannot be extracted.', 'encrypted_pdf');
  }
  // InvalidPDFException and every other parse failure on a %PDF- file.
  return new PdfError('This PDF could not be read.', 'corrupt_file');
}

export async function extractPdf(buffer: Buffer, opts: { deadlineMs?: number } = {}): Promise<PdfExtraction> {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new PdfError('The file is not a PDF.', 'corrupt_file');
  }
  const deadline = opts.deadlineMs ?? Date.now() + 30_000;
  if (Date.now() > deadline) throw new PdfError('PDF extraction timed out.', 'extraction_timeout');

  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // One deadline races BOTH the initial parse (getDocumentProxy can hang
    // on hostile structure before any page work starts) and text extraction.
    const remaining0 = deadline - Date.now();
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new PdfError('PDF extraction timed out.', 'extraction_timeout')), Math.max(remaining0, 0));
    });
    // pdfjs takes ownership of (and may detach) the passed bytes, so hand
    // it a fresh copy and never reuse the caller's buffer.
    pdf = await Promise.race([getDocumentProxy(new Uint8Array(buffer)), timeout]);
    const totalPages = pdf.numPages;
    const pageCount = Math.min(totalPages, MAX_PDF_PAGES_EXTRACTED);
    const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new PdfError('PDF extraction timed out.', 'extraction_timeout');
    const extraction = (async () => extractText(pdf!, totalPages > MAX_PDF_PAGES_EXTRACTED
      ? { mergePages: false, pages }
      : { mergePages: false }))();
    const { text } = await Promise.race([extraction, timeout]) as { text: string[] };

    const warnings: string[] = [];
    if (totalPages > MAX_PDF_PAGES_EXTRACTED) {
      warnings.push(`Only the first ${MAX_PDF_PAGES_EXTRACTED} of ${totalPages} pages were extracted.`);
    }
    const sections: SectionDraft[] = [];
    let pagesWithText = 0;
    let totalChars = 0;
    text.forEach((pageText, idx) => {
      const page = idx + 1;
      const clean = sanitizeExtractedText(String(pageText || '').replace(/[ \t]{2,}/g, ' '));
      const nonSpace = clean.replace(/\s/g, '').length;
      if (nonSpace >= 20) pagesWithText += 1;
      totalChars += clean.length;
      if (!clean) return;
      const firstLine = clean.split('\n').map((l) => l.trim()).find(Boolean) || `Page ${page}`;
      sections.push({
        title: firstLine.slice(0, 120),
        text: clean,
        locator: { page, pdf_page: page, headingPath: [`Page ${page}`] },
        kind: 'prose',
      });
    });
    const coverage: SourceCoverage = {
      pages: totalPages,
      pagesWithText,
      charsPerPageEst: totalPages ? Math.round(totalChars / totalPages) : 0,
      sections: sections.length,
      truncated: totalPages > MAX_PDF_PAGES_EXTRACTED,
    };
    return { sections, coverage, warnings };
  } catch (error) {
    throw mapPdfError(error);
  } finally {
    if (timer) clearTimeout(timer);
    if (pdf) {
      try { await pdf.loadingTask.destroy(); } catch { /* already torn down */ }
    }
  }
}
