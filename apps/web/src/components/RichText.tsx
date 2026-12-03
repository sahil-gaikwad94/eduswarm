/**
 * The three ways a lesson shows content: long-form text, code and diagrams.
 * RichText understands the small markdown dialect our curriculum and the
 * article extractor produce — headings, paragraphs, lists, quotes, tables,
 * fenced code and rules.
 */
import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cx } from '../lib/format';

function Inline({ text }: { text: string }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
        if (part.startsWith('`') && part.endsWith('`')) return <code key={i} className="inline-code">{part.slice(1, -1)}</code>;
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = String(text || '').replace(/\r/g, '').split('\n\n');
  return (
    <div className={cx('rich', className)}>
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        if (!trimmed) return null;
        if (/^```/.test(trimmed)) {
          const code = trimmed.replace(/^```\w*\n?/, '').replace(/```$/, '');
          return <pre key={i}><code>{code}</code></pre>;
        }
        if (/^(?:---|\*\*\*|___)$/.test(trimmed)) return <hr key={i} />;
        const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
          const level = Math.min(4, Math.max(3, heading[1].length));
          const Tag = `h${level}` as 'h3' | 'h4';
          return <Tag key={i}><Inline text={heading[2]} /></Tag>;
        }
        const lines = trimmed.split('\n');
        if (lines.every((line) => /^\s*\|.*\|\s*$/.test(line))) {
          const rows = lines.map((line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()));
          const body = rows.filter((row) => !row.every((cell) => /^:?-{2,}:?$/.test(cell)));
          return (
            <div key={i} className="rich-table-wrap">
              <table>
                <thead><tr>{body[0].map((cell, j) => <th key={j}><Inline text={cell} /></th>)}</tr></thead>
                <tbody>{body.slice(1).map((row, ri) => <tr key={ri}>{row.map((cell, j) => <td key={j}><Inline text={cell} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        if (lines.every((line) => /^\s*[•\-*]\s+/.test(line))) {
          return (
            <ul key={i}>
              {lines.map((line, j) => <li key={j}><Inline text={line.replace(/^\s*[•\-*]\s+/, '')} /></li>)}
            </ul>
          );
        }
        if (lines.every((line) => /^\s*\d+[.)]\s+/.test(line))) {
          return (
            <ol key={i}>
              {lines.map((line, j) => <li key={j}><Inline text={line.replace(/^\s*\d+[.)]\s+/, '')} /></li>)}
            </ol>
          );
        }
        if (/^>/.test(trimmed)) {
          const quote = lines.map((line) => line.replace(/^\s*>\s?/, '')).join(' ');
          return <blockquote key={i}><Inline text={quote} /></blockquote>;
        }
        return <p key={i}><Inline text={trimmed.replace(/\n/g, ' ')} /></p>;
      })}
    </div>
  );
}

/** A titled code sample with a copy button. */
export function CodeBlock({ title, language, code, explanation }: { title?: string; language?: string; code: string; explanation?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked — the code is still selectable */ }
  };

  return (
    <figure className="code-figure">
      <div className="code">
        <div className="code-head">
          <b>{title || `example.${language || 'txt'}`}</b>
          <button type="button" className="code-copy" onClick={() => void copy()} aria-label={copied ? 'Copied' : 'Copy code'}>
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied' : language || 'Copy'}
          </button>
        </div>
        <pre><code>{code}</code></pre>
      </div>
      {explanation && <figcaption>{explanation}</figcaption>}
    </figure>
  );
}

/**
 * Mermaid diagram, rendered lazily so the library stays out of the main
 * bundle. Re-renders when the theme flips so text never lands on the wrong
 * background; falls back to the diagram source if rendering fails.
 */
export function Mermaid({ chart, chartId }: { chart: string; chartId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [theme, setTheme] = useState(() => (typeof document === 'undefined' ? 'light' : document.documentElement.dataset.theme || 'light'));

  useEffect(() => {
    const onTheme = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.theme) setTheme(detail.theme);
    };
    window.addEventListener('eduswarm:theme', onTheme);
    return () => window.removeEventListener('eduswarm:theme', onTheme);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    import('mermaid')
      .then(({ default: mermaid }) => {
        if (cancelled) return;
        mermaid.initialize({ startOnLoad: false, theme: theme === 'dark' ? 'dark' : 'neutral', securityLevel: 'strict' });
        return mermaid.render(`mmd-${chartId}-${theme}`, chart).then(({ svg }) => {
          if (!cancelled && ref.current) ref.current.innerHTML = svg;
        });
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [chart, chartId, theme]);

  if (failed) return <pre className="mermaid-fallback"><code>{chart}</code></pre>;
  return <div className="mermaid-chart" ref={ref} role="img" aria-label="Concept diagram" />;
}
