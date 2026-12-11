/**
 * The mark: an armillary sphere — three tilted rings around a solid core.
 * Drawn in code (not a bitmap) so it takes its colour from the token that owns
 * it: accent ink on the canvas, solid ink in the rail, currentColor anywhere.
 * It replaces the old flame/camping wordmark and reads at 16–96 px.
 */
import { cx } from '../../lib/format';

export function ArmillaryMark({ size = 28, className, tone = 'currentColor' }: { size?: number; className?: string; tone?: string }) {
  return (
    <svg
      className={cx('armillary', className)}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
      focusable="false"
      style={{ color: tone, flex: 'none' }}
    >
      <circle cx="16" cy="16" r="4.2" fill="currentColor" />
      <ellipse cx="16" cy="16" rx="13.2" ry="5.6" stroke="currentColor" strokeWidth="1.35" transform="rotate(-22 16 16)" opacity="0.62" />
      <ellipse cx="16" cy="16" rx="5.6" ry="13.2" stroke="currentColor" strokeWidth="1.35" transform="rotate(-22 16 16)" opacity="0.82" />
      <ellipse cx="16" cy="16" rx="12.4" ry="12.4" stroke="currentColor" strokeWidth="1.35" opacity="0.38" />
      <circle cx="26.6" cy="10.4" r="1.9" fill="currentColor" opacity="0.9" />
    </svg>
  );
}
