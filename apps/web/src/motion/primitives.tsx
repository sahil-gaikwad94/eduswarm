/**
 * Motion kit — every animation in the product is built from these few pieces.
 * Rules: springs on things the learner moves, 150–250 ms on state changes,
 * nothing plays without a trigger, and reduced motion is a first-class path.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence, animate, motion, useDragControls, useReducedMotion, useScroll, useSpring, useTransform,
} from 'framer-motion';
import { X } from 'lucide-react';
import { clamp, cx } from '../lib/format';

export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

export const SPRING = {
  snappy: { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 },
  bouncy: { type: 'spring' as const, stiffness: 320, damping: 18, mass: 0.9 },
  gentle: { type: 'spring' as const, stiffness: 190, damping: 26, mass: 1 },
  heavy: { type: 'spring' as const, stiffness: 120, damping: 22, mass: 1.2 },
  /* Massy + overdamped: fills settle with no overshoot (segmented progress). */
  overdamped: { type: 'spring' as const, stiffness: 600, damping: 100, mass: 10 },
};

/* ------------------------------------------------------------------ hooks */

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export function useLockBody(locked: boolean): void {
  useEffect(() => {
    if (!locked) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [locked]);
}

/* ------------------------------------------------------------- page + reveal */

export function PageTransition({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={cx('page', className)}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
      transition={{ duration: 0.34, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

export function Reveal({ children, delay = 0, y = 20, className }: { children: React.ReactNode; delay?: number; y?: number; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y, filter: 'blur(6px)' }}
      whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.6, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

const staggerVariants = (reduced: boolean | null) => ({
  hidden: {},
  show: { transition: { staggerChildren: 0, delayChildren: reduced ? 0 : 0.04 } },
});
/* Per-item delay is capped (idx-based, injected by Stagger below) so long
   lists settle within ~0.44s instead of trailing past a second. */
const itemVariants = (reduced: boolean | null) => ({
  hidden: reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 },
  show: (index: number = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.5, ease: EASE_OUT, delay: reduced ? 0 : Math.min(index * 0.05, 0.4) },
  }),
});

export function Stagger({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={className} variants={staggerVariants(reduced)} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-30px' }}>
      {React.Children.map(children, (child, index) => (
        React.isValidElement(child) && child.type === StaggerItem
          ? React.cloneElement(child as React.ReactElement<{ index?: number }>, { index })
          : child
      ))}
    </motion.div>
  );
}

export function StaggerItem({ children, className, index }: { children: React.ReactNode; className?: string; index?: number }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} custom={index ?? 0} variants={itemVariants(reduced)}>{children}</motion.div>;
}

/** Mount/unmount with a small scale + fade. */
export function Pop({ open, children, className }: { open: boolean; children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className={className}
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 4 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Collapse({ open, children, className }: { open: boolean; children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className={className}
          initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          style={{ overflow: 'hidden' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ data */

/** A number that rolls to its new value. */
export function NumberTicker({
  value, format = (n: number) => Math.round(n).toLocaleString('en-US'), className,
}: { value: number; format?: (n: number) => string; className?: string }) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);

  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (reduced || from === value) { setDisplay(value); return undefined; }
    const controls = animate(from, value, { duration: 0.9, ease: EASE_OUT, onUpdate: setDisplay });
    return () => controls.stop();
  }, [value, reduced]);

  return <span className={cx('num', className)}>{format(display)}</span>;
}

/** Circular progress with an animated stroke. `value` is 0–1. */
export function Ring({
  value, size = 64, stroke = 7, tone = '', className, children, label, delay = 0,
}: {
  value: number; size?: number; stroke?: number; tone?: string; className?: string;
  children?: React.ReactNode; label?: string; delay?: number;
}) {
  const reduced = useReducedMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.round(clamp(value) * 100);
  return (
    <div
      className={cx('ring', className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} />
        <motion.circle
          className={cx('ring-fill', tone)}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamp(value)) }}
          transition={{ duration: reduced ? 0 : 1.1, ease: EASE_OUT, delay }}
        />
      </svg>
      {children && <div className="ring-label">{children}</div>}
    </div>
  );
}

/** Linear progress with an animated fill. `value` is 0–1. */
export function Bar({ value, tone = '', className, label, delay = 0 }: { value: number; tone?: string; className?: string; label?: string; delay?: number }) {
  const reduced = useReducedMotion();
  const pct = Math.round(clamp(value) * 100);
  return (
    <div className={cx('bar', tone, className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.i
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: reduced ? 0 : 0.9, ease: EASE_OUT, delay }}
      />
    </div>
  );
}

/**
 * 2px top hairline tracking page (or container) scroll, spring-smoothed.
 * Distinct from the components/primitives ScrollProgress (manual listener,
 * sticky 3px `.progress-line`): this one is fixed + transform-driven.
 * Mount once per scroller; pass `targetRef` for an inner scroll container.
 */
export function ScrollProgress({ targetRef, className }: {
  targetRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll(targetRef ? { container: targetRef } : undefined);
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.4 });
  return (
    <motion.div
      aria-hidden
      className={cx('sky-scroll-progress', className)}
      style={{ scaleX: reduced ? scrollYProgress : smooth }}
    />
  );
}

/**
 * Labeled segmented progress. `current` is the COMPLETED count (0–total):
 * segments before it are filled, the next segment reads as active (tint),
 * the rest stay queued. Fills settle with the overdamped spring, staggered
 * by position (delay capped). Pair with NumberTicker for a counted readout
 * (e.g. `<NumberTicker value={current}/> of {total}` beside the segments).
 */
export function Dots({ total, current, ariaLabel, size = 'md', className }: {
  total: number;
  current: number;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const reduced = useReducedMotion();
  const count = Math.max(0, Math.floor(total));
  const done = clamp(Math.floor(current), 0, count);
  if (!count) return null;
  return (
    <div
      className={cx('sky-seg-progress', className)}
      data-size={size}
      role="progressbar"
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={count}
      aria-valuetext={`${done} of ${count}`}
      aria-label={ariaLabel}
    >
      {Array.from({ length: count }, (_, i) => {
        const state = i < done ? 'done' : i === done ? 'next' : 'todo';
        return (
          <span key={i} className="sky-seg" aria-hidden>
            <motion.span
              className={cx('sky-seg-fill', state === 'next' && 'is-next')}
              initial={false}
              animate={{ scaleX: state === 'todo' ? 0 : 1 }}
              transition={reduced ? { duration: 0 } : { ...SPRING.overdamped, delay: Math.min(i * 0.03, 0.3) }}
            />
          </span>
        );
      })}
    </div>
  );
}

/**
 * Rotating headline word (Landing). Swaps on an interval with a y-slide;
 * screen readers get the full word list once via sr-only text while the
 * animated slot is aria-hidden. Reduced motion / single word: static text.
 */
export function WordRotate({ words, className, intervalMs = 2400 }: {
  words: string[];
  className?: string;
  intervalMs?: number;
}) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const count = words.length;

  useEffect(() => {
    if (reduced || count < 2) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setIndex((v) => (v + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [reduced, count, intervalMs]);

  if (!count) return null;
  if (reduced || count === 1) {
    return <span className={cx('sky-word-rotate', className)}>{words[0]}</span>;
  }
  return (
    <span className={cx('sky-word-rotate', className)}>
      <span className="sr-only">{words.join(', ')}</span>
      <span aria-hidden>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={index}
            style={{ display: 'inline-block' }}
            initial={{ y: '110%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '-110%', opacity: 0 }}
            transition={SPRING.snappy}
          >
            {words[index % count]}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
}

/* --------------------------------------------------------------- hold button */

/**
 * Hold-to-confirm: a fill sweeps across while the pointer (or Space/Enter) is
 * held, and the action fires only on completion. Used for irreversible moments.
 */
export function HoldButton({
  onConfirm, children, className, holdMs = 900, disabled, label,
}: { onConfirm: () => void; children: React.ReactNode; className?: string; holdMs?: number; disabled?: boolean; label?: string }) {
  const reduced = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const raf = useRef(0);
  const start = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setHolding(false);
    setProgress(0);
  }, []);

  const begin = useCallback(() => {
    if (disabled) return;
    if (reduced) { onConfirm(); return; }
    start.current = performance.now();
    setHolding(true);
    const tick = (now: number) => {
      const next = clamp((now - start.current) / holdMs);
      setProgress(next);
      if (next >= 1) { stop(); onConfirm(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [disabled, holdMs, onConfirm, reduced, stop]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <button
      type="button"
      className={cx('btn hold-btn', className)}
      disabled={disabled}
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(event) => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) begin(); }}
      onKeyUp={stop}
      onBlur={stop}
      aria-label={`${label || (typeof children === 'string' ? children : 'Confirm')} — hold to confirm`}
    >
      <span className="hold-fill" style={{ transform: `scaleX(${progress})` }} aria-hidden />
      <span className="hold-label">{children}</span>
    </button>
  );
}

/* ==========================================================================
   Cinematic type — the reveal used by the landing and the home hero.

   A blur-fade in place is what every generic site does, and it is why the type
   never feels authored. This version masks each line behind its own overflow
   clip and lifts it into place, so the words appear to *rise out of the
   baseline* rather than fade in. Two properties make it feel like film rather
   than like a CSS transition:

     1. the mask means letters are revealed, not faded — no half-visible type
     2. the stagger is per line and the easing is a long, slow out-curve

   Reduced motion collapses to a plain opacity change with no mask, because a
   text rise is exactly the kind of motion vestibular users opt out of.
   ========================================================================== */

export function LineReveal({
  lines,
  className,
  delay = 0,
  stagger = 0.075,
  as = 'h1',
}: {
  lines: Array<React.ReactNode>;
  className?: string;
  delay?: number;
  stagger?: number;
  as?: 'h1' | 'h2' | 'p' | 'div';
}) {
  const reduced = useReducedMotion();
  const Tag = motion[as] as typeof motion.div;

  if (reduced) {
    return <Tag className={className}>{lines.map((line, index) => <span key={index} className="line-reveal-line">{line} </span>)}</Tag>;
  }

  return (
    <Tag className={cx('line-reveal', className)} initial="hidden" animate="show">
      {lines.map((line, index) => (
        <span className="line-reveal-mask" key={index}>
          <motion.span
            className="line-reveal-line"
            variants={{
              hidden: { y: '110%', opacity: 0 },
              show: { y: '0%', opacity: 1 },
            }}
            transition={{ duration: 0.85, delay: delay + index * stagger, ease: [0.16, 1, 0.3, 1] }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

/**
 * A slow horizontal rule that draws itself. Used to divide landing sections —
 * a full-width hairline that animates reads as an editorial page turning rather
 * than as a `border-bottom`.
 */
export function RuleDraw({ className, delay = 0 }: { className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      className={cx('rule-draw', className)}
      initial={reduced ? { opacity: 0 } : { scaleX: 0, opacity: 1 }}
      whileInView={reduced ? { opacity: 1 } : { scaleX: 1 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 1.1, delay, ease: [0.16, 1, 0.3, 1] }}
      aria-hidden
    />
  );
}

/**
 * Parallax with a spring, not a scroll listener per frame.
 *
 * `useTransform` on a shared motion value costs no re-render, so this stays
 * smooth on a phone. The clamp is deliberate: large parallax on text is the
 * fastest way to make a page feel like a template.
 */
export function useParallax(range = 40) {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const y = useTransform(scrollYProgress, [0, 1], [0, -range]);
  return reduced ? 0 : y;
}
