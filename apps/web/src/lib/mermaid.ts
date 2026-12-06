/**
 * Mermaid wants one statement per line: authored chapter sources are written as
 * a single line ("flowchart TD A --> B B --> C"), which fails the parser with
 * "Expecting 'NEWLINE'". Rebuild the statements properly — labels may contain
 * spaces, so split on tokens rather than on whitespace — and keep every other
 * diagram type untouched.
 */
const NODE = String.raw`([A-Za-z_][\w-]*)(\[[^\]]*\]|\{[^}]*\}|\([^)]*\))?`;
const ARROW = String.raw`(-{2,}>|-\.+[^>]*?->)`;
const TOKEN = new RegExp(`${NODE}|\\s*${ARROW}\\s*(?:\\|[^|]*\\|)?\\s*`, 'g');

/** Split a one-line flowchart body into statements. Null = do not touch. */
function toStatements(body: string): string[] | null {
  const statements: string[] = [];
  let current: string[] = [];
  let wantNode = true;
  let consumed = 0;
  TOKEN.lastIndex = 0;

  for (let match = TOKEN.exec(body); match; match = TOKEN.exec(body)) {
    const gap = body.slice(consumed, match.index);
    if (gap.trim()) return null;
    consumed = TOKEN.lastIndex;

    if (match[3]) {
      if (!current.length) return null;
      current.push('-->');
      wantNode = true;
    } else if (wantNode) {
      current.push(match[1] + (match[2] ?? ''));
      wantNode = false;
    } else {
      statements.push(current.join(' '));
      current = [match[1] + (match[2] ?? '')];
    }
  }

  if (body.slice(consumed).trim()) return null;
  if (current.length) statements.push(current.join(' '));
  return statements;
}

export function splitFlowchart(source: string): { header: string; statements: string[] } | null {
  const src = source.trim();
  const header = /^(?:flowchart|graph)\s+(?:TD|TB|BT|LR|RL)\b/.exec(src);
  if (!header) return null;
  const body = src.slice(header[0].length).trim();
  if (!body) return null;
  if (src.includes('\n')) {
    const statements = body.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    return statements.length ? { header: header[0], statements } : null;
  }
  const statements = toStatements(body);
  return statements?.length ? { header: header[0], statements } : null;
}

export function normalizeMermaid(source: string): string {
  const src = source.trim();
  const header = /^(?:flowchart|graph)\s+(?:TD|TB|BT|LR|RL)\b/.exec(src);
  if (!header || src.includes('\n')) return src;

  const statements = toStatements(src.slice(header[0].length).trim());
  if (!statements?.length) return src;
  return `${header[0]}\n${statements.join('\n')}`;
}
