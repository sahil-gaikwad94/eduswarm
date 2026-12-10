/** Sticky top bar: search, streak, XP, theme and the account menu. */
import { useEffect, useState } from 'react';
import { Flame, Search, Zap } from 'lucide-react';
import { useApp } from '../store';
import { cx } from '../../lib/format';
import { NumberTicker } from '../../motion/primitives';
import { Brand } from '../../components/Brand';
import { Button } from '../../components/primitives';
import { AvatarMenu } from './AvatarMenu';
import { SpaceSwitcher } from './SpaceSwitcher';
import { ThemeToggle } from './ThemeToggle';

export function Topbar() {
  const { guest, dashboard, openPalette, navigate, signIn } = useApp();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const streak = dashboard?.streak?.current || 0;
  const xp = dashboard?.xp || 0;

  return (
    <header className={cx('topbar', scrolled && 'scrolled')}>
      <button type="button" className="brand-button topbar-mobile-brand" onClick={() => navigate('dashboard')} aria-label="eduSwarm camp">
        <Brand />
      </button>

      {/* The label repeats the visible copy so it still names the button on phones, where the copy is hidden. */}
      {!guest && (
        <button type="button" className="search-trigger" onClick={() => openPalette(true)} aria-label="Search places, questions, saved lessons… ⌘K">
          <Search size={17} />
          <span>Search places, questions, saved lessons…</span>
          <kbd className="kbd" aria-hidden>⌘K</kbd>
        </button>
      )}

      {!guest && <SpaceSwitcher />}

      <div className="topbar-spacer" />

      {!guest && (
        <>
          <button type="button" className="metric-chip flame" onClick={() => navigate('progress')}>
            <Flame size={16} />
            {streak}
            <span className="metric-label">{streak === 1 ? 'day' : 'days'}</span>
            <span className="sr-only"> streak</span>
          </button>
          <button type="button" className="metric-chip lime" onClick={() => navigate('progress')}>
            <Zap size={16} />
            <NumberTicker value={xp} />
            <span className="metric-label">XP</span>
            <span className="sr-only"> experience points</span>
          </button>
        </>
      )}

      <ThemeToggle />
      {guest ? <Button size="sm" onClick={signIn}>Sign in</Button> : <AvatarMenu />}
    </header>
  );
}
