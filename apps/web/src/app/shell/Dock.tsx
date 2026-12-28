/**
 * Mobile dock (5.0 Tide IA): four destinations + the centre Ask action.
 * Home · Practice · (Ask orb) · Craft · Profile. The Ask orb is an ACTION,
 * not a fifth destination: raised, filled coral, never selected, no shared
 * pill — it opens the companion drawer over the current tab (REDESIGN-5.0 §3).
 * Signed-out, Profile reads "Log in" (Airbnb rule); Ask stays visible and
 * prompts sign-in inside the sheet. Hidden on the full-screen chat page,
 * which owns the bottom composer edge.
 */
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, Home, User, Zap } from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';
import { AskOrb } from '../../components/AskOrb';

const ITEMS: Array<{ page: Page; label: string; icon: React.ReactNode; active: (current: Page) => boolean }> = [
  { page: 'dashboard', label: 'Home', icon: <Home />, active: (c) => c === 'dashboard' || c === 'lesson' },
  { page: 'practice', label: 'Arena', icon: <Zap />, active: (c) => c === 'practice' || c === 'mistakes' || c === 'kit-practice' },
] as const;

export function Dock() {
  const { page, navigate, dashboard, guest, immersive } = useApp();
  const [hidden, setHidden] = useState(false);

  // Smart dock: reading down hides the bar after 120px; any upward scroll
  // brings it straight back, and a page change resets it.
  useEffect(() => {
    let lastY = window.scrollY;
    let down = 0;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;
      if (y < 48) { down = 0; setHidden(false); return; }
      if (delta > 0) {
        down += delta;
        if (down > 120) setHidden(true);
      } else if (delta < 0) {
        down = 0;
        setHidden(false);
      }
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { setHidden(false); }, [page]);

  if (page === 'chat' || immersive) return null;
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
    <motion.nav
      className="dock"
      aria-label="Primary"
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      style={{ x: '-50%' }}
      animate={{ y: hidden ? '110%' : '0%' }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {ITEMS.map((item) => tab(item.page, item.label, item.icon, item.active(page), item.page === 'practice' && dueBadge))}
      <AskOrb variant="dock" />
      {tab('discover', 'Craft', <Compass />, readsActive)}
      {tab('profile', guest ? 'Log in' : 'Profile', <User />, profileActive && !guest)}
    </motion.nav>
  );
}
