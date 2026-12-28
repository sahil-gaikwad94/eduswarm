/**
 * One CodeMirror 6 view for the active Build file.
 *
 * Only the active file gets a mounted EditorView (never five hidden instances
 * on a phone). Switching files swaps the EditorState from a Map, so each
 * file keeps its own undo history. Extensions are the minimal hand-picked set
 * the blueprint asks for, themed entirely with EduSwarm CSS variables.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Compartment, EditorState, RangeSetBuilder } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, crosshairCursor, drawSelection, dropCursor,
  highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers,
  rectangularSelection, type DecorationSet, type ViewUpdate,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, undo } from '@codemirror/commands';
import {
  bracketMatching, defaultHighlightStyle, indentOnInput, syntaxHighlighting,
} from '@codemirror/language';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';

export type FocusCodeEditorHandle = {
  insert: (text: string) => void;
  undo: () => void;
  redo: () => void;
  focus: () => void;
  getValue: () => string;
  resetTo: (content: string) => void;
  /** Companion choreography: wash lines + scroll them into view. */
  highlightLines: (range: { fromLine: number; toLine: number; message?: string }) => void;
  /** Ghost diff: show proposed replacement under the range with Accept/Reject. */
  showInlineDiff: (diff: { fromLine: number; toLine: number; newText: string }) => void;
  applyInlineDiff: () => void;
  clearAgentMarkups: () => void;
};

export type FocusCodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  /** Stable identity of the active file (path). Drives per-file state. */
  fileKey: string;
  /** Optional language hint when fileKey has no extension (inline demos). */
  language?: string;
  readOnly?: boolean;
  /** 1-based line ranges that get the brass editable gutter accent. */
  editableLines?: Array<[number, number]>;
  onRun?: () => void;
  onFocusChange?: (focused: boolean) => void;
  /** Fired by the ghost-diff widget's Accept / Reject buttons. */
  onInlineDiffDecision?: (decision: 'accept' | 'reject') => void;
  ariaLabel?: string;
  className?: string;
};

/** Pure extension dispatch (unit-tested): TS files get the TS grammar. */
export function languageExtensionFor(path: string): 'ts' | 'tsx' | 'js' | 'jsx' | 'py' | 'sql' | '' {
  const ext = String(path || '').toLowerCase().split('.').pop() || '';
  if (ext === 'ts' || ext === 'tsx' || ext === 'js' || ext === 'jsx' || ext === 'py' || ext === 'sql') return ext;
  return '';
}

function languageFor(path: string) {
  const ext = languageExtensionFor(path);
  if (ext === 'py') return python();
  if (ext === 'sql') return sql();
  if (ext === 'ts') return javascript({ typescript: true });
  if (ext === 'tsx') return javascript({ typescript: true, jsx: true });
  if (ext === 'jsx') return javascript({ jsx: true });
  return javascript();
}

const craftTheme = EditorView.theme({
  '&': { color: 'var(--ink)', backgroundColor: 'transparent', fontSize: '14px', height: '100%' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: 1.55, overflow: 'auto' },
  '.cm-content': { padding: '10px 0', caretColor: 'var(--sky-gold)' },
  '.cm-line': { padding: '0 10px' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--ink-3)', border: 'none', paddingLeft: '4px' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 4px', minWidth: '28px' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--sky-gold) 8%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--ink)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--sky-gold) 26%, transparent)',
  },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--sky-gold)' },
  '.cm-matchingBracket': {
    backgroundColor: 'color-mix(in srgb, var(--sky-gold) 18%, transparent)',
    outline: '1px solid color-mix(in srgb, var(--sky-gold) 35%, transparent)',
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: '8px',
    color: 'var(--ink)',
  },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--surface-2)', color: 'var(--ink)' },
});

/** Brass left accent on editable starter lines. */
function editableLineAccents(ranges: Array<[number, number]>) {
  const build = (view: EditorView): DecorationSet => {
    const builder = new RangeSetBuilder<Decoration>();
    if (!ranges.length) return builder.finish();
    for (const visible of view.visibleRanges) {
      let line = view.state.doc.lineAt(visible.from);
      while (line.from <= visible.to) {
        if (ranges.some(([start, end]) => line.number >= start && line.number <= end)) {
          builder.add(line.from, line.from, Decoration.line({ class: 'cm-craft-editable' }));
        }
        if (line.to + 1 > view.state.doc.length) break;
        line = view.state.doc.lineAt(line.to + 1);
      }
    }
    return builder.finish();
  };
  return ViewPlugin.fromClass(class {
    decorations: DecorationSet;
    constructor(view: EditorView) { this.decorations = build(view); }
    update(update: ViewUpdate) { if (update.docChanged || update.viewportChanged) this.decorations = build(update.view); }
  }, { decorations: (plugin) => plugin.decorations });
}

/* ---------------------------------------------- companion choreography */

type InlineDiffPayload = { fromLine: number; toLine: number; newText: string };
type Choreography =
  | { kind: 'highlight'; fromLine: number; toLine: number; message?: string }
  | { kind: 'diff'; payload: InlineDiffPayload; onDecision: (d: 'accept' | 'reject') => void };

class InlineDiffWidget extends WidgetType {
  constructor(private readonly payload: InlineDiffPayload, private readonly onDecision: (d: 'accept' | 'reject') => void) {
    super();
  }
  eq(other: InlineDiffWidget): boolean {
    return other.payload.newText === this.payload.newText
      && other.payload.fromLine === this.payload.fromLine
      && other.payload.toLine === this.payload.toLine;
  }
  toDOM(): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'cm-inline-diff';
    const head = document.createElement('div');
    head.className = 'cm-inline-diff-head';
    const title = document.createElement('span');
    title.textContent = 'Companion suggestion';
    const accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'cm-inline-diff-btn cm-inline-diff-accept';
    accept.textContent = 'Accept (Mod-Enter)';
    accept.addEventListener('click', () => this.onDecision('accept'));
    const reject = document.createElement('button');
    reject.type = 'button';
    reject.className = 'cm-inline-diff-btn';
    reject.textContent = 'Reject (Esc)';
    reject.addEventListener('click', () => this.onDecision('reject'));
    head.append(title, accept, reject);
    const pre = document.createElement('pre');
    pre.className = 'cm-inline-diff-text';
    pre.textContent = this.payload.newText;
    wrap.append(head, pre);
    return wrap;
  }
  ignoreEvent(): boolean { return false; }
}

function highlightDecorations(view: EditorView, fromLine: number, toLine: number, message?: string): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const doc = view.state.doc;
  const start = Math.max(1, Math.min(fromLine, doc.lines));
  const end = Math.max(start, Math.min(toLine, doc.lines));
  for (let n = start; n <= end; n += 1) {
    const line = doc.line(n);
    builder.add(line.from, line.from, Decoration.line({ class: 'cm-agent-highlight' }));
  }
  if (message) {
    const anchor = doc.line(start).to;
    builder.add(anchor, anchor, Decoration.widget({
      widget: new InlineDiffWidget(
        { fromLine: start, toLine: end, newText: message },
        () => { /* note-only widget: buttons dismiss via clear in workspace */ },
      ),
      side: 1,
    }));
  }
  return builder.finish();
}

function inlineDiffDecorations(view: EditorView, payload: InlineDiffPayload, onDecision: (d: 'accept' | 'reject') => void): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const doc = view.state.doc;
  const start = Math.max(1, Math.min(payload.fromLine, doc.lines));
  const end = Math.max(start, Math.min(payload.toLine, doc.lines));
  for (let n = start; n <= end; n += 1) {
    const line = doc.line(n);
    builder.add(line.from, line.from, Decoration.line({ class: 'cm-inline-diff-old' }));
  }
  const anchor = doc.line(end).to;
  builder.add(anchor, anchor, Decoration.widget({
    widget: new InlineDiffWidget(payload, onDecision),
    side: 1,
  }));
  return builder.finish();
}

/**
 * Companion choreography provider: reads the mutable choreography ref on
 * each decorations-facet evaluation so highlightLines / showInlineDiff take
 * effect without remounting the editor.
 */
class ChoreographyPluginInstance {
  view: EditorView;
  constructor(view: EditorView) { this.view = view; }
  update(update: ViewUpdate) { void update; }
}

function makeChoreographyPlugin(getChoreo: () => Choreography | null) {
  return ViewPlugin.fromClass(ChoreographyPluginInstance as any, {
    decorations: (inst: { view: EditorView }) => {
      const choreo = getChoreo();
      if (!choreo) return Decoration.none;
      if (choreo.kind === 'highlight') return highlightDecorations(inst.view, choreo.fromLine, choreo.toLine, choreo.message);
      return inlineDiffDecorations(inst.view, choreo.payload, choreo.onDecision);
    },
  });
}

export const FocusCodeEditor = forwardRef<FocusCodeEditorHandle, FocusCodeEditorProps>(function FocusCodeEditor({
  value, onChange, fileKey, language, readOnly = false, editableLines = [], onRun, onFocusChange, onInlineDiffDecision, ariaLabel, className,
}, ref) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const statesRef = useRef(new Map<string, EditorState>());
  const fileKeyRef = useRef(fileKey);
  const lastValueRef = useRef(value);
  const readOnlyCompartment = useRef(new Compartment());
  const choreoRef = useRef<Choreography | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onFocusRef = useRef(onFocusChange);
  const onInlineDiffDecisionRef = useRef(onInlineDiffDecision);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onFocusRef.current = onFocusChange;
  onInlineDiffDecisionRef.current = onInlineDiffDecision;

  function applyPendingDiff(view: EditorView): void {
    const pending = choreoRef.current;
    if (!pending || pending.kind !== 'diff') return;
    choreoRef.current = null;
    const diff = pending.payload;
    const doc = view.state.doc;
    const fromLine = Math.max(1, Math.min(diff.fromLine, doc.lines));
    const toLine = Math.max(fromLine, Math.min(diff.toLine, doc.lines));
    const from = doc.line(fromLine).from;
    const to = doc.line(toLine).to;
    view.dispatch({
      changes: { from, to, insert: diff.newText },
      selection: { anchor: from + diff.newText.length },
    });
    view.focus();
  }

  function setChoreo(choreo: Choreography | null): void {
    choreoRef.current = choreo;
    // Force a decorations re-evaluation on the mounted view.
    const view = viewRef.current;
    if (view) {
      const anchor = view.state.selection.main.head;
      view.dispatch({ selection: { anchor } });
    }
  }

  const createState = (doc: string, key: string, locked: boolean, accents: Array<[number, number]>): EditorState => EditorState.create({
    doc,
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      bracketMatching(),
      closeBrackets(),
      autocompletion(),
      rectangularSelection(),
      crosshairCursor(),
      highlightActiveLine(),
      keymap.of([
        // Before defaultKeymap: Mod-Enter accepts a pending ghost diff when
        // one is showing, otherwise it is insertBlankLine there → Run.
        {
          key: 'Mod-Enter',
          run: (view) => {
            if (choreoRef.current?.kind === 'diff') {
              applyPendingDiff(view);
              onInlineDiffDecisionRef.current?.('accept');
              return true;
            }
            onRunRef.current?.();
            return true;
          },
        },
        {
          key: 'Escape',
          run: (view) => {
            if (choreoRef.current?.kind !== 'diff') return false;
            setChoreo(null);
            onInlineDiffDecisionRef.current?.('reject');
            return true;
          },
        },
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        ...completionKeymap,
        indentWithTab,
      ]),
      languageFor(language || key),
      craftTheme,
      EditorView.contentAttributes.of({
        autocapitalize: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
        autocomplete: 'off',
        'aria-label': ariaLabel || `Code editor for ${key}`,
      }),
      readOnlyCompartment.current.of(EditorState.readOnly.of(locked)),
      makeChoreographyPlugin(() => choreoRef.current),
      accents.length ? editableLineAccents(accents) : [],
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const next = update.state.doc.toString();
          lastValueRef.current = next;
          onChangeRef.current(next);
        }
        if (update.focusChanged) onFocusRef.current?.(update.view.hasFocus);
      }),
    ],
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const state = createState(value, fileKey, readOnly, editableLines);
    const view = new EditorView({ state, parent: host });
    viewRef.current = view;
    statesRef.current.set(fileKey, state);
    fileKeyRef.current = fileKey;
    lastValueRef.current = value;
    return () => {
      view.destroy();
      viewRef.current = null;
      onFocusRef.current?.(false);
    };
    // The view is created once; props flow through refs and separate effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap file: preserve the outgoing state (with its undo history) in the map.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const previous = fileKeyRef.current;
    if (previous === fileKey) return;
    statesRef.current.set(previous, view.state);
    const next = statesRef.current.get(fileKey) ?? createState(value, fileKey, readOnly, editableLines);
    view.setState(next);
    fileKeyRef.current = fileKey;
    lastValueRef.current = next.doc.toString();
    view.focus();
    // Only the file identity drives a swap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileKey]);

  // External value changes (reset, restore) replace the document; echoes of
  // our own onChange are ignored.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value === current || value === lastValueRef.current) return;
    view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: readOnlyCompartment.current.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  useImperativeHandle(ref, () => ({
    insert: (text: string) => {
      const view = viewRef.current;
      if (!view || view.state.readOnly) return;
      const range = view.state.selection.main;
      view.dispatch({ changes: { from: range.from, to: range.to, insert: text }, selection: { anchor: range.from + text.length } });
      view.focus();
    },
    undo: () => {
      const view = viewRef.current;
      if (!view) return;
      undo(view);
      view.focus();
    },
    redo: () => {
      const view = viewRef.current;
      if (!view) return;
      redo(view);
      view.focus();
    },
    focus: () => viewRef.current?.focus(),
    getValue: () => viewRef.current?.state.doc.toString() ?? '',
    resetTo: (content: string) => {
      const view = viewRef.current;
      if (!view || view.state.readOnly) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: content } });
      view.focus();
    },
    highlightLines: (range) => {
      const view = viewRef.current;
      if (!view || view.state.readOnly) return;
      const fromLine = Math.max(1, Math.min(range.fromLine, view.state.doc.lines));
      const toLine = Math.max(fromLine, Math.min(range.toLine, view.state.doc.lines));
      setChoreo({ kind: 'highlight', fromLine, toLine, message: range.message });
      view.focus();
    },
    showInlineDiff: (diff) => {
      const view = viewRef.current;
      if (!view || view.state.readOnly) return;
      const onDecision = (decision: 'accept' | 'reject') => {
        if (decision === 'accept') {
          applyPendingDiff(view);
          onInlineDiffDecisionRef.current?.('accept');
        } else {
          choreoRef.current = null;
          onInlineDiffDecisionRef.current?.('reject');
        }
      };
      setChoreo({ kind: 'diff', payload: diff, onDecision });
      view.focus();
    },
    applyInlineDiff: () => {
      const view = viewRef.current;
      if (!view) return;
      applyPendingDiff(view);
    },
    clearAgentMarkups: () => {
      setChoreo(null);
    },
  }), []);

  return <div ref={hostRef} className={['craft-focus-editor', className].filter(Boolean).join(' ')} />;
});
