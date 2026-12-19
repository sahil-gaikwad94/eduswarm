import { useId, type ReactNode } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { cx } from '../../lib/format';

export function WidgetShell({
  tag,
  title,
  subtitle,
  children,
  caption,
  onReset,
  resetLabel = 'Reset',
}: {
  tag: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  caption?: ReactNode;
  onReset?: () => void;
  resetLabel?: string;
}) {
  return (
    <figure className="lw" aria-label={title}>
      <header className="lw-head">
        <div className="lw-head-copy">
          <span className="lw-kicker"><Sparkles size={12} /> Interactive · {tag}</span>
          <p className="lw-title">{title}</p>
          {subtitle && <p className="lw-sub">{subtitle}</p>}
        </div>
        {onReset && (
          <button type="button" className="lw-btn lw-btn-ghost lw-reset" onClick={onReset}>
            <RotateCcw size={13} /> {resetLabel}
          </button>
        )}
      </header>
      <div className="lw-body">{children}</div>
      {caption && <figcaption className="lw-caption">{caption}</figcaption>}
    </figure>
  );
}

/** Small segmented selector used across labs; native buttons keep keyboard behaviour. */
export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ value: T; label: string; hint?: string }>;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="lw-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={cx('lw-seg-btn', value === option.value && 'active')}
          aria-pressed={value === option.value}
          title={option.hint}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'good' | 'bad' | 'info' | 'warm';
  className?: string;
}) {
  return <span className={cx('lw-pill', `lw-pill-${tone}`, className)}>{children}</span>;
}

export function StatusLine({
  tone = 'info',
  children,
}: {
  tone?: 'neutral' | 'good' | 'bad' | 'info' | 'warm';
  children: ReactNode;
}) {
  return <div className={cx('lw-status', `lw-status-${tone}`)} role="status" aria-live="polite">{children}</div>;
}

export function useUniqueId(prefix: string): string {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export function toggleNumber(list: number[], value: number): number[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function fact(n: number): number {
  let out = 1;
  for (let i = 2; i <= n; i += 1) out *= i;
  return out;
}

export function comb(n: number, r: number): number {
  if (r < 0 || r > n || n < 0) return 0;
  const k = Math.min(r, n - r);
  let out = 1;
  for (let i = 1; i <= k; i += 1) out = (out * (n - k + i)) / i;
  return Math.round(out);
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  if (!a || !b) return 0;
  return Math.abs((a * b) / gcd(a, b));
}
