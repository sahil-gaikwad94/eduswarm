/**
 * Task Card — adapted from useLayouts (MIT, uselayouts.com).
 * A task at a glance that expands into its checklist: segmented progress
 * fills as items are ticked. eduSwarm uses one card per list — today's plan
 * blocks (Mission) and milestone acceptance checks (Craft Build).
 */
import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cx } from '../lib/format';
import { SPRING } from '../motion/primitives';

export type TaskItem = {
  id: string;
  label: string;
  meta?: string;
  detail?: string;
  done: boolean;
  actions?: React.ReactNode;
};

export function TaskCard({
  title, subtitle, items, onToggle, defaultOpen = true, className, tone,
}: {
  title: string;
  subtitle?: string;
  items: TaskItem[];
  onToggle: (id: string, done: boolean) => void;
  defaultOpen?: boolean;
  className?: string;
  tone?: string;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(defaultOpen);
  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  const status = pct === 100 ? 'Done' : pct === 0 ? 'To do' : 'In progress';
  return (
    <section className={cx('task-card', className)} style={tone ? { '--task-tone': tone } as React.CSSProperties : undefined} aria-label={title}>
      <button
        type="button"
        className="task-card-head"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="task-card-titles">
          <b>{title}</b>
          {subtitle && <small>{subtitle}</small>}
        </span>
        <span className="task-card-segs" aria-hidden>
          {items.map((item) => (
            <i key={item.id} className={cx(item.done && 'filled')} />
          ))}
        </span>
        <span className="task-card-pct">{pct}%</span>
        <span className={cx('task-card-status', pct === 100 && 'is-done')}>{status}</span>
        <ChevronDown size={16} className={cx('task-card-chev', open && 'open')} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={reduced ? { duration: 0.12 } : SPRING.soft}
            className="task-card-body"
          >
            <ul className="task-card-list">
              {items.map((item) => (
                <li key={item.id} className={cx('task-card-item', item.done && 'done')}>
                  <button
                    type="button"
                    className={cx('task-check', item.done && 'checked')}
                    aria-pressed={item.done}
                    aria-label={item.done ? `Mark "${item.label}" as not done` : `Mark "${item.label}" as done`}
                    onClick={() => onToggle(item.id, !item.done)}
                  >
                    {item.done ? <Check size={14} /> : <i />}
                  </button>
                  <span className="task-card-copy">
                    <b>{item.label}</b>
                    {item.detail && <small>{item.detail}</small>}
                  </span>
                  {item.meta && <span className="task-card-meta">{item.meta}</span>}
                  {item.actions}
                </li>
              ))}
              {!items.length && <li className="task-card-empty">Nothing here yet.</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
