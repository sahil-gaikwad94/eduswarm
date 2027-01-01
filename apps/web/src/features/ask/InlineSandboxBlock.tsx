/**
 * Executable inline sandbox for Ask and Craft previews.
 *
 * Two shapes share this file:
 *  - `InlineSandboxBlock` takes a language + source snippet and runs it in
 *    the shared Web Worker sandbox (Pyodide for Python, worker eval for JS).
 *  - `SandboxDemoCard` renders a server-sanitised `<sandbox_demo>` payload.
 *    The markup is painted inside a fully sandboxed iframe (`sandbox=""`), so
 *    even a future sanitizer regression cannot run script or reach the app.
 *    Any `<pre>/<code>` snippet in the payload can be executed on demand.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Play, RotateCcw, SquareTerminal } from 'lucide-react';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';
import { PyodideWorkerAdapter } from '../craft/build/runtime/ExecutionAdapter';
import { FocusCodeEditor, type FocusCodeEditorHandle } from '../craft/build/FocusCodeEditor';
import { MobileSymbolBar } from '../craft/build/MobileSymbolBar';
import { useMediaQuery } from '../../motion/primitives';
import type { SqlTableResult } from '../../lib/sandbox';

export interface InlineSandboxProps {
  language: string;
  code: string;
  title?: string;
  defaultOpen?: boolean;
  /** Editable CodeMirror canvas (Build steps); chat demos stay read-only. */
  editable?: boolean;
  /** Fires on every edit so a parent can own the source of truth. */
  onSourceChange?: (code: string) => void;
  /** Fires with the exact executed source + verdict after each run. */
  onRunResult?: (result: { passed: boolean; code: string; language: string }) => void;
}

type RunState =
  | { kind: 'idle' }
  | { kind: 'boot'; message: string }
  | { kind: 'running' }
  | { kind: 'done'; output: string; passed: boolean; error?: string; durationMs?: number; table?: SqlTableResult };

const IDLE: RunState = { kind: 'idle' };

function normalizeLanguage(language?: string): 'python' | 'javascript' | 'sql' | null {
  const lang = String(language || '').toLowerCase();
  if (lang === 'python' || lang === 'py') return 'python';
  if (lang === 'javascript' || lang === 'js') return 'javascript';
  if (lang === 'sql' || lang === 'sqlite' || lang === 'sqlite3') return 'sql';
  return null;
}

function formatOutput(output: string, passed: boolean, error?: string, table?: SqlTableResult): string {
  if (output && error) return `${output}\n${error}`;
  if (output) return output;
  if (error) return `Error: ${error}`;
  if (table) return `[${table.rowCount} row${table.rowCount === 1 ? '' : 's'}]`;
  return passed ? '[Finished with 0 output]' : '';
}

/** Run a snippet through the singleton adapter (Python warms Pyodide once). */
async function executeSnippet(
  language: 'python' | 'javascript' | 'sql',
  code: string,
  setState: (state: RunState) => void,
  onDone?: (passed: boolean) => void,
): Promise<void> {
  const adapter = PyodideWorkerAdapter.getInstance();
  setState({ kind: 'boot', message: language === 'python' ? 'Initializing Python WASM runtime…' : 'Starting Web Worker…' });
  try {
    if (language === 'python') {
      await adapter.boot((message) => setState({ kind: 'boot', message }));
    }
    setState({ kind: 'running' });
    const result = await adapter.runCode(code, language);
    setState({
      kind: 'done',
      output: formatOutput(result.output, result.passed, result.error, result.table),
      passed: result.passed,
      error: result.error,
      durationMs: result.durationMs,
      table: result.table,
    });
    onDone?.(result.passed);
  } catch (error: any) {
    setState({ kind: 'done', output: `Error: ${error?.message || String(error)}`, passed: false, error: String(error?.message || error) });
    onDone?.(false);
  }
}

function InlineSymbolBar({ language, focused, busy, editorRef, onRun }: {
  language: string;
  focused: boolean;
  busy: boolean;
  editorRef: React.RefObject<FocusCodeEditorHandle | null>;
  onRun: () => void;
}) {
  // Only editable blocks pay for a matchMedia listener.
  const desktop = useMediaQuery('(min-width: 768px)');
  return (
    <MobileSymbolBar
      language={language}
      visible={!desktop && focused}
      running={busy}
      onInsert={(token) => editorRef.current?.insert(token)}
      onUndo={() => editorRef.current?.undo()}
      onRedo={() => editorRef.current?.redo()}
      onRun={onRun}
    />
  );
}

export function InlineSandboxBlock({ language, code, title, defaultOpen = true, editable = false, onSourceChange, onRunResult }: InlineSandboxProps) {
  const [state, setState] = useState<RunState>(IDLE);
  const [source, setSource] = useState(code);
  const [focused, setFocused] = useState(false);
  const editorRef = useRef<FocusCodeEditorHandle>(null);
  const normalized = normalizeLanguage(language);
  const runnable = Boolean(normalized);
  useEffect(() => { setSource(code); }, [code]);
  const busy = state.kind === 'boot' || state.kind === 'running';
  const statusLabel = state.kind === 'boot'
    ? (state.message || 'Starting…')
    : state.kind === 'running'
      ? 'Running…'
      : 'Run Demo';

  const handleRun = () => {
    if (busy) return;
    if (!normalized) {
      setState({ kind: 'done', output: `The inline sandbox runs JavaScript, Python and SQL only (not ${language}).`, passed: false });
      onRunResult?.({ passed: false, code: source, language });
      return;
    }
    setState(IDLE);
    const executed = source;
    void executeSnippet(normalized, executed, setState, (passed) => {
      onRunResult?.({ passed, code: executed, language });
    });
  };

  return (
    <div className="csb">
      <div className="csb-head">
        <span className="csb-label">
          <SquareTerminal size={13} aria-hidden />
          {title || `Interactive ${language} demo`}
        </span>
        <button
          type="button"
          className="csb-run"
          onClick={handleRun}
          disabled={busy || !runnable}
          title="Runs locally in a Web Worker — no server code execution"
        >
          {busy ? <RotateCcw size={12} className="csb-spin" aria-hidden /> : <Play size={12} aria-hidden />}
          {statusLabel}
        </button>
      </div>
      {defaultOpen && (editable ? (
        <div className="csb-editor">
          <FocusCodeEditor
            ref={editorRef}
            fileKey={`inline-${title || language}`}
            language={normalized || language}
            value={source}
            onChange={(next) => { setSource(next); onSourceChange?.(next); }}
            onRun={handleRun}
            onFocusChange={setFocused}
            ariaLabel={`Editable ${language} snippet`}
          />
        </div>
      ) : (
        <pre className="csb-code"><code>{code}</code></pre>
      ))}
      {state.kind === 'done' && (
        <div className={cx('csb-out', state.passed ? 'ok' : 'bad')} role="status">
          <span className="csb-out-label">
            {state.passed ? 'Output' : 'Error'}
            {typeof state.durationMs === 'number' ? ` · ${(state.durationMs / 1000).toFixed(2)}s` : ''}
          </span>
          <pre>{state.output}</pre>
          {state.table && state.table.columns.length > 0 && (
            <div className="rich-table-wrap csb-table">
              <table>
                <thead><tr>{state.table.columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
                <tbody>
                  {state.table.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell === null ? 'NULL' : String(cell)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {editable && (
        <InlineSymbolBar
          language={normalized || 'javascript'}
          focused={focused}
          busy={busy}
          editorRef={editorRef}
          onRun={handleRun}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------- sanitized demo mounts */

export type SandboxDemoData = {
  id?: string;
  kind?: string;
  title?: string;
  language?: string;
  html?: string;
  sanitized?: boolean;
  bytes?: number;
  code?: string;
};

type ExtractedSnippet = { language: 'python' | 'javascript' | 'sql'; code: string };

/** Pull an executable snippet out of sanitized demo markup without ever
 *  executing it. DOMParser builds an inert document (no scripts, no loads). */
function extractSnippet(html: string, declaredLanguage?: string): ExtractedSnippet | null {
  if (!html) return null;
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const candidates = Array.from(doc.querySelectorAll('pre, code, textarea'));
    for (const node of candidates) {
      const text = node.textContent || '';
      if (text.trim().length < 2) continue;
      const className = node.getAttribute('class') || node.parentElement?.getAttribute('class') || '';
      const dataLang = node.getAttribute('data-language') || node.getAttribute('data-lang') || node.parentElement?.getAttribute('data-language') || '';
      const hint = `${dataLang} ${className} ${declaredLanguage || ''}`.toLowerCase();
      const language: 'python' | 'javascript' | 'sql' | null = /\bpython\b|\bpy\b|language-py/.test(hint)
        ? 'python'
        : /\bsql\b|sqlite|language-sql/.test(hint)
          ? 'sql'
          : /\bjavascript\b|\bjs\b|language-js/.test(hint)
            ? 'javascript'
            : null;
      if (language) return { language, code: text.trim() };
    }
    const declared = normalizeLanguage(declaredLanguage);
    if (declared) {
      const first = candidates.map((node) => node.textContent || '').find((text) => text.trim().length >= 2);
      if (first) return { language: declared, code: first.trim() };
      // Raw code between the demo tags (no <pre>/<code> wrapper at all).
      const bodyText = (doc.body?.textContent || '').trim();
      if (bodyText.length >= 2 && bodyText.length <= 8000) return { language: declared, code: bodyText };
    }
  } catch {
    // A malformed fragment simply has no runnable snippet.
  }
  return null;
}

export function SandboxDemoCard({ demo }: { demo: SandboxDemoData }) {
  const html = typeof demo.html === 'string' ? demo.html : '';
  const language = String(demo.language || 'html').toLowerCase();
  const [state, setState] = useState<RunState>(IDLE);
  const [expanded, setExpanded] = useState(false);
  const safeHtml = demo.sanitized === false ? '' : html;
  const snippet = useMemo<ExtractedSnippet | null>(() => {
    // A payload the server did not vouch for is never parsed or executed.
    if (demo.sanitized === false) return null;
    if (demo.code && normalizeLanguage(language)) {
      return { language: normalizeLanguage(language) as 'python' | 'javascript' | 'sql', code: demo.code };
    }
    // Even an HTML demo can embed a runnable <pre class="language-python">.
    return extractSnippet(html, language);
  }, [demo.code, html, language]);

  useEffect(() => {
    setState(IDLE);
  }, [demo.id, html]);

  const busy = state.kind === 'boot' || state.kind === 'running';
  const statusLabel = state.kind === 'boot'
    ? (state.message || 'Starting…')
    : state.kind === 'running'
      ? 'Running…'
      : 'Run code';

  const handleRun = () => {
    if (!snippet || busy) return;
    setState(IDLE);
    void executeSnippet(snippet.language, snippet.code, setState);
  };

  const height = expanded ? 420 : 300;
  const codeOnly = ['python', 'javascript', 'js', 'sql', 'sqlite', 'code'].includes(language);
  const hasPreview = Boolean(safeHtml && !codeOnly);
  const codeText = snippet?.code || (demo.sanitized !== false && codeOnly ? html : '');

  return (
    <motion.section
      className="csb csb-demo"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING.soft}
    >
      <div className="csb-head">
        <span className="csb-label">
          <SquareTerminal size={13} aria-hidden />
          {demo.title || 'Interactive demo'}
        </span>
        <div className="csb-head-actions">
          {hasPreview && (
            <button
              type="button"
              className="csb-icon-btn"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? 'Collapse preview' : 'Expand preview'}
              title={expanded ? 'Collapse preview' : 'Expand preview'}
            >
              <ExternalLink size={13} aria-hidden />
            </button>
          )}
          {snippet && (
            <button type="button" className="csb-run" onClick={handleRun} disabled={busy}>
              {busy ? <RotateCcw size={12} className="csb-spin" aria-hidden /> : <Play size={12} aria-hidden />}
              {statusLabel}
            </button>
          )}
        </div>
      </div>

      {hasPreview ? (
        <iframe
          className="csb-frame"
          title={demo.title || 'Interactive demo preview'}
          sandbox=""
          srcDoc={safeHtml}
          style={{ height }}
          referrerPolicy="no-referrer"
          loading="lazy"
        />
      ) : codeText ? (
        <pre className="csb-code"><code>{codeText}</code></pre>
      ) : (
        <p className="csb-empty">This demo payload could not be displayed safely.</p>
      )}

      {state.kind === 'done' && (
        <div className={cx('csb-out', state.passed ? 'ok' : 'bad')} role="status">
          <span className="csb-out-label">
            {state.passed ? 'Output' : 'Error'}
            {typeof state.durationMs === 'number' ? ` · ${(state.durationMs / 1000).toFixed(2)}s` : ''}
          </span>
          <pre>{state.output}</pre>
        </div>
      )}
      <p className="csb-foot">
        {hasPreview
          ? 'Preview runs in a sandboxed frame. Code snippets execute locally in your browser.'
          : 'Runs locally in a Web Worker — nothing touches the server.'}
      </p>
    </motion.section>
  );
}
