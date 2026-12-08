/**
 * The three ways a lesson shows content: long-form text, code and diagrams.
 * RichText understands the small markdown dialect our curriculum and the
 * article extractor produce — headings, paragraphs, lists, quotes, tables,
 * fenced code and rules.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { cx } from '../lib/format';
import { normalizeMermaid } from '../lib/mermaid';
import { splitSentences } from '../lib/study';
import { FlowDiagram, parseFlowchart } from './FlowDiagram';

/**
 * Study text is full of Unicode scripts and fractions (x⁻¹, a₀, ⅓). No single
 * font carries all of them, so they are turned into real <sup>/<sub> markup —
 * which renders correctly on every machine, with or without a symbol font.
 */
const SUP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '−', '⁼': '=', '⁽': '(', '⁾': ')', 'ⁿ': 'n', 'ⁱ': 'i',
};
const SUB: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '−', '₌': '=', '₍': '(', '₎': ')', 'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o', 'ₓ': 'x', 'ₕ': 'h',
  'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't',
};
const FRAC: Record<string, [string, string]> = {
  '¼': ['1', '4'], '½': ['1', '2'], '¾': ['3', '4'], '⅓': ['1', '3'], '⅔': ['2', '3'], '⅕': ['1', '5'], '⅖': ['2', '5'],
  '⅗': ['3', '5'], '⅘': ['4', '5'], '⅙': ['1', '6'], '⅚': ['5', '6'], '⅛': ['1', '8'], '⅜': ['3', '8'], '⅝': ['5', '8'], '⅞': ['7', '8'],
};
const SCRIPT = new RegExp(`[${Object.keys(SUP).join('')}${Object.keys(SUB).join('')}${Object.keys(FRAC).join('')}]`);

/** Plain text with Unicode scripts and vulgar fractions set as real markup. */
export function MathText({ text }: { text: string }) {
  const source = String(text ?? '');
  const nodes: ReactNode[] = [];
  let plain = '';
  let i = 0;
  const flush = () => { if (plain) { nodes.push(plain); plain = ''; } };
  while (i < source.length) {
    const char = source[i];
    if (SUP[char] || SUB[char]) {
      const table = SUP[char] ? SUP : SUB;
      const Tag = SUP[char] ? 'sup' : 'sub';
      flush();
      let run = '';
      while (i < source.length && table[source[i]]) { run += table[source[i]]; i += 1; }
      nodes.push(<Tag key={`s${i}`}>{run}</Tag>);
    } else if (FRAC[char]) {
      flush();
      const [top, bottom] = FRAC[char];
      nodes.push(<span className="frac" key={`f${i}`}><sup>{top}</sup>/<sub>{bottom}</sub></span>);
      i += 1;
    } else {
      plain += char;
      i += 1;
    }
  }
  flush();
  return <>{nodes}</>;
}

/** Plain text that needs no markup at all — the common, cheap path. */
export function PlainText({ text }: { text: string }) {
  return SCRIPT.test(text) ? <MathText text={text} /> : <>{text}</>;
}

const INLINE_TOKEN = /(\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|!\[[^\]]*\]\([^)]*\)|\[[^\]]*\]\([^)]*\)|<https?:\/\/[^>\s]+>)/g;

function Inline({ text }: { text: string }) {
  const parts = String(text).split(INLINE_TOKEN);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}><PlainText text={part.slice(2, -2)} /></strong>;
        if (part.startsWith('~~') && part.endsWith('~~')) return <del key={i}><PlainText text={part.slice(2, -2)} /></del>;
        if (part.startsWith('`') && part.endsWith('`')) return <code key={i} className="inline-code">{part.slice(1, -1)}</code>;
        const image = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (image) {
          return <img key={i} className="rich-inline-img" src={image[2]} alt={image[1]} loading="lazy" referrerPolicy="no-referrer" />;
        }
        const link = part.match(/^\[([^\]]*)\]\(([^)]+)\)$/);
        if (link) {
          const href = link[2].trim();
          const safe = /^(https?:\/\/|mailto:|#|\/)/i.test(href);
          return (
            <a key={i} href={safe ? href : undefined} target={/^https?:\/\//i.test(href) ? '_blank' : undefined} rel="noopener noreferrer">
              <Inline text={link[1]} />
            </a>
          );
        }
        const autolink = part.match(/^<(https?:\/\/[^>\s]+)>$/);
        if (autolink) {
          return <a key={i} href={autolink[1]} target="_blank" rel="noopener noreferrer">{autolink[1]}</a>;
        }
        return <PlainText key={i} text={part} />;
      })}
    </>
  );
}

/** Inline markdown (**bold**, `code`) for callers that lay out their own blocks. */
export function InlineText({ text }: { text: string }) {
  return <Inline text={text} />;
}

export function RichText({ text, className, headingBase }: { text: string; className?: string; headingBase?: 2 | 3 }) {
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
        const figure = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (figure) {
          return (
            <figure key={i} className="rich-figure">
              <img src={figure[2]} alt={figure[1]} loading="lazy" referrerPolicy="no-referrer" />
              {figure[1] && <figcaption>{figure[1]}</figcaption>}
            </figure>
          );
        }
        const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
          // Articles pass headingBase=2 so their ## sections stay h3 under the
          // sheet title; lessons keep the historical h3/h4 mapping.
          const level = headingBase === 2
            ? Math.min(5, heading[1].length + 1)
            : Math.min(4, Math.max(3, heading[1].length));
          const Tag = `h${level}` as 'h2' | 'h3' | 'h4' | 'h5';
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
        // One authored paragraph can run to a dozen sentences. Split it at
        // sentence boundaries so the column keeps a rhythm (anything short is
        // left exactly as written).
        const flat = trimmed.replace(/\n/g, ' ');
        const sentences = flat.split(/\s+/).length > 55 ? splitSentences(flat) : [];
        if (sentences.length > 2) {
          const chunks: string[] = [];
          let buffer: string[] = [];
          sentences.forEach((sentence) => {
            buffer.push(sentence);
            if (buffer.join(' ').split(/\s+/).length > 52) {
              chunks.push(buffer.join(' '));
              buffer = [];
            }
          });
          if (buffer.length) chunks.push(buffer.join(' '));
          return (
            <div key={i} className="rich-para-group">
              {chunks.map((chunk, j) => <p key={j}><Inline text={chunk} /></p>)}
            </div>
          );
        }
        return <p key={i}><Inline text={flat} /></p>;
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
          <button type="button" className="code-copy" onClick={() => void copy()} aria-label={copied ? 'Copied' : `Copy ${language || ''} code`.replace('  ', ' ')}>
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied' : language || 'Copy'}
          </button>
        </div>
        <pre tabIndex={0} role="region" aria-label={`Code example${language ? ` in ${language}` : ''}`}><code>{code}</code></pre>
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
export function Mermaid(props: { chart: string; chartId: string; title?: string }) {
  // Plain flowcharts get the in-app layout; everything else stays on Mermaid.
  if (parseFlowchart(props.chart)) return <FlowDiagram chart={props.chart} title={props.title} />;
  return <MermaidRaw {...props} />;
}

function MermaidRaw({ chart: source, chartId }: { chart: string; chartId: string; title?: string }) {
  const chart = normalizeMermaid(source);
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
        // suppressErrorRendering stops mermaid from appending its giant error
        // bomb to <body> when a chart fails to parse — we show our own fallback.
        mermaid.initialize({
          startOnLoad: false,
          theme: theme === 'dark' ? 'dark' : 'neutral',
          securityLevel: 'strict',
          suppressErrorRendering: true,
          // SVG text labels are measured deterministically; HTML labels inherit
          // the page's typography and blow the layout up to thousands of pixels.
          flowchart: { htmlLabels: false, nodeSpacing: 30, rankSpacing: 38, padding: 10, useMaxWidth: true },
          fontFamily: 'inherit',
        });
        return mermaid.render(`mmd-${chartId}-${theme}`, chart).then(({ svg }) => {
          if (!cancelled && ref.current) ref.current.innerHTML = svg;
        });
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [chart, chartId, theme]);

  if (failed) {
    return (
      <div className="diagram-fail">
        <p className="diagram-fail-label"><span aria-hidden>◆</span> Diagram unavailable — the source is below.</p>
        <pre className="mermaid-fallback" tabIndex={0} role="region" aria-label="Diagram source"><code>{chart}</code></pre>
      </div>
    );
  }
  return <div className="mermaid-chart" ref={ref} role="img" aria-label="Concept diagram" />;
}
