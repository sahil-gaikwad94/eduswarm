/**
 * Shiki syntax highlighting (Sprint 5), lazy by design: the highlighter and
 * its grammar load as a separate chunk the first time a known-language code
 * block renders, never on the critical path. Any failure (offline chunk,
 * unknown language) resolves null and callers render plain text.
 *
 * Item 18: highlighters are created PER LANGUAGE (cached lang+theme ->
 * highlighter) with the single current theme, instead of eagerly loading
 * every grammar up front. The first block in a language pays that grammar's
 * chunk only.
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

const highlighters = new Map<string, Promise<any>>();

export function shikiLanguage(language?: string): string | null {
  return SUPPORTED[String(language || '').toLowerCase()] || null;
}

function currentTheme(): string {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
    ? 'github-dark'
    : 'github-light';
}

export async function highlightCode(code: string, language?: string): Promise<string | null> {
  const lang = shikiLanguage(language);
  if (!lang || !code.trim()) return null;
  const theme = currentTheme();
  const key = `${theme}:${lang}`;
  try {
    let pending = highlighters.get(key);
    if (!pending) {
      pending = import('shiki').then((m: any) =>
        m.createHighlighter({ themes: [theme], langs: [lang] }));
      highlighters.set(key, pending);
    }
    const highlighter = await pending;
    return highlighter.codeToHtml(code, { lang, theme });
  } catch {
    highlighters.delete(key);
    return null;
  }
}
