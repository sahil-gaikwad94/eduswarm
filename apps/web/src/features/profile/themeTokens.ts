/**
 * Concrete hex values for the Phase 3 profile palette.
 *
 * DOM renderers use CSS custom properties (`var(--pf-brass)`), but inline SVGs
 * serialized into `data:image/svg+xml` and drawn into `<canvas>` cannot resolve
 * them. Export and canvas paths therefore ask this resolver for real colors.
 */

export type ProfileTheme = 'light' | 'dark';

export const PROFILE_TOKEN_HEX: Record<string, { light: string; dark: string }> = {
  '--pf-canvas': { light: '#FAF9F6', dark: '#0E0E0E' },
  '--pf-surface': { light: '#F4F4F2', dark: '#141413' },
  '--pf-elevated': { light: '#ECEAE4', dark: '#1E1D1B' },
  '--pf-rule': { light: '#D6D3CB', dark: '#2E2C28' },
  '--pf-ink': { light: '#1C1917', dark: '#F2EFE9' },
  '--pf-ink-2': { light: '#57534E', dark: '#B5B0A6' },
  '--pf-brass': { light: '#8A6414', dark: '#C89B3C' },
  '--pf-vermilion': { light: '#B8332A', dark: '#E05A4E' },
  '--pf-prussian': { light: '#1A3657', dark: '#6EA0C9' },
  '--pf-teal': { light: '#1E5C5E', dark: '#45B7B8' },
  '--pf-spark': { light: '#B45309', dark: '#F59E0B' },
};

/** Returns every token for one theme, keyed by its CSS custom property name. */
export function getResolvedProfileTokens(theme: ProfileTheme): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, pair] of Object.entries(PROFILE_TOKEN_HEX)) out[name] = pair[theme];
  return out;
}

/** One token, with a safe fallback for callers that only need a single hue. */
export function pfToken(name: string, theme: ProfileTheme, fallback = '#8A6414'): string {
  return PROFILE_TOKEN_HEX[name]?.[theme] || fallback;
}

export function currentProfileTheme(): ProfileTheme {
  try {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}
