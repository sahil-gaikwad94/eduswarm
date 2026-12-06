/**
 * The eduSwarm mark — a head with an asterisk where the thinking goes — inside a
 * printed ink tile, plus the wordmark. The artwork ships as a mask in
 * `public/brand/logo-mark.png`, so the mark takes its colour from CSS and stays
 * crisp on paper and on the dark theme without a second asset.
 */
import { cx } from '../lib/format';

const BASE = import.meta.env.BASE_URL || '/';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cx('logo-mark', className)}
      style={{ ['--logo-mark' as string]: `url("${BASE}brand/logo-mark.png")` }}
      aria-hidden
    />
  );
}

export function Brand({ onStage, className }: { onStage?: boolean; className?: string }) {
  return (
    <span className={cx('brand', onStage && 'on-stage', className)}>
      <span className="brand-mark"><LogoMark /></span>
      <span className="brand-word">eduSwarm</span>
    </span>
  );
}
