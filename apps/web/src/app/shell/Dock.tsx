/**
 * Mobile dock (5.0 Tide IA): four destinations + the centre Ask action.
 * Home · Practice · (Ask orb) · Reads · Profile. The Ask orb is an ACTION,
 * not a fifth destination: raised, filled coral, never selected, no shared
 * pill — it opens the Dean drawer over the current tab (REDESIGN-5.0 §3).
 * Signed-out, Profile reads "Log in" (Airbnb rule); Ask stays visible and
 * prompts sign-in inside the sheet. Hidden on the full-screen chat page,
 * which owns the bottom composer edge.
 */
import { motion } from 'framer-motion';
import { Compass, Home, User, Zap } from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';
import { AskOrb } from '../../components/AskOrb';

const ITEMS: Array<{ page: Page; label: string; icon: React.ReactNode; active: (current: Page) => boolean }> = [
  { page: 'dashboard', label: 'Home', icon: <Home />, active: (c) => c === 'dashboard' || c === 'lesson' },
  { page: 'practice', label: 'Practice', icon: <Zap />, active: (c) => c === 'practice' || c === 'flashcards' || c === 'mistakes' || c === 'kit-practice' },
] as const;

export function Dock() {
  const { page, navigate, dashboard, guest } = useApp();
  if (page === 'chat') return null;
  const readsActive = page === 'discover' || page === 'library' || page === 'sources';
  const profileActive = page === 'profile' || page === 'progress';
  const dueBadge = Boolean((dashboard?.dueReviews || 0) > 0 || (dashboard?.mistakes || 0) > 0);

  const tab = (target: Page, label: string, icon: React.ReactNode, active: boolean, badge = false) => (
    <motion.button
      key={target}
      type="button"
      whileTap={{ scale: 0.93 }}
      className={cx('dock-item', active && 'active')}
      onClick={() => navigate(target)}
      aria-current={active ? 'page' : undefined}
    >
      {active && <motion.span layoutId="dock-thumb" className="dock-thumb" transition={SPRING.lead} />}
      <motion.span
        className="dock-icon"
        animate={active ? { scale: 1.14, y: -1 } : { scale: 1, y: 0 }}
        transition={SPRING.snappy}
        aria-hidden
      >
        {icon}
      </motion.span>
      <span>{label}</span>
      {badge && <i className="dock-dot" aria-hidden />}
    </motion.button>
  );

  return (
    <nav className="dock" aria-label="Primary">
      {ITEMS.map((item) => tab(item.page, item.label, item.icon, item.active(page), item.page === 'practice' && dueBadge))}
      <AskOrb variant="dock" />
      {tab('discover', 'Reads', <Compass />, readsActive)}
      {tab('profile', guest ? 'Log in' : 'Profile', <User />, profileActive && !guest)}
    </nav>
  );
}
