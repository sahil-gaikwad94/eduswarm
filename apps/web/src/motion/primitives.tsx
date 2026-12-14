/**
 * Motion kit — every animation in the product is built from these few pieces.
 * Rules: springs on things the learner moves, 150–250 ms on state changes,
 * nothing plays without a trigger, and reduced motion is a first-class path.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence, animate, motion, useDragControls, useMotionValue, useReducedMotion, useScroll, useSpring,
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
  /* d3motion-pro presets (skill: d3motion-pro) — stiffness/damping pairs. */
  follow: { type: 'spring' as const, stiffness: 900, damping: 50 },
  settle: { type: 'spring' as const, stiffness: 280, damping: 22 },
  soft: { type: 'spring' as const, stiffness: 260, damping: 24 },
  lead: { type: 'spring' as const, stiffness: 620, damping: 36 },
  trail: { type: 'spring' as const, stiffness: 190, damping: 19 },
  pop: { type: 'spring' as const, stiffness: 520, damping: 16 },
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
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, transition: { duration: 0.16, ease: EASE_OUT } }}
      transition={reduced ? { duration: 0.12 } : SPRING.settle}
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

/**
 * Odometer (d3motion-pro): per-digit columns roll on the settle spring,
 * tabular figures, fixed 1ch columns — zero layout shift while ticking.
 */
export function Odometer({
  value, className, locale = 'en-IN',
}: { value: number; className?: string; locale?: string }) {
  const reduced = useReducedMotion();
  const text = Math.max(0, Math.round(value)).toLocaleString(locale);
  return (
    <span className={cx('num odometer', className)} style={{ fontVariantNumeric: 'tabular-nums' }} aria-label={text}>
      {text.split('').map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="odo-col" aria-hidden="true">
            <motion.span
              className="odo-strip"
              initial={false}
              animate={{ y: `-${Number(ch)}em` }}
              transition={reduced ? { duration: 0 } : { ...SPRING.settle, delay: i * 0.02 }}
            >
              {'0123456789'.split('').map((d) => <span key={d} className="odo-digit">{d}</span>)}
            </motion.span>
          </span>
        ) : (
          <span key={i} aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  );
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

/* ---------------------------------------------------------- tabs + segment */

export type TabItem = { id: string; label: string; icon?: React.ReactNode; count?: number; disabled?: boolean };

export function Tabs({ items, value, onChange, label, id: idProp }: {
  items: TabItem[]; value: string; onChange: (id: string) => void; label: string;
  /** Optional stable prefix; generates `id-tab-{item}` / `id-panel-{item}`. Generated internally when absent. */
  id?: string;
}) {
  const generated = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const base = idProp || `tabs-${generated}`;
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const enabled = items.filter((item) => !item.disabled);

  const focusTab = (targetId: string) => {
    onChange(targetId);
    tabRefs.current.get(targetId)?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent, itemId: string) => {
    const index = enabled.findIndex((item) => item.id === itemId);
    if (index < 0) return;
    let next: string | null = null;
    if (event.key === 'ArrowRight') next = enabled[(index + 1) % enabled.length]?.id || null;
    else if (event.key === 'ArrowLeft') next = enabled[(index - 1 + enabled.length) % enabled.length]?.id || null;
    else if (event.key === 'Home') next = enabled[0]?.id || null;
    else if (event.key === 'End') next = enabled[enabled.length - 1]?.id || null;
    if (!next) return;
    event.preventDefault();
    focusTab(next);
  };

  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item) => {
        const selected = value === item.id;
        return (
          <button
            key={item.id}
            ref={(node) => { if (node) tabRefs.current.set(item.id, node); else tabRefs.current.delete(item.id); }}
            type="button"
            role="tab"
            id={`${base}-tab-${item.id}`}
            aria-selected={selected}
            aria-controls={`${base}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            className="tab"
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, item.id)}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && item.count > 0 && <span className="tab-count">{item.count}</span>}
            {selected && <motion.span layoutId={`${base}-tab`} className="tab-indicator" transition={SPRING.snappy} />}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented({ items, value, onChange, label }: { items: TabItem[]; value: string; onChange: (id: string) => void; label: string }) {
  // Item 13: a segmented control switches a VALUE (view/theme/level) — it is
  // not a tablist (no tabpanels hang off these). Radiogroup semantics with
  // arrow-key move+select, matching the real Tabs keyboard contract.
  const id = useId();
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const enabled = items.filter((item) => !item.disabled);
  const onKeyDown = (event: React.KeyboardEvent, itemId: string) => {
    const index = enabled.findIndex((item) => item.id === itemId);
    if (index < 0) return;
    let next: string | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = enabled[(index + 1) % enabled.length]?.id || null;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = enabled[(index - 1 + enabled.length) % enabled.length]?.id || null;
    else if (event.key === 'Home') next = enabled[0]?.id || null;
    else if (event.key === 'End') next = enabled[enabled.length - 1]?.id || null;
    if (!next) return;
    event.preventDefault();
    onChange(next);
    refs.current.get(next)?.focus();
  };
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          ref={(node) => { if (node) refs.current.set(item.id, node); else refs.current.delete(item.id); }}
          type="button"
          role="radio"
          aria-checked={value === item.id}
          tabIndex={value === item.id && !item.disabled ? 0 : -1}
          className="seg-btn"
          disabled={item.disabled}
          onClick={() => onChange(item.id)}
          onKeyDown={(event) => onKeyDown(event, item.id)}
        >
          {value === item.id && <motion.span layoutId={`${id}-seg`} className="seg-thumb" transition={SPRING.pop} />}
          {item.icon}
          {item.label}
          {item.count !== undefined && item.count > 0 && <span className="tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ sheet */

export function Sheet({
  open, onClose, title, eyebrow, children, footer, size, className,
}: {
  open: boolean; onClose: () => void; title?: string; eyebrow?: string;
  children: React.ReactNode; footer?: React.ReactNode; size?: string; className?: string;
}) {
  const reduced = useReducedMotion();
  const desktop = useMediaQuery('(min-width: 720px)');
  const controls = useDragControls();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLockBody(open);

  // A modal dialog owns focus: move it in, keep Tab inside, hand it back on close.
  useEffect(() => {
    if (!open) return undefined;
    const node = panel.current;
    const focusable = () => (node
      ? Array.from(node.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      : []);
    const previous = document.activeElement as HTMLElement | null;
    focusable()[0]?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close.current(); return; }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const from = reduced ? { opacity: 0 } : desktop ? { opacity: 0, scale: 0.96, y: 14 } : { y: '100%' };
  const to = reduced ? { opacity: 1 } : desktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 };
  const exit = reduced ? { opacity: 0 } : desktop ? { opacity: 0, scale: 0.97, y: 10 } : { y: '100%' };
  const draggable = !desktop && !reduced;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            ref={panel}
            className={cx('sheet', size, className)}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(event) => event.stopPropagation()}
            initial={from}
            animate={to}
            exit={exit}
            transition={reduced ? { duration: 0.12 } : SPRING.soft}
            drag={draggable ? 'y' : false}
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 800) onClose(); }}
          >
            <span className="sheet-handle" aria-hidden onPointerDown={(event) => controls.start(event)} />
            {title && (
              <header className="sheet-head" onPointerDown={(event) => controls.start(event)}>
                <div>
                  {eyebrow && <p className="eyebrow">{eyebrow}</p>}
                  <h2>{title}</h2>
                </div>
                <button type="button" className="close-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
              </header>
            )}
            <div className="sheet-body">{children}</div>
            {footer && <footer className="sheet-foot">{footer}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* --------------------------------------------------------------- magnetic */

/**
 * Magnetic hover pull (d3motion-pro): the wrapper leans toward the pointer
 * on the `follow` spring (900/50, no overshoot), capped at 7px, and springs
 * home on leave. Pointer-fine devices only — touch never sees it, and
 * reduced motion disables it outright.
 */
export function Magnetic({
  children, strength = 0.35, className, style, block = false,
}: {
  children: React.ReactNode; strength?: number; className?: string; style?: React.CSSProperties; block?: boolean;
}) {
  const reduced = useReducedMotion();
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)');
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 900, damping: 50 });
  const y = useSpring(my, { stiffness: 900, damping: 50 });
  const ref = useRef<HTMLDivElement>(null);
  const enabled = fine && !reduced;
  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ ...style, x, y, display: block ? 'block' : 'inline-block' }}
      onPointerMove={(event) => {
        if (!enabled || event.pointerType !== 'mouse') return;
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        mx.set(Math.max(-7, Math.min(7, dx * strength)));
        my.set(Math.max(-7, Math.min(7, dy * strength)));
      }}
      onPointerLeave={() => { mx.set(0); my.set(0); }}
    >
      {children}
    </motion.div>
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
