/** Mobile floating dock: five destinations and a liquid thumb that follows the active one. */
import { motion } from 'framer-motion';
import { Compass, GraduationCap, Home, Library, Target, Users, Zap } from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';

const ITEMS: Array<{ page: Page; label: string; ariaLabel?: string; icon: React.ReactNode; active: (current: Page) => boolean }> = [
  { page: 'dashboard', label: 'Camp', icon: <Home />, active: (current) => current === 'dashboard' || current === 'lesson' },
  { page: 'plan', label: 'Quest', icon: <Target />, active: (current) => current === 'plan' },
  { page: 'practice', label: 'Arena', icon: <Zap />, active: (current) => ['practice', 'kit-practice', 'flashcards', 'mistakes'].includes(current) },
  { page: 'discover', label: 'Discover', icon: <Compass />, active: (current) => current === 'discover' || current === 'library' },
  // Short dock label; the full name stays the accessible name.
  { page: 'sources', label: 'Library', ariaLabel: 'Source Library', icon: <Library />, active: (current) => current === 'sources' },
  { page: 'chat', label: 'Dean', icon: <GraduationCap />, active: (current) => current === 'chat' },
  { page: 'agora', label: 'Agora', icon: <Users />, active: (current) => current === 'agora' },
];

export function Dock() {
  const { page, navigate, dashboard } = useApp();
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
            aria-label={item.ariaLabel}
            aria-current={isActive ? 'page' : undefined}
          >
            {isActive && <motion.span layoutId="dock-thumb" className="dock-thumb" transition={SPRING.snappy} />}
            <motion.span
              className="dock-icon"
              animate={isActive ? { scale: 1.16, y: -1 } : { scale: 1, y: 0 }}
              transition={SPRING.snappy}
              aria-hidden
            >
              {item.icon}
            </motion.span>
            <span>{item.label}</span>
            {item.page === 'practice' && (dashboard?.dueReviews || dashboard?.mistakes) ? <i className="dock-dot" /> : null}
          </button>
        );
      })}
    </nav>
  );
}
