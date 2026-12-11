/**
 * Mass burst — when an answer lands, a few grams of the idea fly off the
 * control you touched and get pulled back into the page. Confetti is a party
 * trick; this is the product's own physics, drawn in CSS so it costs no canvas
 * and dies after a second.
 *
 * Purely additive: `massBurst()` mutates the DOM, nothing re-renders.
 */

const DOTS = 7;

export type BurstTone = 'good' | 'bad' | 'gold';

/** Normalised viewport origin of an element (falls back to the given point). */
export function burstOrigin(element: Element | null, fallback = { x: 0.5, y: 0.5 }): { x: number; y: number } {
  if (!element) return fallback;
  const rect = element.getBoundingClientRect();
  if (!rect.width && !rect.height) return fallback;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function massBurst(origin: { x: number; y: number }, tone: BurstTone = 'good'): void {
  if (typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const host = document.createElement('div');
  host.className = 'mass-burst';
  host.setAttribute('aria-hidden', 'true');
  host.style.left = `${origin.x}px`;
  host.style.top = `${origin.y}px`;
  host.dataset.tone = tone;

  for (let i = 0; i < DOTS; i += 1) {
    const dot = document.createElement('i');
    const angle = (Math.PI * 2 * i) / DOTS + Math.random() * 0.6;
    const distance = 34 + Math.random() * 58;
    dot.style.setProperty('--bx', `${Math.cos(angle) * distance}px`);
    dot.style.setProperty('--by', `${Math.sin(angle) * distance}px`);
    dot.style.setProperty('--bd', `${i * 16}ms`);
    dot.style.setProperty('--bs', `${3 + Math.random() * 4}px`);
    host.appendChild(dot);
  }

  document.body.appendChild(host);
  window.setTimeout(() => host.remove(), 1100);
}
