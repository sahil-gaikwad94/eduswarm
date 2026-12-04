/** The eduSwarm mark: a flame inside a game tile, plus the wordmark. */
import { cx } from '../lib/format';

export function FlameMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12.2 2.2c.5 3.6 5 5.6 5 10.6a5.2 5.2 0 0 1-10.4 0c0-2 .9-3.5 2-4.7.2 1.6 1 2.5 1.9 2.8.3-3.3.7-6 1.5-8.7Z" fill="currentColor" />
      <path d="M12 12.4c.3 1.6 2.2 2.4 2.2 4.2a2.2 2.2 0 0 1-4.4 0c0-1.3 1.2-2.4 2.2-4.2Z" fill="var(--gold)" />
    </svg>
  );
}

export function Brand({ onStage, className }: { onStage?: boolean; className?: string }) {
  return (
    <span className={cx('brand', onStage && 'on-stage', className)}>
      <span className="brand-mark"><FlameMark /></span>
      <span className="brand-word">eduSwarm</span>
    </span>
  );
}
