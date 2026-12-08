/**
 * LaTeX segment splitter for RichText (Sprint 5). Pure and framework-free so
 * it can be unit-tested outside the browser.
 *
 * Delimiters: `$$…$$` display math and `$…$` inline math. Currency guardrails:
 * an opening `$` followed by a digit is treated as money, a closing `$`
 * followed by a digit doesn't close, escaped `\$` is literal, and inline
 * math never spans a blank line.
 */

export type MathSegment =
  | { type: 'text'; value: string }
  | { type: 'inline'; value: string }
  | { type: 'display'; value: string };

export function splitMath(source: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let buffer = '';
  let i = 0;
  const flush = () => {
    if (buffer) segments.push({ type: 'text', value: buffer });
    buffer = '';
  };
  while (i < source.length) {
    // Escaped dollar is literal text.
    if (source[i] === '\\' && source[i + 1] === '$') {
      buffer += '$';
      i += 2;
      continue;
    }
    // Display math $$…$$
    if (source[i] === '$' && source[i + 1] === '$') {
      const close = source.indexOf('$$', i + 2);
      if (close > i + 2) {
        flush();
        segments.push({ type: 'display', value: source.slice(i + 2, close).trim() });
        i = close + 2;
        continue;
      }
    }
    // Inline math $…$ (not currency: opener not followed by space/digit)
    if (source[i] === '$') {
      const next = source[i + 1] || '';
      if (next && !/\s/.test(next) && !/[0-9]/.test(next)) {
        let close = -1;
        for (let j = i + 1; j < source.length; j += 1) {
          if (source[j] === '\n' && source[j + 1] === '\n') break;
          if (source[j] === '\\' && source[j + 1] === '$') { j += 1; continue; }
          if (source[j] === '$') {
            const prev = source[j - 1] || '';
            const after = source[j + 1] || '';
            if (/\s/.test(prev) || /[0-9]/.test(after)) continue;
            close = j;
            break;
          }
        }
        if (close > i + 1) {
          flush();
          segments.push({ type: 'inline', value: source.slice(i + 1, close).trim() });
          i = close + 1;
          continue;
        }
      }
    }
    buffer += source[i];
    i += 1;
  }
  flush();
  return segments;
}
