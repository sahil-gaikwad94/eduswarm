/** The shared UI vocabulary. Styling lives in design/components.css. */
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cx, initials } from '../lib/format';
import { SPRING } from '../motion/primitives';

/* --------------------------------------------------------------- buttons */

type ButtonVariant = 'primary' | 'ink' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'flame' | 'lime';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'lg';
  block?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
};

export function Button({ variant = 'primary', size, block, icon, iconRight, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx('btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </button>
  );
}

export function IconButton({ label, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" className={cx('icon-btn', className)} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------- cards */

export function Card({ className, inset, children, ...rest }: React.HTMLAttributes<HTMLDivElement> & { inset?: boolean }) {
  return <div className={cx('card', inset && 'card-inset', className)} {...rest}>{children}</div>;
}

export function Chip({ active, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" className={cx('chip', active && 'active', className)} aria-pressed={active} {...rest}>
      {children}
    </button>
  );
}

/* ---------------------------------------------------------------- inputs */

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  const id = React.useId();
  return (
    <label className={cx('field', className)} htmlFor={id}>
      <span className="field-label">{label}</span>
      {React.isValidElement(children) ? React.cloneElement(children as React.ReactElement<any>, { id }) : children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

/* -------------------------------------------------------------- feedback */

export function Skeleton({ kind = 'line', className, style }: { kind?: 'line' | 'title' | 'pill' | 'card'; className?: string; style?: React.CSSProperties }) {
  return <span className={cx('sk', `sk-${kind}`, className)} style={style} aria-hidden />;
}

export function Empty({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Banner({ tone, icon, title, children, action }: {
  tone?: 'success' | 'warning' | 'error';
  icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className={cx('banner', tone && `banner-${tone}`)} role={tone === 'error' ? 'alert' : 'status'}>
      {icon}
      <div>
        <b>{title}</b>
        {children && <small>{children}</small>}
      </div>
      {action}
    </div>
  );
}

/* --------------------------------------------------------------- avatars */

export function Avatar({ name, src, size = '', hue, className }: { name?: string | null; src?: React.ReactNode; size?: '' | 'sm' | 'lg' | 'xl'; hue?: number; className?: string }) {
  // One flat pastel per person, with the same dark ink as the cards: readable in
  // both themes and never a dark disc on a light rail.
  const background = hue === undefined ? undefined : `hsl(${hue} 48% 84%)`;
  return (
    <span
      className={cx('avatar', size && `avatar-${size}`, className)}
      style={background ? { background, color: '#1d2133' } : undefined}
      aria-hidden
    >
      {src || initials(name)}
    </span>
  );
}

/* ----------------------------------------------------------------- toast */

type ToastTone = 'default' | 'success' | 'error' | 'flame';
type ToastInput = { text: string; tone?: ToastTone; icon?: React.ReactNode };
type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<{ toast: (input: ToastInput) => void }>({ toast: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    setItems((prev) => [...prev.slice(-3), { ...input, id }]);
    window.setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 3400);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              className={cx('toast', item.tone && item.tone !== 'default' && `toast-${item.tone}`)}
              initial={{ opacity: 0, y: -14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={SPRING.snappy}
            >
              {item.icon}
              <span>{item.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/* ---------------------------------------------------------------- xp pop */

/** "+40 XP" that floats up from an action and fades. */
export function XpPop({ amount, show }: { amount: number; show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          className="xp-pop"
          initial={{ opacity: 0, y: 8, scale: 0.8 }}
          animate={{ opacity: 1, y: -34, scale: 1 }}
          exit={{ opacity: 0, y: -58 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden
        >
          +{amount} XP
        </motion.span>
      )}
    </AnimatePresence>
  );
}
