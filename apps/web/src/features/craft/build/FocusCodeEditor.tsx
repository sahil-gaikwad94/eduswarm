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
import {
  Decoration, EditorView, ViewPlugin, crosshairCursor, drawSelection, dropCursor,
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
  ariaLabel?: string;
  className?: string;
};

function languageFor(path: string) {
  const ext = String(path || '').toLowerCase().split('.').pop() || '';
  if (ext === 'py') return python();
  if (ext === 'sql') return sql();
  return javascript();
}

const craftTheme = EditorView.theme({
  '&': { color: 'var(--ink)', backgroundColor: 'transparent', fontSize: '14px', height: '100%' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.55', overflow: 'auto' },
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

export const FocusCodeEditor = forwardRef<FocusCodeEditorHandle, FocusCodeEditorProps>(function FocusCodeEditor({
  value, onChange, fileKey, language, readOnly = false, editableLines = [], onRun, onFocusChange, ariaLabel, className,
}, ref) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const statesRef = useRef(new Map<string, EditorState>());
  const fileKeyRef = useRef(fileKey);
  const lastValueRef = useRef(value);
  const readOnlyCompartment = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onFocusRef = useRef(onFocusChange);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onFocusRef.current = onFocusChange;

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
        // Before defaultKeymap: Mod-Enter is insertBlankLine there.
        { key: 'Mod-Enter', run: () => { onRunRef.current?.(); return true; } },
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
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const next = update.state.doc.toString();
          lastValueRef.current = next;
          onChangeRef.current(next);
        }
        if (update.focusChanged) onFocusRef.current?.(update.view.hasFocus);
      }),
      accents.length ? editableLineAccents(accents) : [],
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
      if (!view || view.state.readOnly) return;
      undo(view);
      view.focus();
    },
    redo: () => {
      const view = viewRef.current;
      if (!view || view.state.readOnly) return;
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
  }), []);

  return <div ref={hostRef} className={['craft-focus-editor', className].filter(Boolean).join(' ')} />;
});
