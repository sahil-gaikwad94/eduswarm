/** Haptics — a quiet layer of physical feedback where the platform has it. */

type Pattern = number | number[];

const PATTERNS: Record<string, Pattern> = {
  light: 8,
  medium: 14,
  select: 6,
  success: [10, 40, 18],
  error: [24, 50, 24],
  celebrate: [12, 30, 12, 30, 22],
};

export function haptic(kind: keyof typeof PATTERNS = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try { navigator.vibrate(PATTERNS[kind] ?? 8); } catch { /* blocked by the browser */ }
}
