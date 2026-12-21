/**
 * Focus-Zone editor: locked context lines above/below one editable focus zone
 * (between the blueprint's sentinel comments). Handles line numbers, tab
 * indentation, Ctrl/Cmd+Enter to run tests, and a 40px mobile symbol bar that
 * sits above the virtual keyboard via visualViewport.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Lock, Play, RotateCcw } from 'lucide-react';
import { composeFocusCode, splitFocusLines } from './model';

export type FocusCodeEditorProps = {
  code: string;
  fileName?: string;
  language?: string;
  runtime?: string;
  onChange: (nextCode: string) => void;
  onRunShortcut?: () => void;
  onReset?: () => void;
  readOnly?: boolean;
  busy?: boolean;
  resetLabel?: string;
};

const SYMBOLS = ['  ', '(', ')', '{', '}', '[', ']', ':', ';', '=', '+', '-', '*', '/', '.', ',', '"', "'", '=>', '_', '\\n'];

export function FocusCodeEditor({
  code,
  fileName,
  language,
  runtime,
  onChange,
  onRunShortcut,
  onReset,
  readOnly = false,
  busy = false,
  resetLabel = 'Reset to seed',
}: FocusCodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [focused, setFocused] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const blurTimer = useRef<number | null>(null);

  const split = useMemo(() => splitFocusLines(code), [code]);
  const zoneOriginal = split.zoneLines.join('\n');
  const zoneText = zoneOriginal;

  const firstEditableIndex = split.lines.findIndex((line) => line.editable);
  const lastEditableIndex = split.lines.reduce((found, line, index) => (line.editable ? index : found), -1);
  const hasEditableLines = firstEditableIndex >= 0;
  const isEditableAll = !split.hasZone;
  const beforeLines = split.hasZone
    ? (hasEditableLines ? split.lines.slice(0, firstEditableIndex) : split.lines)
    : [];
  const afterLines = split.hasZone && hasEditableLines ? split.lines.slice(lastEditableIndex + 1) : [];
  const zoneStartNumber = hasEditableLines
    ? (split.lines[firstEditableIndex]?.number ?? 1)
    : split.hasZone
      ? ((split.lines[split.lines.length - 1]?.number ?? 0) + 1)
      : (split.lines[0]?.number ?? 1);
  const currentZoneLineCount = Math.max(1, zoneText.split('\n').length);
  const originalZoneLineCount = Math.max(1, split.zoneLines.length);
  const lineDelta = currentZoneLineCount - originalZoneLineCount;
  const indent = runtime === 'pyodide' ? '    ' : '  ';

  // Auto-grow the textarea so the full focus zone is visible without inner scroll.
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.max(120, textarea.scrollHeight)}px`;
  }, [zoneText, code, isEditableAll]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - (viewport.height + viewport.offsetTop));
      setKeyboardInset(inset);
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    update();
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => () => {
    if (blurTimer.current) window.clearTimeout(blurTimer.current);
  }, []);

  const applyZone = (nextZone: string) => {
    if (readOnly) return;
    onChange(isEditableAll && !split.hasZone ? nextZone : composeFocusCode(code, nextZone));
  };

  const insertSnippet = (snippet: string) => {
    const textarea = textareaRef.current;
    if (!textarea || readOnly) return;
    const start = textarea.selectionStart ?? zoneText.length;
    const end = textarea.selectionEnd ?? start;
    const nextZone = `${zoneText.slice(0, start)}${snippet}${zoneText.slice(end)}`;
    applyZone(nextZone);
    window.requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.focus();
      const position = start + snippet.length;
      try { node.setSelectionRange(position, position); } catch { /* not focusable yet */ }
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      insertSnippet(indent);
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onRunShortcut?.();
      return;
    }
    if (event.key === 'Escape') {
      event.currentTarget.blur();
    }
  };

  const showZoneEditor = !readOnly;
  const lockedZone = !showZoneEditor;

  return (
    <div className="bwe-editor">
      <div className="bwe-editor-head">
        <span className="bwe-editor-file">
          <span className="bwe-dot" aria-hidden />
          {fileName || 'focus file'}
          {language && <em>{language}</em>}
        </span>
        <div className="bwe-editor-actions">
          {onReset && (
            <button type="button" className="bwe-ghost-btn" onClick={onReset} title={resetLabel}>
              <RotateCcw size={12} aria-hidden /> {resetLabel}
            </button>
          )}
          {onRunShortcut && (
            <button type="button" className="bwe-run-btn" onClick={() => onRunShortcut()} disabled={busy}>
              <Play size={12} aria-hidden /> {busy ? 'Running…' : 'Run tests'}
            </button>
          )}
        </div>
      </div>

      {split.hasZone && (
        <p className="bwe-zone-note">
          <Lock size={11} aria-hidden /> Locked lines come from earlier commits. Edit only the highlighted focus zone.
        </p>
      )}

      <div className="bwe-code" role="group" aria-label={`${fileName || 'focus file'} code`}>
        {beforeLines.length > 0 && (
          <div className="bwe-locked" aria-label="Locked context above focus zone">
            {beforeLines.map((line) => (
              <div className="bwe-line locked" key={line.number}>
                <span className="bwe-ln" aria-hidden>{line.number}</span>
                <span className="bwe-line-text">{line.text || ' '}</span>
              </div>
            ))}
          </div>
        )}

        {showZoneEditor ? (
          <div className="bwe-edit-row">
            <pre className="bwe-gutter" aria-hidden>
              {Array.from({ length: currentZoneLineCount }, (_, index) => zoneStartNumber + index).join('\n')}
            </pre>
            <textarea
              ref={textareaRef}
              className="bwe-zone"
              value={zoneText}
              onChange={(event) => applyZone(event.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (blurTimer.current) window.clearTimeout(blurTimer.current);
                setFocused(true);
              }}
              onBlur={() => {
                blurTimer.current = window.setTimeout(() => setFocused(false), 140);
              }}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              wrap="off"
              rows={currentZoneLineCount}
              aria-label="Editable focus zone"
              disabled={readOnly}
            />
          </div>
        ) : (
          <div className="bwe-locked zone-preview" aria-label="Focus zone (read only)">
            {(split.hasZone ? split.zoneLines : split.lines.map((line) => line.text)).map((text, index) => (
              <div className="bwe-line locked" key={`zone-${index}`}>
                <span className="bwe-ln" aria-hidden>{zoneStartNumber + index}</span>
                <span className="bwe-line-text">{text || ' '}</span>
              </div>
            ))}
          </div>
        )}

        {afterLines.length > 0 && (
          <div className="bwe-locked" aria-label="Locked context below focus zone">
            {afterLines.map((line) => (
              <div className="bwe-line locked" key={line.number}>
                <span className="bwe-ln" aria-hidden>{line.number}</span>
                <span className="bwe-line-text">{line.text || ' '}</span>
              </div>
            ))}
          </div>
        )}
        {lockedZone && !split.hasZone && (
          <p className="bwe-zone-empty">This file has no focus zone; the whole file is read only.</p>
        )}
        {lineDelta !== 0 && afterLines.length > 0 && (
          <span className="sr-only">Line numbers below the focus zone shift by {lineDelta}.</span>
        )}
      </div>

      {showZoneEditor && focused && (
        <div
          className="bwe-symbols"
          style={{ bottom: `${keyboardInset}px` }}
          role="toolbar"
          aria-label="Code symbols"
          onMouseDown={(event) => event.preventDefault()}
        >
          {SYMBOLS.map((symbol) => (
            <button
              type="button"
              key={symbol}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insertSnippet(symbol === '\\n' ? '\n' : symbol)}
              aria-label={symbol === '\\n' ? 'New line' : symbol === '  ' ? 'Indent' : `Insert ${symbol}`}
            >
              {symbol === '  ' ? '⇥' : symbol === '\\n' ? '↵' : symbol}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
