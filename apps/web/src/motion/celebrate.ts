/** Milestone moments: confetti in the live palette + a haptic tap. */
import confetti from 'canvas-confetti';
import { haptic } from '../lib/haptics';

type Kind = 'complete' | 'level' | 'correct' | 'streak';

function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export function celebrate(kind: Kind = 'complete', origin?: { x: number; y: number }): void {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { haptic('success'); return; }

  const palette = [token('--accent', '#2563ff'), token('--flame', '#ff5b2e'), token('--lime', '#b9f440'), token('--gold', '#ffc53d'), '#ffffff'];
  const at = origin || { x: 0.5, y: 0.62 };

  if (kind === 'correct') {
    confetti({ particleCount: 26, spread: 48, startVelocity: 20, origin: at, colors: palette, scalar: 0.8, ticks: 110 });
    haptic('success');
    return;
  }
  if (kind === 'streak') {
    const warm = [token('--flame', '#ff5b2e'), token('--gold', '#ffc53d'), '#ffffff'];
    confetti({ particleCount: 60, spread: 62, startVelocity: 26, origin: at, colors: warm, ticks: 150 });
    haptic('celebrate');
    return;
  }

  confetti({ particleCount: kind === 'level' ? 110 : 80, spread: 72, origin: at, colors: palette, ticks: 170 });
  window.setTimeout(() => confetti({ particleCount: 36, angle: 60, spread: 55, origin: { x: 0.02, y: 0.7 }, colors: palette }), 130);
  window.setTimeout(() => confetti({ particleCount: 36, angle: 120, spread: 55, origin: { x: 0.98, y: 0.7 }, colors: palette }), 230);
  haptic('celebrate');
}

/** Normalised viewport origin for a DOM element — confetti bursts from where the action happened. */
export function originOf(element: Element | null): { x: number; y: number } | undefined {
  if (!element) return undefined;
  const rect = element.getBoundingClientRect();
  return { x: (rect.left + rect.width / 2) / window.innerWidth, y: (rect.top + rect.height / 2) / window.innerHeight };
}
