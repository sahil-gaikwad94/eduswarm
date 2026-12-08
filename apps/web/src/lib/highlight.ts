/**
 * Shiki syntax highlighting (Sprint 5), lazy by design: the highlighter and
 * its grammars load as a separate chunk the first time a known-language code
 * block renders, never on the critical path. Any failure (offline chunk,
 * unknown language) resolves null and callers render plain text.
 */

const SUPPORTED: Record<string, string> = {
  python: 'python',
  py: 'python',
  javascript: 'javascript',
  js: 'javascript',
  typescript: 'typescript',
  ts: 'typescript',
  jsx: 'jsx',
  tsx: 'tsx',
  sql: 'sql',
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  json: 'json',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  go: 'go',
  rust: 'rust',
};

let highlighterPromise: Promise<any> | null = null;

export function shikiLanguage(language?: string): string | null {
  return SUPPORTED[String(language || '').toLowerCase()] || null;
}

export async function highlightCode(code: string, language?: string): Promise<string | null> {
  const lang = shikiLanguage(language);
  if (!lang || !code.trim()) return null;
  try {
    if (!highlighterPromise) {
      highlighterPromise = import('shiki').then((m: any) =>
        m.createHighlighter({
          themes: ['github-light', 'github-dark'],
          langs: ['python', 'javascript', 'typescript', 'jsx', 'tsx', 'sql', 'bash', 'json', 'java', 'c', 'cpp', 'go', 'rust'],
        }));
    }
    const highlighter = await highlighterPromise;
    const theme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
      ? 'github-dark'
      : 'github-light';
    return highlighter.codeToHtml(code, { lang, theme });
  } catch {
    highlighterPromise = null;
    return null;
  }
}
