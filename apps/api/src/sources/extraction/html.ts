/**
 * HTML -> sections. Reuses reader.ts container/meta extraction
 * (articleContainer, JSON-LD, canonical link), strips script/nav/footer/
 * form noise, then splits on headings with paragraph anchors.
 */
import { articleContainer, canonicalLink, parseJsonLdMeta } from '../../reader.js';
import { sanitizeExtractedText, type SectionDraft } from '../schemas.js';

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–',
  hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·', bull: '•', copy: '©',
};

export function decodeHtmlEntities(input: string): string {
  return String(input)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => { try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ' '; } })
    .replace(/&#(\d+);/g, (_, num) => { try { return String.fromCodePoint(Number(num)); } catch { return ' '; } })
    .replace(/&([a-z][a-z0-9]+);/gi, (m, name) => ENTITIES[String(name).toLowerCase()] ?? m);
}

export function htmlTitle(html: string): string {
  const jsonLd = parseJsonLdMeta(html);
  if (jsonLd.headline) return jsonLd.headline.slice(0, 240);
  const og = html.match(/<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']*)["']/i)?.[1]
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']og:title["']/i)?.[1];
  if (og) return decodeHtmlEntities(og).trim().slice(0, 240);
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return title ? sanitizeExtractedText(decodeHtmlEntities(title.replace(/<[^>]+>/g, ' '))).slice(0, 240) : '';
}

export function stripHtmlNoise(html: string): string {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed|form|nav|footer|header|aside|dialog|button|select|textarea|input)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed|form|nav|footer|header|aside|dialog|button|select|textarea|input)\b[^>]*\/?>/gi, ' ');
}

function plainText(inner: string): string {
  return sanitizeExtractedText(decodeHtmlEntities(String(inner).replace(/<[^>]+>/g, ' ')).replace(/[ \t]{2,}/g, ' '));
}

export type HtmlExtraction = { title: string; canonicalUrl?: string; sections: SectionDraft[] };

export function extractHtmlSections(html: string, fallbackTitle = ''): HtmlExtraction {
  const title = htmlTitle(html) || fallbackTitle;
  const container = articleContainer(html);
  const body = stripHtmlNoise(container);
  const headingStack: string[] = [];
  type Acc = { title: string; headingPath: string[]; paras: string[]; kind: 'prose' | 'code' };
  const accs: Acc[] = [];
  let current: Acc | null = null;
  let paragraphIndex = 0;
  const ensure = () => {
    if (!current) {
      current = { title: headingStack[headingStack.length - 1] || title || 'Introduction', headingPath: [...headingStack], paras: [], kind: 'prose' };
      accs.push(current);
    }
    return current;
  };
  const tokenRe = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>|<pre\b[^>]*>([\s\S]*?)<\/pre>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<p\b[^>]*>([\s\S]*?)<\/p>|<li\b[^>]*>([\s\S]*?)<\/li>|<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(body)) !== null) {
    if (m[1]) {
      const level = Number(m[1]);
      const heading = plainText(m[2]).slice(0, 300);
      if (!heading) continue;
      headingStack.length = Math.max(0, level - 1);
      headingStack[level - 1] = heading;
      headingStack.length = level;
      current = { title: heading, headingPath: [...headingStack], paras: [], kind: 'prose' };
      accs.push(current);
      continue;
    }
    if (m[3] !== undefined) {
      const code = sanitizeExtractedText(decodeHtmlEntities(String(m[3]).replace(/<[^>]+>/g, '')));
      if (code) { const a = ensure(); a.paras.push(code); a.kind = 'code'; paragraphIndex += 1; }
      continue;
    }
    const inner = m[4] ?? m[5] ?? m[6] ?? m[7] ?? '';
    let text: string;
    if (m[7] !== undefined) {
      const cells = [...String(inner).matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => plainText(c[1])).filter(Boolean);
      text = cells.join(' | ');
    } else {
      text = plainText(inner);
    }
    if (text.length < 2) continue;
    ensure().paras.push(text);
    paragraphIndex += 1;
  }
  const sections: SectionDraft[] = accs
    .map((a) => ({ title: a.title, text: a.paras.join('\n\n'), locator: { headingPath: a.headingPath }, kind: a.kind }))
    .filter((s) => s.text.trim().length >= 2)
    .map((s, i) => ({ ...s, locator: { ...s.locator, paragraphIndex: i } }));
  const canonical = canonicalLink(html);
  return { title: title || 'Untitled page', canonicalUrl: canonical || undefined, sections };
}
