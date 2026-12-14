/**
 * Theme + universe engine.
 *
 * - `data-theme`    → "light" | "dark"   (resolved, never "system")
 * - `data-universe` → "gate-cs" | "web-dev" | "ai-ml"
 *
 * Both live on <html> so every token cascade — including the WebGL scenes,
 * which read the same attributes — changes with one attribute write.
 */
import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type UniverseId = 'gate-cs' | 'web-dev' | 'ai-ml';

const THEME_KEY = 'eduswarm.theme';
const UNIVERSE_KEY = 'eduswarm.goal';

export const UNIVERSES: Array<{
  id: UniverseId;
  title: string;
  short: string;
  world: string;
  blurb: string;
  glyph: string;
}> = [
  { id: 'gate-cs', title: 'GATE CSE', short: 'GATE CSE', world: 'The Atlantic', glyph: '∑', blurb: 'PYQ-first exam preparation across every GATE CS subject.' },
  { id: 'web-dev', title: 'Full-stack Engineering', short: 'Full-stack', world: 'The Reef', glyph: '</>', blurb: 'From HTML and TypeScript to system design and production.' },
  { id: 'ai-ml', title: 'AI / ML Engineering', short: 'AI / ML', world: 'The Twilight Zone', glyph: 'λ', blurb: 'Math, classical ML, deep learning, LLM apps and MLOps.' },
];

export function universeById(id: string) {
  return UNIVERSES.find((u) => u.id === id) || UNIVERSES[0];
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

export function readMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  } catch { /* private mode */ }
  return 'system';
}

export function resolveMode(mode: ThemeMode): 'light' | 'dark' {
  return mode === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : mode;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { ready: Promise<void> };
};

/**
 * Switch theme with a circular reveal from `origin` when the browser supports
 * the View Transitions API; otherwise swap instantly.
 */
export function applyTheme(mode: ThemeMode, origin?: { x: number; y: number }): void {
  const next = resolveMode(mode);
  const root = document.documentElement;
  const commit = () => {
    root.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, mode); } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent('eduswarm:theme', { detail: { theme: next, mode } }));
  };

  const doc = document as ViewTransitionDocument;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduced || !origin) { commit(); return; }

  const transition = doc.startViewTransition(commit);
  transition.ready
    .then(() => {
      const endRadius = Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y));
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${endRadius}px at ${origin.x}px ${origin.y}px)`] },
        { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => { /* the attribute is already committed */ });
}

export function applyUniverse(id: string): void {
  const safe = (UNIVERSES.find((u) => u.id === id)?.id || 'gate-cs') as UniverseId;
  if (document.documentElement.dataset.universe !== safe) {
    document.documentElement.dataset.universe = safe;
  }
  try { localStorage.setItem(UNIVERSE_KEY, safe); } catch { /* private mode */ }
}

export function readUniverse(): UniverseId {
  try {
    const stored = localStorage.getItem(UNIVERSE_KEY);
    if (stored && UNIVERSES.some((u) => u.id === stored)) return stored as UniverseId;
  } catch { /* private mode */ }
  return 'gate-cs';
}

/** React binding: current mode, resolved theme, and setters. */
export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => resolveMode(readMode()));

  useEffect(() => {
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.theme) setTheme(detail.theme);
    };
    window.addEventListener('eduswarm:theme', onChange);
    return () => window.removeEventListener('eduswarm:theme', onChange);
  }, []);

  // Follow the OS while the learner is on "system".
  useEffect(() => {
    if (mode !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystem = () => applyTheme('system');
    mq.addEventListener('change', onSystem);
    return () => mq.removeEventListener('change', onSystem);
  }, [mode]);

  const setMode = useCallback((next: ThemeMode, origin?: { x: number; y: number }) => {
    setModeState(next);
    applyTheme(next, origin);
  }, []);

  return { mode, theme, setMode };
}
