/**
 * Sound — the product's own voice, synthesised, never sampled.
 *
 * There is one palette: harmonics of a low bell. A correct answer is a rising
 * fifth, a miss is a soft thud, a level is a three-note chord that opens
 * upward. Nothing is generated until the learner opts in, and every call is a
 * no-op until then, so a silent session costs nothing.
 *
 * The setting lives in the app store (`sound`), which persists it and passes
 * it here through `syncSound()`; modules that fire before the store boots (a
 * confetti burst, a haptic tap) simply find the synth muted.
 */

type Voice = 'tap' | 'pick' | 'correct' | 'wrong' | 'streak' | 'level' | 'complete' | 'swarm' | 'modal';

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let enabled = false;

function ensure(): Ctx | null {
  if (typeof window === 'undefined') return null;
  const Impl = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Impl) return null;
  if (!ctx) {
    ctx = new Impl();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** The store owns the preference; this clears the graph when it is turned off. */
export function syncSound(on: boolean): void {
  enabled = on;
  if (!on && ctx) {
    master?.disconnect();
    void ctx.close().catch(() => undefined);
    ctx = null;
    master = null;
  }
  // Never build the graph on boot: browsers warn about a context that starts
  // without a gesture. The first sound after the learner interacts creates it.
}

export function soundEnabled(): boolean {
  return enabled;
}

type Note = { f: number; at?: number; dur?: number; gain?: number; type?: OscillatorType };

function play(notes: Note[]): void {
  if (!enabled) return;
  const audio = ensure();
  const out = master;
  if (!audio || !out) return;
  const now = audio.currentTime;
  for (const note of notes) {
    const start = now + (note.at ?? 0);
    const dur = note.dur ?? 0.22;
    const osc = audio.createOscillator();
    const env = audio.createGain();
    osc.type = note.type ?? 'sine';
    osc.frequency.setValueAtTime(note.f, start);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(note.gain ?? 0.5, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(env);
    env.connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}

/* A pentatonic ladder: every note can follow every other and still sound like
   the same instrument, so a streak that climbs sounds like a phrase. */
const LADDER = [220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 783.99];

export function playTone(step = 0): number {
  play([{ f: LADDER[Math.max(0, Math.min(LADDER.length - 1, step))], dur: 0.32, gain: 0.28 }]);
  return step;
}

export function sfx(voice: Voice, step = 0): void {
  if (!enabled) return;
  switch (voice) {
    case 'tap':
      play([{ f: 880, dur: 0.05, gain: 0.09, type: 'triangle' }]);
      break;
    case 'pick':
      play([{ f: 523.25, dur: 0.09, gain: 0.16, type: 'triangle' }]);
      break;
    case 'modal':
      play([{ f: 392, at: 0, dur: 0.14, gain: 0.2 }, { f: 587.33, at: 0.07, dur: 0.16, gain: 0.16 }]);
      break;
    case 'correct': {
      const f = LADDER[Math.max(0, Math.min(LADDER.length - 2, step))];
      play([
        { f, dur: 0.2, gain: 0.42 },
        { f: f * 2, at: 0.05, dur: 0.24, gain: 0.16, type: 'triangle' },
        { f: f * 1.5, at: 0.1, dur: 0.26, gain: 0.14 },
      ]);
      break;
    }
    case 'wrong':
      play([
        { f: 164.81, dur: 0.26, gain: 0.34, type: 'sine' },
        { f: 155.56, at: 0.02, dur: 0.28, gain: 0.22, type: 'triangle' },
      ]);
      break;
    case 'streak':
      play([0, 1, 2, 3].map((i) => ({ f: LADDER[Math.min(LADDER.length - 1, 3 + i + step)], at: i * 0.055, dur: 0.24, gain: 0.26 })));
      break;
    case 'level':
      play([0, 2, 4, 7].map((semi, i) => ({ f: 261.63 * Math.pow(2, semi / 12), at: i * 0.07, dur: 0.7, gain: 0.26 })));
      break;
    case 'complete':
      play([
        { f: 261.63, dur: 0.5, gain: 0.3 },
        { f: 392, at: 0.08, dur: 0.56, gain: 0.24 },
        { f: 523.25, at: 0.16, dur: 0.7, gain: 0.2 },
        { f: 659.25, at: 0.24, dur: 0.8, gain: 0.16, type: 'triangle' },
      ]);
      break;
    case 'swarm':
      play([
        { f: 329.63, dur: 0.16, gain: 0.14, type: 'triangle' },
        { f: 440, at: 0.05, dur: 0.18, gain: 0.1, type: 'triangle' },
        { f: 659.25, at: 0.1, dur: 0.22, gain: 0.07, type: 'sine' },
      ]);
      break;
  }
}
