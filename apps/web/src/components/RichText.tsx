/**
 * The three ways a lesson shows content: long-form text, code and diagrams.
 * RichText understands the small markdown dialect our curriculum and the
 * article extractor produce — headings, paragraphs, lists, quotes, tables,
 * fenced code and rules.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, Play, Zap } from 'lucide-react';
import { MODEL_TIMEOUT_MS, apiPost } from '../lib/api';
import { isRunnableLanguage, runCode, type SandboxResult } from '../lib/sandbox';
import { cx } from '../lib/format';
import { normalizeMermaid } from '../lib/mermaid';
import { splitSentences } from '../lib/study';
import { FlowDiagram, parseFlowchart } from './FlowDiagram';
import { LessonWidget } from './widgets/LessonWidget';
import type { WidgetSpec } from './widgets/types';
import { splitMath } from '../lib/math';
import { cleanRichMarkdown, figureCaption } from '../lib/richText';
import { highlightCode, shikiLanguage } from '../lib/highlight';
import 'katex/dist/katex.min.css';

export { cleanRichMarkdown, figureCaption } from '../lib/richText';

/** Item 22: markdown image sources are payload-controlled. Allow http(s),
 *  data:image and same-origin paths; protocol-relative //host is rejected. */
function safeRichImageSrc(value: unknown): string | undefined {
  const src = String(value ?? '').trim();
  if (!src || src.startsWith('//') || src.startsWith('/\\')) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(src)) return src;
  if (/^blob:/i.test(src)) return src;
  if (src.startsWith('/') || src.startsWith('./') || src.startsWith('../')) return src;
  return undefined;
}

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

const INLINE_TOKEN = /(\*\*[^*]+\*\*|~~[^~]+~~|\*[A-Za-z\uE000-\uE001][A-Za-z0-9 '’\-,.;:!?\t\uE000\uE001]*[A-Za-z\uE000-\uE001]\*(?!\*)|`[^`]+`|!\[[^\]]*\]\([^)]*\)|\[[^\]]*\]\([^)]*\)|<https?:\/\/[^>\s]+>)/g;

let katexLoader: Promise<any> | null = null;
function loadKatex(): Promise<any> {
  if (!katexLoader) katexLoader = import('katex').catch((error) => { katexLoader = null; throw error; });
  return katexLoader;
}

/** One TeX fragment, progressively enhanced: plain $…$ until KaTeX arrives. */
export function MathTex({ tex, display = false }: { tex: string; display?: boolean }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadKatex()
      .then((mod: any) => {
        if (!alive) return;
        const render = mod.default?.renderToString || mod.renderToString;
        if (render) setHtml(render(tex, { displayMode: display, throwOnError: false, strict: 'ignore' }));
      })
      .catch(() => { /* fall back to the literal fragment */ });
    return () => { alive = false; };
  }, [tex, display]);
  if (!html) return <span className="math-fallback">{display ? `$$${tex}$$` : `$${tex}$`}</span>;
  return <span className={display ? 'math-display-inline' : 'math-inline'} dangerouslySetInnerHTML={{ __html: html }} />;
}

const PH_OPEN = '\uE000';
const PH_CLOSE = '\uE001';
const PH_SPLIT = /\uE000(\d+)\uE001/g;

/** Render a text run, restoring math nodes that were swapped for placeholders. */
function NodeText({ text, mathNodes, keyBase }: { text: string; mathNodes?: ReactNode[]; keyBase: string }) {
  if (!mathNodes || !text.includes(PH_OPEN)) return <PlainText text={text} />;
  const pieces: ReactNode[] = [];
  let last = 0;
  PH_SPLIT.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PH_SPLIT.exec(text))) {
    if (match.index > last) pieces.push(<PlainText key={`${keyBase}t${last}`} text={text.slice(last, match.index)} />);
    const node = mathNodes[Number(match[1])];
    if (node) pieces.push(<Fragment key={`${keyBase}m${match.index}`}>{node}</Fragment>);
    last = match.index + match[0].length;
  }
  if (last < text.length) pieces.push(<PlainText key={`${keyBase}t${last}`} text={text.slice(last)} />);
  return <>{pieces}</>;
}

function Inline({ text }: { text: string }) {
  const segments = splitMath(String(text || ''));
  if (segments.length === 1 && segments[0].type === 'text') return <InlinePlain text={text} />;
  // Markdown emphasis may wrap math (`*if $p$ holds*`). Replace each math
  // segment with a placeholder so bold, italic and code spans still pair
  // across the formula, then restore the rendered math inside those spans.
  const mathNodes: ReactNode[] = [];
  let combined = '';
  for (const segment of segments) {
    if (segment.type === 'text') combined += segment.value;
    else {
      combined += `${PH_OPEN}${mathNodes.length}${PH_CLOSE}`;
      mathNodes.push(<MathTex key={`math${mathNodes.length}`} tex={segment.value} display={segment.type === 'display'} />);
    }
  }
  return <InlinePlain text={combined} mathNodes={mathNodes} />;
}

function InlinePlain({ text, mathNodes }: { text: string; mathNodes?: ReactNode[] }) {
  const parts = String(text).split(INLINE_TOKEN);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}><InlinePlain text={part.slice(2, -2)} mathNodes={mathNodes} /></strong>;
        if (part.startsWith('~~') && part.endsWith('~~')) return <del key={i}><InlinePlain text={part.slice(2, -2)} mathNodes={mathNodes} /></del>;
        if (part.length > 2 && part.startsWith('*') && part.endsWith('*') && !part.startsWith('**')) return <em key={i}><InlinePlain text={part.slice(1, -1)} mathNodes={mathNodes} /></em>;
        if (part.startsWith('`') && part.endsWith('`')) return <code key={i} className="inline-code">{part.slice(1, -1)}</code>;
        const image = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (image) {
          const src = safeRichImageSrc(image[2]);
          return src ? <img key={i} className="rich-inline-img" src={src} alt={image[1]} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <NodeText text={image[1]} mathNodes={mathNodes} keyBase={`${i}img`} />;
        }
        const link = part.match(/^\[([^\]]*)\]\(([^)]+)\)$/);
        if (link) {
          const href = link[2].trim();
          // Item 22: protocol-relative (//host) and backslash tricks are NOT
          // same-origin — reject them along with non-http(s) schemes.
          const safe = !href.startsWith('//') && !href.startsWith('/\\') && /^(https?:\/\/|mailto:|#|\/(?![/\\]))/i.test(href);
          return (
            <a key={i} href={safe ? href : undefined} target={/^https?:\/\//i.test(href) ? '_blank' : undefined} rel="noopener noreferrer">
              <InlinePlain text={link[1]} mathNodes={mathNodes} />
            </a>
          );
        }
        const autolink = part.match(/^<(https?:\/\/[^>\s]+)>$/);
        if (autolink) {
          return <a key={i} href={autolink[1]} target="_blank" rel="noopener noreferrer">{autolink[1]}</a>;
        }
        return <NodeText key={`${i}n`} text={part} mathNodes={mathNodes} keyBase={String(i)} />;
      })}
    </>
  );
}

/** Inline markdown (**bold**, `code`) for callers that lay out their own blocks. */
export function InlineText({ text }: { text: string }) {
  return <Inline text={text} />;
}

/**
 * Split long-form markdown into blocks while keeping fenced code/widget
 * blocks intact even when their contents contain blank lines (JSON, code).
 */
function splitRichBlocks(source: string): string[] {
  const lines = String(source || '').replace(/\r/g, '').split('\n');
  const blocks: string[] = [];
  let current: string[] = [];
  let inFence = false;
  const flush = () => {
    const joined = current.join('\n').trim();
    if (joined) blocks.push(joined);
    current = [];
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (inFence) {
      current.push(line);
      if (/^```[ \t]*$/.test(trimmed)) {
        inFence = false;
        flush();
      }
      continue;
    }
    if (/^```[A-Za-z0-9_+-]*[ \t]*$/.test(trimmed)) {
      flush();
      inFence = true;
      current.push(line);
      continue;
    }
    if (!trimmed) {
      flush();
      continue;
    }
    current.push(line);
  }
  flush();
  return blocks;
}

function parseWidgetSpec(raw: string): WidgetSpec | null {
  try {
    const parsed = JSON.parse(raw.trim());
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.kind === 'string' && parsed.kind.trim()) {
      return parsed as WidgetSpec;
    }
  } catch { /* malformed widget JSON falls back to a readable code block */ }
  return null;
}

export function RichText({ text, className, headingBase }: { text: string; className?: string; headingBase?: 2 | 3 }) {
  const blocks = splitRichBlocks(text);
  return (
    <div className={cx('rich', className)}>
      {blocks.map((block, i) => {
        const raw = block.trim();
        // Fenced code is authored content: never run markdown cleanup on it.
        const trimmed = /^```/.test(raw) ? raw : cleanRichMarkdown(raw);
        if (!trimmed) return null;
        if (/^```/.test(trimmed)) {
          const widgetFence = trimmed.match(/^```widget[ \t]*\n([\s\S]*?)\n?```[ \t]*$/);
          if (widgetFence) {
            const spec = parseWidgetSpec(widgetFence[1]);
            if (spec) return <LessonWidget key={i} spec={spec} />;
            return (
              <pre key={i} className="widget-fallback">
                <code>{widgetFence[1].trim()}</code>
              </pre>
            );
          }
          const fence = trimmed.match(/^```([A-Za-z0-9_+-]*)[ \t]*\n?([\s\S]*?)\n?```[ \t]*$/);
          const code = fence ? fence[2] : trimmed.replace(/^```\w*\n?/, '').replace(/```$/, '');
          return <pre key={i}><code>{code}</code></pre>;
        }
        if (/^(?:---|\*\*\*|___)$/.test(trimmed)) return <hr key={i} />;
        if (/^\$\$[\s\S]+\$\$$/.test(trimmed)) {
          return (
            <div key={i} className="math-display">
              <MathTex tex={trimmed.slice(2, -2).trim()} display />
            </div>
          );
        }
        const figure = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (figure) {
          const src = safeRichImageSrc(figure[2]);
          const caption = figureCaption(figure[1]);
          if (!src && !caption) return null;
          return (
            <figure key={i} className="rich-figure craft-figure-plate">
              {src ? <img src={src} alt={caption || ''} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : null}
              {caption && <figcaption>{caption}</figcaption>}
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

/** A titled code sample with copy, client-side run, and adversarial tests. */
export function CodeBlock({ title, language, code, explanation }: { title?: string; language?: string; code: string; explanation?: string }) {
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<SandboxResult | null>(null);
  const [advBusy, setAdvBusy] = useState(false);
  const [advResults, setAdvResults] = useState<Array<{ input: string; result: SandboxResult }> | null>(null);
  const [advFindings, setAdvFindings] = useState<string[]>([]);
  const [advNote, setAdvNote] = useState('');
  const [highlightHtml, setHighlightHtml] = useState<string | null>(null);
  const [codeTheme, setCodeTheme] = useState(() => (typeof document === 'undefined' ? 'light' : document.documentElement.dataset.theme || 'light'));

  useEffect(() => {
    const onTheme = (event: Event) => setCodeTheme((event as CustomEvent).detail?.theme || 'light');
    window.addEventListener('eduswarm:theme', onTheme);
    return () => window.removeEventListener('eduswarm:theme', onTheme);
  }, []);

  useEffect(() => {
    let alive = true;
    setHighlightHtml(null);
    if (!shikiLanguage(language)) return undefined;
    void highlightCode(code, language).then((html) => { if (alive) setHighlightHtml(html); });
    return () => { alive = false; };
  }, [code, language, codeTheme]);
  const runnable = isRunnableLanguage(language);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked — the code is still selectable */ }
  };

  const run = async () => {
    if (running) return;
    setRunning(true);
    setAdvResults(null);
    try {
      setOutput(await runCode(language || '', code));
    } finally {
      setRunning(false);
    }
  };

  const adversarial = async () => {
    if (advBusy || running) return;
    setAdvBusy(true);
    setAdvResults(null);
    setAdvFindings([]);
    setAdvNote('');
    try {
      const review = await apiPost('/api/code/verify', { language, code, problem: title || 'General code review' }, { timeoutMs: MODEL_TIMEOUT_MS });
      const findings: string[] = Array.isArray(review?.findings) ? review.findings.map(String) : [];
      setAdvFindings(findings);
      const inputs: string[] = Array.isArray(review?.adversarialInputs) ? review.adversarialInputs : [];
      if (review?.degraded) {
        setAdvNote('The verifier is asleep right now — Run still works locally.');
        return;
      }
      if (!inputs.length) {
        setAdvNote('No adversarial inputs proposed. Try Run, or feed it edge inputs in a duel (Practice).');
        return;
      }
      const results: Array<{ input: string; result: SandboxResult }> = [];
      for (const input of inputs) {
        results.push({ input, result: await runCode(language || '', code, input) });
        setAdvResults([...results]);
      }
    } catch (error: any) {
      setAdvNote(String(error?.message || 'Adversarial testing is unavailable right now.'));
    } finally {
      setAdvBusy(false);
    }
  };

  return (
    <figure className="code-figure">
      <div className="code">
        <div className="code-head">
          <b>{title || `example.${language || 'txt'}`}</b>
          {runnable && (
            <span className="code-lab-actions">
              <button type="button" className="code-copy" onClick={() => void run()} disabled={running} aria-label="Run code in the sandbox">
                <Play size={12} /> {running ? 'Running…' : 'Run'}
              </button>
              <button type="button" className="code-copy" onClick={() => void adversarial()} disabled={advBusy || running} aria-label="Run adversarial tests">
                <Zap size={12} /> {advBusy ? 'Probing…' : 'Adversarial test'}
              </button>
            </span>
          )}
          <button type="button" className="code-copy" onClick={() => void copy()} aria-label={copied ? 'Copied' : `Copy ${language || ''} code`.replace('  ', ' ')}>
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied' : language || 'Copy'}
          </button>
        </div>
        {highlightHtml ? (
          <div className="code-highlight" tabIndex={0} role="region" aria-label={`Code example${language ? ` in ${language}` : ''}`} dangerouslySetInnerHTML={{ __html: highlightHtml }} />
        ) : (
          <pre tabIndex={0} role="region" aria-label={`Code example${language ? ` in ${language}` : ''}`}><code>{code}</code></pre>
        )}
      </div>
      {output && (
        <div className={cx('code-output', output.status)} role="status">
          <span className="code-output-head">
            {output.status === 'completed' ? 'Output' : output.status === 'timeout' ? 'Timed out (killed)' : output.status === 'error' ? 'Error' : 'Unavailable'}
            {' · '}{output.durationMs}ms
          </span>
          {output.stdout && <pre>{output.stdout}</pre>}
          {output.error && <pre className="code-output-error">{output.error}</pre>}
          {output.table && output.table.columns.length > 0 && (
            <div className="rich-table-wrap">
              <table>
                <thead><tr>{output.table.columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
                <tbody>
                  {output.table.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell === null ? 'NULL' : String(cell)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!output.stdout && !output.error && !(output.table && output.table.columns.length) && <span className="muted">(no output)</span>}
        </div>
      )}
      {(advResults || advFindings.length > 0 || advNote) && (
        <div className="code-adv" role="status">
          {advFindings.length > 0 && (
            <ul className="code-adv-findings">
              {advFindings.map((finding, i) => <li key={i}>{finding}</li>)}
            </ul>
          )}
          {advNote && <p className="muted">{advNote}</p>}
          {advResults?.map((entry, i) => (
            <div className={cx('code-adv-row', entry.result.status)} key={i}>
              <code>stdin: {JSON.stringify(entry.input)}</code>
              <span>{entry.result.status}{entry.result.stdout ? ` — ${entry.result.stdout.split('\n')[0].slice(0, 80)}` : ''}</span>
            </div>
          ))}
        </div>
      )}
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
  const [scale, setScale] = useState(1);
  const zoom = (delta: number) => setScale((v) => Math.max(0.6, Math.min(2.5, Math.round((v + delta) * 100) / 100)));
  return (
    <figure className="mermaid-zoomable">
      <div className="mermaid-controls" role="group" aria-label="Diagram zoom">
        <button type="button" className="icon-btn" aria-label="Zoom diagram out" onClick={() => zoom(-0.25)}>−</button>
        <span className="num">{Math.round(scale * 100)}%</span>
        <button type="button" className="icon-btn" aria-label="Zoom diagram in" onClick={() => zoom(0.25)}>+</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScale(1)}>Reset</button>
      </div>
      <div className="mermaid-viewport">
        <div className="mermaid-scale" style={{ width: `${scale * 100}%`, minWidth: scale < 1 ? '100%' : undefined }}>
          {parseFlowchart(props.chart) ? <FlowDiagram chart={props.chart} title={props.title} /> : <MermaidRaw {...props} />}
        </div>
      </div>
    </figure>
  );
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
