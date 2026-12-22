/**
 * Small, pure markdown cleanups shared by the rich-text renderer.
 *
 * Article extractors occasionally cut a link mid-target (`](ht...`) and
 * figure captions sometimes arrive doubled; both are display bugs that must
 * never leak raw markdown into the reader.
 */

/** Drop incomplete trailing link/image syntax and trailing whitespace. */
export function cleanRichMarkdown(text: string): string {
  return String(text ?? '')
    .replace(/!?\[[^\]]*\]\(\s*(?:ht|htt|http|https|www\.)?[^)\s]*$/gim, '')
    .replace(/\]\(\s*(?:ht|htt|http|https|www\.)?[^)\s]*$/gim, '')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

/** One caption source only: never render a URL or a doubled caption. */
export function figureCaption(alt: string): string {
  const clean = String(alt ?? '').replace(/\s+/g, ' ').trim();
  if (!clean || /^https?:\/\//i.test(clean)) return '';
  const words = clean.split(' ');
  if (words.length % 2 === 0) {
    const half = words.length / 2;
    const left = words.slice(0, half).join(' ').toLowerCase();
    if (left && left === words.slice(half).join(' ').toLowerCase()) return words.slice(0, half).join(' ');
  }
  return clean;
}
