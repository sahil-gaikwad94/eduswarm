/**
 * Arena sound — tiny procedural Web Audio synth (no audio files).
 *
 * Every cue is a few oscillator/noise nodes built on demand; the context is
 * created lazily after the first user gesture. Honours the persisted mute
 * toggle and prefers-reduced-motion (both silence audio), and reuses the
 * shared haptic() helper so touch feedback stays consistent across the app.
 */
import { haptic } from './haptics';

const MUTE_KEY = 'eduswarm.arena.muted';

export function isArenaMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function setArenaMuted(muted: boolean): void {
  try {
    if (muted) localStorage.setItem(MUTE_KEY, '1');
    else localStorage.removeItem(MUTE_KEY);
  } catch { /* private mode: mute still applies in memory via the caller */ }
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || isArenaMuted() || reducedMotion()) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(ac: AudioContext, opts: { freq: number; start?: number; duration: number; type?: OscillatorType; gain?: number; endFreq?: number }): void {
  try {
    const t0 = ac.currentTime + (opts.start ?? 0);
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + opts.duration);
    const peak = opts.gain ?? 0.06;
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + opts.duration + 0.02);
  } catch { /* audio node failure never breaks the drill */ }
}

/** Subtle 12 ms filtered click for the last five seconds of a timed round. */
export function playTick(): void {
  const ac = audio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1900;
    filter.Q.value = 3;
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, t0);
    amp.gain.setValueAtTime(0.035, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.012);
    osc.connect(filter).connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.02);
  } catch { /* ignore */ }
}

/** Crisp soft tap blip when an option is picked. */
export function playSelect(): void {
  haptic('select');
  const ac = audio();
  if (!ac) return;
  tone(ac, { freq: 720, duration: 0.055, type: 'sine', gain: 0.055, endFreq: 980 });
  tone(ac, { freq: 1440, duration: 0.03, type: 'triangle', gain: 0.02 });
}

/** Warm two-note brass-like triangle chord on a correct answer. */
export function playPass(): void {
  haptic('success');
  const ac = audio();
  if (!ac) return;
  tone(ac, { freq: 523.25, duration: 0.2, type: 'triangle', gain: 0.06 });
  tone(ac, { freq: 659.25, start: 0.07, duration: 0.24, type: 'triangle', gain: 0.05 });
  tone(ac, { freq: 783.99, start: 0.07, duration: 0.24, type: 'sine', gain: 0.025 });
}

/** Gentle low muted thud on a miss — never a harsh buzzer. */
export function playMiss(): void {
  haptic('error');
  const ac = audio();
  if (!ac) return;
  tone(ac, { freq: 190, duration: 0.16, type: 'sine', gain: 0.075, endFreq: 110 });
  tone(ac, { freq: 95, duration: 0.2, type: 'triangle', gain: 0.035 });
}

/** Brief 180 ms filtered white-noise sweep — the duel ticket tear. */
export function playTicketTear(): void {
  haptic('medium');
  const ac = audio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime;
    const length = Math.floor(ac.sampleRate * 0.18);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(1800, t0);
    filter.frequency.exponentialRampToValueAtTime(520, t0 + 0.18);
    const amp = ac.createGain();
    amp.gain.setValueAtTime(0.07, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start(t0);
  } catch { /* ignore */ }
}
