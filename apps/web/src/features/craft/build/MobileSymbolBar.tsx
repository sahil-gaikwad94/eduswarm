/**
 * Language-adaptive symbol bar for the phone Build editor.
 *
 * Renders only under 768px while the CodeMirror editor has focus. Every key
 * cancels pointerdown's default so the soft keyboard (and the caret) never
 * blurs. The bar follows the keyboard through the VirtualKeyboard API on
 * Android and visualViewport on iOS/Firefox.
 */
import { useEffect } from 'react';
import { Loader2, Play } from 'lucide-react';

export type MobileSymbolBarProps = {
  language: string;
  visible: boolean;
  running?: boolean;
  onInsert: (token: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRun: () => void;
};

type SymbolKey = { label: string; token?: string; action?: 'undo' | 'redo' };

const SHARED_TAIL: SymbolKey[] = [{ label: 'Undo', action: 'undo' }, { label: 'Redo', action: 'redo' }];

const KEYS: Record<string, SymbolKey[]> = {
  javascript: [
    { label: 'Tab', token: '  ' }, { label: '{', token: '{' }, { label: '}', token: '}' },
    { label: '(', token: '(' }, { label: ')', token: ')' }, { label: '[', token: '[' },
    { label: ']', token: ']' }, { label: '=>', token: ' => ' }, { label: ':', token: ':' },
    { label: '=', token: ' = ' }, { label: ';', token: ';' }, { label: "'", token: "'" },
    { label: '"', token: '"' }, { label: '_', token: '_' }, ...SHARED_TAIL,
  ],
  python: [
    { label: 'Tab', token: '    ' }, { label: '⏎', token: '\n' }, { label: ':', token: ':' },
    { label: '(', token: '(' }, { label: ')', token: ')' }, { label: '[', token: '[' },
    { label: ']', token: ']' }, { label: '_', token: '_' }, { label: '=', token: ' = ' },
    { label: '->', token: ' -> ' }, { label: "'", token: "'" }, { label: '"', token: '"' },
    { label: ',', token: ', ' }, { label: '#', token: '#' }, ...SHARED_TAIL,
  ],
  sql: [
    { label: '*', token: '*' }, { label: '=', token: ' = ' }, { label: ',', token: ', ' },
    { label: ';', token: ';' }, { label: '(', token: '(' }, { label: ')', token: ')' },
    { label: "'", token: "'" }, { label: '!=', token: ' != ' }, { label: '<', token: ' < ' },
    { label: '>', token: ' > ' }, { label: '_', token: '_' }, ...SHARED_TAIL,
  ],
};

export function mobileKeysFor(language: string): SymbolKey[] {
  const lang = String(language || '').toLowerCase();
  if (lang === 'py' || lang === 'python' || lang === 'python3') return KEYS.python;
  if (lang === 'sql' || lang === 'sqlite' || lang === 'sqlite3') return KEYS.sql;
  return KEYS.javascript;
}

export function MobileSymbolBar({ language, visible, running, onInsert, onUndo, onRedo, onRun }: MobileSymbolBarProps) {
  useEffect(() => {
    if (!visible) return undefined;
    const vk = (navigator as any).virtualKeyboard;
    const previousOverlay = vk?.overlaysContent;
    if (vk) {
      try { vk.overlaysContent = true; } catch { /* unsupported */ }
    }
    const viewport = window.visualViewport;
    let frame = 0;
    const updateInset = () => {
      if (!viewport) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
        document.documentElement.style.setProperty('--kb-inset', `${Math.round(inset)}px`);
      });
    };
    updateInset();
    viewport?.addEventListener('resize', updateInset);
    viewport?.addEventListener('scroll', updateInset);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', updateInset);
      viewport?.removeEventListener('scroll', updateInset);
      document.documentElement.style.removeProperty('--kb-inset');
      if (vk && previousOverlay !== undefined) {
        try { vk.overlaysContent = previousOverlay; } catch { /* unsupported */ }
      }
    };
  }, [visible]);

  if (!visible) return null;
  const keys = mobileKeysFor(language);
  const activate = (key: SymbolKey) => {
    if (key.action === 'undo') onUndo();
    else if (key.action === 'redo') onRedo();
    else if (key.token !== undefined) onInsert(key.token);
  };

  return (
    <div className="mobile-symbol-bar" role="toolbar" aria-label={`${language} symbols`}>
      <div className="msb-scroll">
        {keys.map((key, index) => (
          <button
            key={`${key.label}-${index}`}
            type="button"
            className="msb-key"
            aria-label={key.action ? key.label : `Insert ${key.label}`}
            onPointerDown={(event) => {
              // Keeps the soft keyboard open and the caret alive.
              event.preventDefault();
              activate(key);
            }}
            onKeyDown={(event) => {
              // Pointerdown never fires for keyboard users; handle Enter/Space once.
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              activate(key);
            }}
          >
            {key.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="msb-run"
        disabled={running}
        aria-label="Run and verify"
        onPointerDown={(event) => { event.preventDefault(); onRun(); }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          onRun();
        }}
      >
        {running ? <Loader2 size={14} className="msb-spin" aria-hidden /> : <Play size={13} aria-hidden />}
        Run
      </button>
    </div>
  );
}
