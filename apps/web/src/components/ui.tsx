/**
 * Noösphere UI kit — the only component vocabulary the app uses.
 * Styling: design/ui.css + design/noosphere.css. Motion: framer-motion springs.
 * Accessibility contracts (radiogroup, tabs, modal focus) are owned here, once.
 */
import React, { useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { cx } from '../lib/format';
import { SPRING } from '../motion/primitives';

/* ---------------------------------------------------------------- buttons */

export type ButtonVariant = 'primary' | 'ink' | 'soft' | 'outline' | 'ghost' | 'danger' | 'glass';

export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  loading?: boolean;
}>(function Button({ variant = 'ink', size, block, icon, iconRight, loading, className, children, type = 'button', disabled, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', !children && 'btn-icon-only', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="btn-spinner" aria-hidden /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

export function IconButton({ label, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" className={cx('icon-btn', className)} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ chips */

export function Chip({ tone = 'neutral', size, className, children }: {
  tone?: 'neutral' | 'accent' | 'solid' | 'outline' | 'moss' | 'signal' | 'citron';
  size?: 'lg';
  className?: string;
  children: React.ReactNode;
}) {
  return <span className={cx('chip', tone !== 'neutral' && `chip-${tone}`, size === 'lg' && 'chip-lg', className)}>{children}</span>;
}

/** Dot + word status: tone lives in the hue, never in the words. */
export function Status({ tone = 'accent', children }: { tone?: 'accent' | 'moss' | 'signal' | 'amber' | 'neutral'; children: React.ReactNode }) {
  return <span className={cx('status', tone !== 'neutral' && `status-${tone}`)}><i aria-hidden />{children}</span>;
}

/* ----------------------------------------------------------------- fields */

let fieldSeq = 0;

type ControlProps = { label?: string; hint?: string; error?: string; icon?: React.ReactNode; fieldClassName?: string };

export function Field({ label, hint, error, children, className }: { label?: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cx('field', className)}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {error ? <span className="field-hint" style={{ color: 'var(--error)' }}>{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function Input({ label, hint, error, icon, fieldClassName, className, id: idProp, ...rest }: ControlProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const fallback = useRef(`in-${(fieldSeq += 1)}`).current;
  const id = idProp || fallback;
  return (
    <Field label={label} hint={hint} error={error} className={fieldClassName}>
      {icon ? (
        <span className="input-icon">
          {icon}
          <input id={id} className={cx('input', className)} aria-invalid={error ? true : undefined} {...rest} />
        </span>
      ) : (
        <input id={id} className={cx('input', className)} aria-invalid={error ? true : undefined} {...rest} />
      )}
    </Field>
  );
}

export function Textarea({ label, hint, error, fieldClassName, className, id: idProp, ...rest }: ControlProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const fallback = useRef(`ta-${(fieldSeq += 1)}`).current;
  const id = idProp || fallback;
  return (
    <Field label={label} hint={hint} error={error} className={fieldClassName}>
      <textarea id={id} className={cx('textarea', className)} aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  );
}

export function Select({ label, hint, error, fieldClassName, className, id: idProp, children, ...rest }: ControlProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const fallback = useRef(`se-${(fieldSeq += 1)}`).current;
  const id = idProp || fallback;
  return (
    <Field label={label} hint={hint} error={error} className={fieldClassName}>
      <select id={id} className={cx('input', 'select', className)} {...rest}>{children}</select>
    </Field>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="switch"
      onClick={() => onChange(!checked)}
    >
      <i aria-hidden />
    </button>
  );
}

/* ------------------------------------------------------------------- tabs */

export type SegItem = { id: string; label: string; icon?: React.ReactNode; count?: number };

/** Pill segmented control with a shared-element thumb and arrow-key support. */
export function Segmented({ items, value, onChange, label, className }: {
  items: SegItem[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  className?: string;
}) {
  const id = useId();
  const onKeyDown = (event: React.KeyboardEvent, currentId: string) => {
    const index = items.findIndex((item) => item.id === currentId);
    if (index < 0) return;
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else return;
    event.preventDefault();
    onChange(items[next].id);
    const node = (event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]'))?.[next];
    node?.focus();
  };
  return (
    <div className={cx('seg', className)} role="tablist" aria-label={label}>
      {items.map((item) => {
        const selected = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="seg-item"
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, item.id)}
          >
            {selected && <motion.span layoutId={`${id}-thumb`} className="seg-thumb" transition={SPRING.snappy} />}
            <span className="seg-label">
              {item.icon}
              {item.label}
              {item.count !== undefined && item.count > 0 && (
                <span className="chip chip-accent" style={{ height: 18, padding: '0 6px', fontSize: 10 }}>{item.count}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Editorial underline tabs. */
export function TabsLine({ items, value, onChange, label }: { items: SegItem[]; value: string; onChange: (id: string) => void; label: string }) {
  const id = useId();
  return (
    <div className="tabs-line" role="tablist" aria-label={label}>
      {items.map((item) => {
        const selected = value === item.id;
        return (
          <button key={item.id} type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1} onClick={() => onChange(item.id)}>
            <span className="row" style={{ gap: 6 }}>{item.icon}{item.label}{item.count ? <span className="dim num">{item.count}</span> : null}</span>
            {selected && <span className="tab-underline" style={{ layoutId: `${id}-u` } as React.CSSProperties} />}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ sheet */

/** Bottom sheet on phones, centered dialog on desktop. Owns focus + scroll lock. */
export function Sheet({ open, onClose, title, eyebrow, children, footer, className }: {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = panel.current;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () => (node
      ? Array.from(node.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      : []);
    const timer = window.setTimeout(() => focusable()[0]?.focus({ preventScroll: true }), 60);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close.current(); return; }
      if (event.key !== 'Tab') return;
      const list = focusable();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = scroll;
      document.removeEventListener('keydown', onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
          <motion.div
            ref={panel}
            className={cx('sheet', className)}
            role="dialog"
            aria-modal="true"
            aria-label={title || 'Panel'}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.985 }}
            transition={reduced ? { duration: 0.1 } : SPRING.gentle}
          >
            <span className="sheet-grab" aria-hidden />
            {(title || eyebrow) && (
              <header className="sheet-head">
                <div className="grow">
                  {eyebrow && <p className="mono" style={{ marginBottom: 4 }}>{eyebrow}</p>}
                  {title && <h2>{title}</h2>}
                </div>
                <IconButton label="Close" onClick={onClose}><X size={17} /></IconButton>
              </header>
            )}
            <div className="sheet-body">{children}</div>
            {footer && <footer style={{ padding: '12px 20px 18px', borderTop: '1px solid var(--line)' }}>{footer}</footer>}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/* --------------------------------------------------------------- feedback */

export type ToastTone = 'default' | 'success' | 'error';
type ToastInput = { text: string; tone?: ToastTone };

const ToastContext = React.createContext<{ toast: (input: ToastInput | string) => void }>({ toast: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Array<{ id: number; text: string; tone: ToastTone }>>([]);
  const seq = useRef(0);
  const toast = useCallback((input: ToastInput | string) => {
    const text = typeof input === 'string' ? input : input.text;
    const tone = typeof input === 'string' ? 'default' : (input.tone || 'default');
    const id = (seq.current += 1);
    setItems((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 3200);
  }, []);
  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              className="toast"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={SPRING.snappy}
            >
              {item.tone === 'success' ? <Check size={16} /> : item.tone === 'error' ? <X size={16} /> : <span style={{ width: 6, height: 6, borderRadius: 99, background: 'currentColor' }} />}
              <span>{item.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/* ----------------------------------------------------------------- states */

export function Skeleton({ kind = 'line', className, style }: { kind?: 'line' | 'title' | 'pill' | 'card'; className?: string; style?: React.CSSProperties }) {
  return <div className={cx('skeleton', `skeleton-${kind}`, className)} style={style} aria-hidden />;
}

export function EmptyState({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      {icon && <span className="empty-icon">{icon}</span>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Notice({ tone = 'neutral', icon, children }: { tone?: 'neutral' | 'error' | 'moss'; icon?: React.ReactNode; children: React.ReactNode }) {
  return <div className={cx('notice', tone !== 'neutral' && `notice-${tone}`)}>{icon}<span>{children}</span></div>;
}

/* ---------------------------------------------------------------- radio */

export type RadioOption = { value: string; label: React.ReactNode; hint?: string; disabled?: boolean; tone?: 'good' | 'bad' };

/** A real radiogroup: arrow keys move selection, Enter/Space commits. */
export function RadioGroup({ options, value, onChange, label, className, itemClassName }: {
  options: RadioOption[];
  value: string | null;
  onChange: (value: string) => void;
  label: string;
  className?: string;
  itemClassName?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const focusIndex = (index: number) => refs.current[index]?.focus();
  return (
    <div className={cx('radio-group', className)} role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => { refs.current[index] = node; }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (value === null && index === 0) ? 0 : -1}
            disabled={option.disabled}
            className={cx('radio-item', selected && 'selected', option.tone && `tone-${option.tone}`, itemClassName)}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              let next = index;
              if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % options.length;
              else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + options.length) % options.length;
              else return;
              event.preventDefault();
              focusIndex(next);
              if (!options[next].disabled) onChange(options[next].value);
            }}
          >
            <span className="radio-mark" aria-hidden>{selected && <Check size={12} />}</span>
            <span className="grow">{option.label}{option.hint && <small className="dim" style={{ display: 'block', marginTop: 2 }}>{option.hint}</small>}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * In-page reader document — a centred paper column with no dialog chrome.
 * Used for long reading (Reads, chapter sources) where a modal would be wrong.
 */
export function ReaderFrame({ title, eyebrow, onClose, children, footer }: {
  title?: string;
  eyebrow?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = scroll; document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return (
    <motion.div className="reader-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <div className="reader-scrim" onClick={onClose} aria-hidden />
      <motion.div
        className="reader-doc"
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Reading'}
        initial={{ opacity: 0, y: 24, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING.gentle}
      >
        <header className="reader-doc-head">
          <div className="grow">
            {eyebrow && <p className="mono">{eyebrow}</p>}
            {title && <h2>{title}</h2>}
          </div>
          <IconButton label="Close reader" onClick={onClose}><X size={18} /></IconButton>
        </header>
        <div className="reader-doc-body">{children}</div>
        {footer && <footer className="reader-doc-foot">{footer}</footer>}
      </motion.div>
    </motion.div>
  );
}
