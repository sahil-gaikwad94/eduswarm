/**
 * Motion kit — every animation in the product is built from these few pieces.
 * Rules: springs on things the learner moves, 150–250 ms on state changes,
 * nothing plays without a trigger, and reduced motion is a first-class path.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence, animate, motion, useDragControls, useMotionValue, useReducedMotion, useSpring,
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
      initial={reduced ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.6, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

const staggerVariants = (reduced: boolean | null) => ({
  hidden: {},
  show: { transition: { staggerChildren: reduced ? 0 : 0.055, delayChildren: 0.04 } },
});
const itemVariants = (reduced: boolean | null) => ({
  hidden: reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE_OUT } },
});

export function Stagger({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={className} variants={staggerVariants(reduced)} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-30px' }}>
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} variants={itemVariants(reduced)}>{children}</motion.div>;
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

/* ------------------------------------------------------------- pointer toys */

/** A card that leans toward the cursor in 3D. Desktop only, subtle by design. */
export function Tilt({ children, className, max = 7 }: { children: React.ReactNode; className?: string; max?: number }) {
  const reduced = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 180, damping: 18 });
  const sry = useSpring(ry, { stiffness: 180, damping: 18 });
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      style={{ rotateX: srx, rotateY: sry, transformPerspective: 1000 }}
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        ry.set(((event.clientX - rect.left) / rect.width - 0.5) * max * 2);
        rx.set(-((event.clientY - rect.top) / rect.height - 0.5) * max * 2);
      }}
      onMouseLeave={() => { rx.set(0); ry.set(0); }}
    >
      {children}
    </motion.div>
  );
}

/** A button that leans toward the cursor, like it wants to be clicked. */
export function Magnetic({ children, strength = 10 }: { children: React.ReactNode; strength?: number }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 240, damping: 16 });
  const sy = useSpring(y, { stiffness: 240, damping: 16 });
  if (reduced) return <>{children}</>;
  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy, display: 'inline-block' }}
      onMouseMove={(event) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        x.set(((event.clientX - rect.left) / rect.width - 0.5) * strength);
        y.set(((event.clientY - rect.top) / rect.height - 0.5) * strength);
      }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
    >
      {children}
    </motion.div>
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
          {value === item.id && <motion.span layoutId={`${id}-seg`} className="seg-thumb" transition={SPRING.snappy} />}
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
            transition={reduced ? { duration: 0.12 } : SPRING.gentle}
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
