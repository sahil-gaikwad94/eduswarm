/** The shared UI vocabulary. Styling lives in design/components.css. */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { Bookmark, Check, Copy, X } from 'lucide-react';
import { copyText, cx, initials } from '../lib/format';
import { SPRING } from '../motion/primitives';

/* --------------------------------------------------------------- buttons */

type ButtonVariant = 'primary' | 'ink' | 'accent' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'flame' | 'lime';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  /** Shows a spinner, sets aria-busy and disables the button. */
  loading?: boolean;
};

export function Button({ variant = 'primary', size, block, icon, iconRight, loading, className, children, type = 'button', disabled, onPointerMove, ...rest }: ButtonProps) {
  // Main buttons carry the Magic UI ripple-shader treatment (adapted): a
  // pointer-tracked wave field over the fill. CSS lives in design/swarm.css.
  const shader = variant === 'primary' || variant === 'ink' || variant === 'accent';
  return (
    <button
      type={type}
      className={cx('btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--rx', `${((event.clientX - rect.left) / Math.max(1, rect.width)) * 100}%`);
        event.currentTarget.style.setProperty('--ry', `${((event.clientY - rect.top) / Math.max(1, rect.height)) * 100}%`);
        onPointerMove?.(event);
      }}
      {...rest}
    >
      {shader && <span className="ripple-shader" aria-hidden />}
      {loading ? <span className="btn-spinner" aria-hidden /> : icon}
      {children}
      {!loading && iconRight}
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

/* ------------------------------------------- morph actions + marker */

/** Keyed icon/label swap: scale+y pop on SPRING.snappy, fade-only when reduced. */
function MorphSwap({ morphKey, reduced, children }: { morphKey: string; reduced: boolean | null; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false} mode="wait">
      <motion.span
        key={morphKey}
        className="sky-morph-icon"
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: 3 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: -3 }}
        transition={reduced ? { duration: 0.12 } : SPRING.snappy}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

/** Copies `text`; icon + label morph copy→check for ~1.8s (no morph when reduced). */
export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied', ariaLabel, className, variant = 'ghost', size = 'sm', disabled }: {
  text: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  className?: string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}) {
  const reduced = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    if (disabled) return;
    if (await copyText(text)) {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };
  const morphKey = copied ? 'copied' : 'copy';
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled}
      onClick={() => void copy()}
      aria-label={copied ? copiedLabel : (ariaLabel ?? label)}
      icon={(
        <MorphSwap morphKey={morphKey} reduced={reduced}>
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
        </MorphSwap>
      )}
    >
      <MorphSwap morphKey={morphKey} reduced={reduced}>{copied ? copiedLabel : label}</MorphSwap>
    </Button>
  );
}

/** Bookmark toggle: outline→filled morph with aria-pressed. Handler lives with the caller. */
export function SaveToggleButton({ saved, onToggle, saveLabel = 'Save', savedLabel = 'Saved', ariaLabel, className, variant = 'ghost', savedVariant = 'soft', size = 'sm', disabled }: {
  saved: boolean;
  onToggle: () => void;
  saveLabel?: string;
  savedLabel?: string;
  ariaLabel?: string;
  className?: string;
  variant?: ButtonVariant;
  savedVariant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}) {
  const reduced = useReducedMotion();
  const morphKey = saved ? 'saved' : 'unsaved';
  return (
    <Button
      variant={saved ? savedVariant : variant}
      size={size}
      className={className}
      disabled={disabled}
      aria-pressed={saved}
      aria-label={ariaLabel ?? (saved ? savedLabel : saveLabel)}
      onClick={onToggle}
      icon={(
        <MorphSwap morphKey={morphKey} reduced={reduced}>
          <Bookmark size={15} aria-hidden fill={saved ? 'currentColor' : 'none'} />
        </MorphSwap>
      )}
    >
      <MorphSwap morphKey={morphKey} reduced={reduced}>{saved ? savedLabel : saveLabel}</MorphSwap>
    </Button>
  );
}

/** Highlighter wash (`.sky-marker`): grows the marker background once in view. */
export function Marker({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  return (
    <span ref={ref} className={cx('sky-marker', (reduced || inView) && 'in', className)}>
      {children}
    </span>
  );
}

/* ----------------------------------------------------------------- cards */

export function Card({
  className, inset, pop, spotlight, children, ...rest
}: React.HTMLAttributes<HTMLDivElement> & { inset?: boolean; pop?: boolean; spotlight?: boolean }) {
  // Spotlight cards track the pointer in CSS variables; no re-render involved.
  const onPointerMove = spotlight
    ? (e: React.PointerEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
    : undefined;
  return (
    <div
      className={cx('card', inset && 'card-inset', pop && 'card-pop', spotlight && 'spotlight', className)}
      onPointerMove={onPointerMove}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Chip({ active, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" className={cx('chip', active && 'active', className)} aria-pressed={active} {...rest}>
      {children}
    </button>
  );
}

/* --------------------------------------------------------------- objects */

/** A chip that has been slapped on the page: tilted, ringed, louder. */
export function Sticker({ tone, tilt, className, children }: {
  tone?: 'sun' | 'lime' | 'coral' | 'blue' | 'violet';
  tilt?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <span className={cx('sticker', tone && tone !== 'sun' && `sticker-${tone}`, tilt && 'sticker-tilt', className)}>{children}</span>
  );
}

/** Status label where the hue lives in the dot and the text always stays ink. */
export function Mood({ tone, live, className, children }: {
  tone?: 'success' | 'warning' | 'error' | 'blue' | 'coral' | 'violet';
  live?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <span className={cx('mood', tone && `mood-${tone}`, live && 'mood-live', className)}>
      <i aria-hidden />
      {children}
    </span>
  );
}

/** A label that morphs into a two-line card on hover or keyboard focus. */
export function Tooltip({ label, hint, className, children }: {
  label: string; hint?: string; className?: string; children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <span className={cx('tip', className)}>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<any>, { 'aria-describedby': id })
        : children}
      <span role="tooltip" id={id} className="tip-card">
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </span>
  );
}

/** Infinite strip. The second copy is decoration only, hidden from readers. */
export function Marquee({ duration = 42, className, children }: {
  duration?: number; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={cx('marquee', className)} style={{ '--marquee-dur': `${duration}s` } as React.CSSProperties}>
      <div className="marquee-track">
        <div className="marquee-set">{children}</div>
        <div className="marquee-set" aria-hidden>{children}</div>
      </div>
    </div>
  );
}

/** Reading progress for the chapter column. */
export function ScrollProgress({ target }: { target?: React.RefObject<HTMLElement | null> }) {
  const [pct, setPct] = useState(0);
  React.useEffect(() => {
    const read = () => {
      const el = target?.current;
      const total = el ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
      const top = el ? el.scrollTop : window.scrollY;
      setPct(total > 0 ? Math.min(1, Math.max(0, top / total)) : 0);
    };
    read();
    const node: HTMLElement | Window = target?.current ?? window;
    node.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      node.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, [target]);
  return (
    <div className="progress-line" aria-hidden>
      {pct > 0.005 && <i style={{ width: `${pct * 100}%` }} />}
    </div>
  );
}

/* ---------------------------------------------------------------- inputs */

export function Field({ label, hint, error, children, className }: {
  label: string; hint?: string; error?: string; children: React.ReactNode; className?: string;
}) {
  const id = React.useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <label className={cx('field', className)} htmlFor={id}>
      <span className="field-label">{label}</span>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<any>, { id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })
        : children}
      {error
        ? <span className="field-error" id={`${id}-error`} role="alert">{error}</span>
        : hint && <span className="field-hint" id={`${id}-hint`}>{hint}</span>}
    </label>
  );
}

/* ------------------------------------------------- form controls (new) */

type ControlProps = { label?: string; hint?: string; error?: string; icon?: React.ReactNode; fieldClassName?: string };

function fieldShell(
  { label, hint, error, icon, fieldClassName }: ControlProps,
  controlId: string,
  control: React.ReactNode,
) {
  if (!label && !hint && !error && !icon) return control;
  return (
    <div className={cx('field', fieldClassName)}>
      {label && <label className="field-label" htmlFor={controlId}>{label}</label>}
      {icon ? <span className="input-icon">{icon}{control}</span> : control}
      {error
        ? <span className="field-error" id={`${controlId}-error`} role="alert">{error}</span>
        : hint && <span className="field-hint" id={`${controlId}-hint`}>{hint}</span>}
    </div>
  );
}

export function Input({ label, hint, error, icon, fieldClassName, className, id: idProp, ...rest }: ControlProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const generated = React.useId();
  const id = idProp || generated;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = (
    <input
      id={id}
      className={cx('input', className)}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      {...rest}
    />
  );
  return <>{fieldShell({ label, hint, error, icon, fieldClassName }, id, control)}</>;
}

export function Textarea({ label, hint, error, fieldClassName, className, id: idProp, rows, ...rest }: ControlProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generated = React.useId();
  const id = idProp || generated;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = (
    <textarea
      id={id}
      className={cx('textarea', className)}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      rows={rows}
      {...rest}
    />
  );
  return <>{fieldShell({ label, hint, error, fieldClassName }, id, control)}</>;
}

export function Select({ label, hint, error, icon, fieldClassName, className, id: idProp, children, ...rest }: ControlProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const generated = React.useId();
  const id = idProp || generated;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = (
    <select
      id={id}
      className={cx('select', className)}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      {...rest}
    >
      {children}
    </select>
  );
  return <>{fieldShell({ label, hint, error, icon, fieldClassName }, id, control)}</>;
}

/** Quiet status badge on the pill scale (tinted surface, ink-family text). */
export function Badge({ tone = 'neutral', className, children }: {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'flame';
  className?: string; children: React.ReactNode;
}) {
  const toneClass = tone === 'neutral' ? undefined : tone === 'success' ? 'pill-success' : `pill-${tone}`;
  return <span className={cx('pill', toneClass, className)}>{children}</span>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  const reduced = useReducedMotion();
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
      {/* The knob rides a spring, not a keyframe: it settles into place with a
          little mass, and squashes under the finger via CSS. */}
      <motion.span
        aria-hidden
        initial={false}
        animate={{ x: checked ? 22 : 0 }}
        transition={reduced ? { duration: 0 } : SPRING.pop}
      />
    </button>
  );
}

/* ------------------------------------------------------------ radio group */

/** Shared radiogroup (M1): roving tabindex, arrows/Home/End move+select,
 *  aria-checked. Extracted from Segmented's internals so hand-rolled
 *  radiogroups (quiz options, depth/type cards, chips) share one keyboard
 *  contract while keeping their bespoke visuals via className /
 *  optionClassName / renderOption. */
export type RadioOption = {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
  title?: string;
};

export function RadioGroup({
  options, value, onChange, ariaLabel, ariaLabelledBy, className, optionClassName, renderOption, size, style,
}: {
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
  optionClassName?: string | ((option: RadioOption, selected: boolean) => string | undefined);
  renderOption?: (option: RadioOption, selected: boolean) => React.ReactNode;
  size?: string;
  style?: React.CSSProperties;
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const enabled = options.filter((option) => !option.disabled);
  const selectedValue = options.some((option) => option.value === value && !option.disabled)
    ? value
    : enabled[0]?.value;
  const onKeyDown = (event: React.KeyboardEvent, optionValue: string) => {
    const index = enabled.findIndex((item) => item.value === optionValue);
    if (index < 0) return;
    let next: string | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = enabled[(index + 1) % enabled.length]?.value || null;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = enabled[(index - 1 + enabled.length) % enabled.length]?.value || null;
    else if (event.key === 'Home') next = enabled[0]?.value || null;
    else if (event.key === 'End') next = enabled[enabled.length - 1]?.value || null;
    if (!next) return;
    event.preventDefault();
    onChange(next);
    refs.current.get(next)?.focus();
  };
  return (
    <div
      className={cx('radiogroup', size && `radiogroup-${size}`, className)}
      style={style}
      role="radiogroup"
      aria-label={ariaLabelledBy ? undefined : ariaLabel}
      aria-labelledby={ariaLabelledBy}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const cls = typeof optionClassName === 'function' ? optionClassName(option, selected) : optionClassName;
        return (
          <button
            key={option.value}
            ref={(node) => { if (node) refs.current.set(option.value, node); else refs.current.delete(option.value); }}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.title}
            tabIndex={!option.disabled && option.value === selectedValue ? 0 : -1}
            className={cls}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, option.value)}
          >
            {renderOption ? renderOption(option, selected) : option.label}
          </button>
        );
      })}
    </div>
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
type ToastAction = { label: string; onClick: () => void };
type ToastInput = { text: string; tone?: ToastTone; icon?: React.ReactNode; action?: ToastAction; durationMs?: number };
type ToastItem = ToastInput & { id: number };
const TOAST_DEFAULT_MS = 3400;

const ToastContext = createContext<{ toast: (input: ToastInput) => void }>({ toast: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    const duration = Math.max(1200, input.durationMs ?? TOAST_DEFAULT_MS);
    setItems((prev) => [...prev.slice(-3), { ...input, id }]);
    timers.current.set(id, window.setTimeout(() => {
      timers.current.delete(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, duration));
  }, []);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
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
              {item.action && (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => { dismiss(item.id); item.action?.onClick(); }}
                >
                  {item.action.label}
                </button>
              )}
              <button type="button" className="toast-close" onClick={() => dismiss(item.id)} aria-label="Dismiss">
                <X size={12} aria-hidden />
              </button>
              {!reduced && <motion.span className="toast-bar" aria-hidden initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: Math.max(1.2, (item.durationMs ?? TOAST_DEFAULT_MS) / 1000), ease: 'linear' }} />}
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
