/**
 * Null-origin simulator frame (Phase 3 Tier B): companion-authored
 * {html, css, js} runs in `<iframe sandbox="allow-scripts">` — strictly no
 * `allow-same-origin`, so the document cannot read cookies, localStorage,
 * or the parent DOM. A strict CSP meta (`default-src 'none'`) blocks all
 * network. Host theme tokens sync in via `postMessage` whenever the
 * document theme/world flips, so simulators stay native in light/dark.
 */
import { useEffect, useRef } from 'react';

export interface SimulatorCode {
  html: string;
  css: string;
  js: string;
  version?: number;
}

const THEME_VARS = [
  '--bg', '--bg-2', '--surface', '--surface-2', '--surface-3', '--ink', '--ink-2', '--ink-3',
  '--line', '--line-2', '--solid', '--solid-ink', '--code-bg', '--chrome-bg', '--accent-strong',
  '--sky-gold', '--sky-verdict-good', '--sky-verdict-bad',
] as const;

const THEME_LISTENER = [
  "window.addEventListener('message', function (e) {",
  "  if (!e.data || e.data.type !== 'eduswarm:theme') return;",
  "  var vars = e.data.vars || {};",
  "  var root = document.documentElement;",
  "  Object.keys(vars).forEach(function (k) { root.style.setProperty(k, vars[k]); });",
  "});",
].join('\n');

/** Pure document builder (unit-tested): CSP + theme listener + author code. */
export function wrapSimulatorDocument(code: SimulatorCode): string {
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:;">',
    `<style>${code.css || ''}</style></head><body>${code.html || ''}`,
    `<script>${THEME_LISTENER}</script>`,
    `<script>${code.js || ''}</script></body></html>`,
  ].join('');
}

function readThemeVars(): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof document === 'undefined') return out;
  const style = getComputedStyle(document.documentElement);
  for (const name of THEME_VARS) {
    const value = style.getPropertyValue(name).trim();
    if (value) out[name] = value;
  }
  return out;
}

export function SimulatorFrame({
  code, title = 'Interactive simulator', height = 420,
}: { code: SimulatorCode; title?: string; height?: number }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const post = () => {
      try { frameRef.current?.contentWindow?.postMessage({ type: 'eduswarm:theme', vars: readThemeVars() }, '*'); } catch { /* detached */ }
    };
    post();
    const observer = new MutationObserver(post);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    const timer = window.setTimeout(post, 150);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [code.version, code.html]);

  return (
    <iframe
      ref={frameRef}
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={wrapSimulatorDocument(code)}
      style={{ width: '100%', height, border: 0, borderRadius: 12, background: 'var(--surface)' }}
      loading="lazy"
    />
  );
}
