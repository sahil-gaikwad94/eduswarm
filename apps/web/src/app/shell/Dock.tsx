/** Mobile floating dock: five core destinations in a blurred pill.
 *  Composition (≤1080px rail breakpoint): Home · Arena · Discover · Library ·
 *  Dean. Arena is the merged entry (agora target; also highlights on
 *  practice/kit-practice/plan). Profile stays in the topbar avatar menu;
 *  Flashcards/Mistakes/Progress stay in the palette and the Arena page.
 *  Static (no hide-on-scroll): hiding fought sheets/drawers and focus
 *  visibility for marginal gain — revisit only with scroll telemetry. */
import { motion } from 'framer-motion';
import { Compass, GraduationCap, Home, Library, Zap } from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';

const ITEMS: Array<{ page: Page; label: string; ariaLabel?: string; icon: React.ReactNode; active: (current: Page) => boolean }> = [
  { page: 'dashboard', label: 'Home', icon: <Home />, active: (current) => current === 'dashboard' || current === 'lesson' },
  { page: 'agora', label: 'Arena', ariaLabel: 'Arena', icon: <Zap />, active: (current) => ['agora', 'practice', 'kit-practice', 'plan'].includes(current) },
  { page: 'discover', label: 'Discover', icon: <Compass />, active: (current) => current === 'discover' || current === 'library' },
  { page: 'sources', label: 'Library', ariaLabel: 'Source Library', icon: <Library />, active: (current) => current === 'sources' },
  { page: 'chat', label: 'Dean', ariaLabel: 'Ask the Dean', icon: <GraduationCap />, active: (current) => current === 'chat' },
];

export function Dock() {
  const { page, navigate, dashboard } = useApp();
  // Per-page suppression: the Dean chat page owns the bottom of the screen
  // (composer + keyboard) on phones, so the floating dock hides there.
  // Topbar brand (Home) + search stay reachable.
  if (page === 'chat') return null;
  return (
    <nav className="dock" aria-label="Primary">
      {ITEMS.map((item) => {
        const isActive = item.active(page);
        return (
          <button
            key={item.page}
            type="button"
            className={cx('dock-item', isActive && 'active')}
            onClick={() => navigate(item.page)}
            aria-label={item.ariaLabel || item.label}
            aria-current={isActive ? 'page' : undefined}
          >
            {isActive && <motion.span layoutId="dock-thumb" className="dock-thumb" transition={SPRING.snappy} />}
            <motion.span
              className="dock-icon"
              animate={isActive ? { scale: 1.14, y: -1 } : { scale: 1, y: 0 }}
              transition={SPRING.snappy}
              aria-hidden
            >
              {item.icon}
            </motion.span>
            <span>{item.label}</span>
            {item.page === 'agora' && (dashboard?.dueReviews || dashboard?.mistakes) ? <i className="dock-dot" /> : null}
          </button>
        );
      })}
    </nav>
  );
}
