/** Sticky top bar: search, streak, XP, theme and the account menu. */
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Pixel } from '../../components/Pixel';
import { useApp } from '../store';
import { cx, formatShortcut } from '../../lib/format';
import { NumberTicker } from '../../motion/primitives';
import { Brand } from '../../components/Brand';
import { Button } from '../../components/primitives';
import { useCosmetics } from '../../features/profile/cosmeticsStore';
import { StreakTotemIcon } from '../../features/profile/FramedAvatar';
import { AvatarMenu } from './AvatarMenu';
import { ThemeToggle } from './ThemeToggle';

export function Topbar() {
  const { guest, user, dashboard, openPalette, navigate, openSignIn } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const cosmetics = useCosmetics(!guest, user?.id);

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
      <button type="button" className="search-trigger" onClick={() => openPalette(true)} aria-label={`Search places, questions, saved lessons… ${formatShortcut('K')}`}>
        <Search size={17} />
        <span>Search places, questions, saved lessons…</span>
        <kbd className="kbd" aria-hidden>{formatShortcut('K')}</kbd>
      </button>

      <div className="topbar-spacer" />

      {!guest && (
        <>
          <button type="button" className="metric-chip flame" onClick={() => navigate('profile')}>
            {cosmetics
              ? <StreakTotemIcon totem={cosmetics.streakTotem} days={cosmetics.streak.count} frozen={cosmetics.streak.frozen} size={18} />
              : <Pixel name="flame" size={17} />}
            {cosmetics?.streak.count ?? streak}
            <span className="metric-label">{streak === 1 ? 'day' : 'days'}</span>
            <span className="sr-only"> streak</span>
          </button>
          <button type="button" className="metric-chip lime" onClick={() => navigate('profile')}>
            <Pixel name="bolt" size={15} />
            <NumberTicker value={xp} />
            <span className="metric-label">XP</span>
            <span className="sr-only"> experience points</span>
          </button>
        </>
      )}

      <ThemeToggle />
      {guest ? <Button size="sm" onClick={() => openSignIn(true)}>Sign in</Button> : <AvatarMenu />}
    </header>
  );
}
