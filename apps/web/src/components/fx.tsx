/**
 * Desk effects — adapted patterns from the reference libraries, rebuilt
 * light and paper-friendly (no WebGL, no new deps):
 *  - RevealWords      React Bits Blur/Split Text + Magic Text Reveal
 *  - TiltCard         React Bits Tilted Card (glare + floating layers)
 *  - PeelSticker      React Bits Sticker Peel (drag/throw die-cut sticker)
 *  - BounceFan        React Bits Bounce Cards / useLayouts Memory Stack
 *  - SuggestStack     Cult Agent Suggest Card Stack (Ask empty state)
 *  - IslandPill       Cult Dynamic Island (reader / status pill)
 *  - WashiTape, StampBadge, SquiggleArrow — desk dressing
 * Every effect honours prefers-reduced-motion.
 */
import React, { useRef, useState } from 'react';
import {
  AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform,
} from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { cx } from '../lib/format';
import { SPRING } from '../motion/primitives';
import { Pixel } from './Pixel';

/* ------------------------------------------------------------- word reveal */

export function RevealWords({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} className="rw-word" aria-hidden>
          <motion.span
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, filter: 'blur(6px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            viewport={{ once: true, margin: '-8%' }}
            transition={{ delay: delay + i * 0.045, duration: reduced ? 0.12 : 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {word}
          </motion.span>{' '}
        </span>
      ))}
    </span>
  );
}

/* ---------------------------------------------------------------- tilt card */

export function TiltCard({ children, className, max = 7 }: { children: React.ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [max, -max]), SPRING.soft);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-max, max]), SPRING.soft);
  const move = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse') return;
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
    ref.current?.style.setProperty('--gx', `${((e.clientX - r.left) / r.width) * 100}%`);
    ref.current?.style.setProperty('--gy', `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  const leave = () => { mx.set(0); my.set(0); };
  return (
    <motion.div
      ref={ref}
      className={cx('tilt-card', className)}
      style={reduced ? undefined : { rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {children}
      <span className="tilt-glare" aria-hidden />
    </motion.div>
  );
}

/* ------------------------------------------------------------ peel sticker */

export function PeelSticker({
  emoji = 'emoji-party',
  label,
  sub,
  tone = '#ffd166',
  className,
  onPeel,
}: {
  emoji?: string;
  label: string;
  sub?: string;
  tone?: string;
  className?: string;
  onPeel?: () => void;
}) {
  const [peeled, setPeeled] = useState(false);
  const reduced = useReducedMotion();
  const peel = () => {
    if (peeled) { setPeeled(false); return; }
    setPeeled(true);
    onPeel?.();
    window.setTimeout(() => setPeeled(false), 2600);
  };
  return (
    <motion.button
      type="button"
      className={cx('peel-sticker', peeled && 'peeled', className)}
      style={{ background: tone }}
      drag={!reduced}
      dragElastic={0.6}
      dragConstraints={{ top: -60, bottom: 60, left: -60, right: 60 }}
      dragTransition={{ bounceStiffness: 320, bounceDamping: 16 }}
      whileDrag={{ rotate: -4, scale: 1.06, zIndex: 5 }}
      whileTap={{ scale: 0.96 }}
      onClick={peel}
      aria-label={`${label}. Drag to throw it, tap to peel.`}
    >
      <span className="peel-face">
        <Pixel name={emoji} size={30} />
        <b>{label}</b>
        {sub && <small>{sub}</small>}
      </span>
      <span className="peel-back" aria-hidden>
        <Check size={16} /> Peeled!
      </span>
      <span className="peel-corner" aria-hidden />
    </motion.button>
  );
}

/* --------------------------------------------------------------- bounce fan */

export function BounceFan({ children, className }: { children: React.ReactNode[]; className?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const rots = [-9, -4.5, 0, 4.5, 9];
  return (
    <div className={cx('bounce-fan', className)} onMouseLeave={() => setHovered(null)}>
      {children.map((child, i) => {
        const spread = hovered === null ? 1 : hovered === i ? 0.35 : 1.25;
        const rot = (rots[i % rots.length] ?? 0) * spread;
        const lift = hovered === i ? -14 : 0;
        return (
          <motion.div
            key={i}
            className="bounce-fan-card"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 46, rotate: rot * 2.4 }}
            whileInView={{ opacity: 1, y: lift, rotate: rot }}
            viewport={{ once: true, margin: '-8%' }}
            animate={{ y: lift, rotate: rot }}
            transition={reduced ? { duration: 0.12 } : SPRING.pop}
            onMouseEnter={() => setHovered(i)}
            style={{ zIndex: hovered === i ? 5 : i }}
          >
            {child}
          </motion.div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ suggest stack */

export type SuggestItem = { title: string; detail: string; action: string };

export function SuggestStack({ items, onPick, className }: { items: SuggestItem[]; onPick: (item: SuggestItem) => void; className?: string }) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const item = items[active % items.length];
  if (!item) return null;
  return (
    <div className={cx('suggest-stack', className)}>
      <div className="suggest-deck" aria-live="polite">
        {[2, 1].map((depth) => (
          <span key={depth} className="suggest-back" style={{ transform: `rotate(${(depth - 1.5) * 3}deg) translateY(${depth * 5}px) scale(${1 - depth * 0.045})` }} aria-hidden />
        ))}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active}
            className="suggest-card"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, rotate: -1.5 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12, rotate: 1.5 }}
            transition={reduced ? { duration: 0.12 } : SPRING.snappy}
          >
            <b>{item.title}</b>
            <p>{item.detail}</p>
            <button type="button" className="suggest-pick" onClick={() => onPick(item)}>
              {item.action} <ArrowRight size={14} aria-hidden />
            </button>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="suggest-dots" role="tablist" aria-label="Suggestions">
        {items.map((s, i) => (
          <button
            key={s.title}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={s.title}
            className={cx('suggest-dot', i === active && 'active')}
            onClick={() => setActive(i)}
          />
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- island pill */

export function IslandPill({ children, className, tone = 'ink' }: { children: React.ReactNode; className?: string; tone?: 'ink' | 'paper' }) {
  return (
    <motion.div
      layout
      className={cx('island-pill', tone === 'paper' && 'island-paper', className)}
      transition={SPRING.soft}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------ desk dressing */

export function WashiTape({ tone = '#ffd166', className }: { tone?: string; className?: string }) {
  return <span className={cx('washi-tape', className)} style={{ background: tone }} aria-hidden />;
}

export function StampBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cx('stamp-badge', className)} aria-hidden>{children}</span>;
}

export function SquiggleArrow({ className }: { className?: string }) {
  return (
    <svg className={cx('squiggle-arrow', className)} viewBox="0 0 120 44" fill="none" aria-hidden focusable="false">
      <path d="M4 8 C 34 30, 62 30, 96 20 M96 20 l-11 -2 M96 20 l-4 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
