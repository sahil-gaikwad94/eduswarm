/** The wordmark, built from the armillary mark + type. Used in the rail and on
 *  the landing page; the topbar uses the bare mark. */
import { cx } from '../lib/format';
import { ArmillaryMark } from '../app/shell/Mark';

export function Brand({ className, sub = 'noösphere' }: { className?: string; sub?: string | null }) {
  return (
    <span className={cx('brand-lock', className)}>
      <span className="brand-plate" aria-hidden>
        <ArmillaryMark size={22} tone="var(--solid-ink)" />
      </span>
      <span className="brand-type">
        <b>eduSwarm</b>
        {sub && <small className="mono">{sub}</small>}
      </span>
    </span>
  );
}
