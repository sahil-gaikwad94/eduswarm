/** Mobile floating dock: five destinations and a liquid thumb that follows the active one. */
import { motion } from 'framer-motion';
import { Home, MessagesSquare, NotebookPen, Target, Zap } from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';

const ITEMS: Array<{ page: Page; label: string; icon: React.ReactNode; active: (current: Page) => boolean }> = [
  { page: 'dashboard', label: 'Home', icon: <Home />, active: (current) => current === 'dashboard' || current === 'lesson' },
  { page: 'plan', label: 'Mission', icon: <Target />, active: (current) => current === 'plan' },
  { page: 'practice', label: 'Practice', icon: <Zap />, active: (current) => ['practice', 'kit-practice', 'flashcards', 'mistakes'].includes(current) },
  { page: 'library', label: 'Reading', icon: <NotebookPen />, active: (current) => current === 'library' },
  { page: 'discussions', label: 'Discuss', icon: <MessagesSquare />, active: (current) => current === 'discussions' },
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
            aria-current={isActive ? 'page' : undefined}
          >
            {isActive && <motion.span layoutId="dock-thumb" className="dock-thumb" transition={SPRING.snappy} />}
            {item.icon}
            <span>{item.label}</span>
            {item.page === 'practice' && (dashboard?.dueReviews || dashboard?.mistakes) ? <i className="dock-dot" /> : null}
          </button>
        );
      })}
    </nav>
  );
}
