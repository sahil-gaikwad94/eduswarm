/**
 * Shell — the frame every destination lives in.
 *
 * Desktop: a quiet left rail (brand, five destinations, universe switcher,
 * account) + a hairline topbar. Phones: a compact topbar + the floating dock
 * whose centre button is the live orb that opens the swarm.
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen, Compass, Home, Layers, Settings2, Sparkles, User, Zap,
} from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { cx, firstName, formatNumber } from '../../lib/format';
import { UNIVERSES, universeById } from '../../lib/theme';
import { useTheme } from '../../lib/theme';
import { Menu, MenuItem } from '../../components/overlays';
import { Orb } from '../../components/noosphere';
import { Portrait } from '../../components/Portrait';
import { Button, Chip } from '../../components/ui';
import { SPRING } from '../../motion/primitives';
import { Brand } from '../../components/Brand';
import { ArmillaryMark } from './Mark';

type Dest = { page: Page; label: string; icon: React.ReactNode; hint: string; match: (current: Page) => boolean };

const DESTS: Dest[] = [
  { page: 'dashboard', label: 'Orbit', icon: <Home />, hint: 'Your sky', match: (p) => p === 'dashboard' },
  { page: 'practice', label: 'Practice', icon: <Zap />, hint: 'The lab', match: (p) => p === 'practice' },
  { page: 'discover', label: 'Reads', icon: <Compass />, hint: 'Signal', match: (p) => p === 'discover' || p === 'library' },
  { page: 'profile', label: 'You', icon: <User />, hint: 'Your archive', match: (p) => p === 'profile' || p === 'progress' },
];
const SECONDARY: Dest[] = [
  { page: 'lesson', label: 'Chapter', icon: <BookOpen />, hint: 'Reading', match: (p) => p === 'lesson' },
  { page: 'flashcards', label: 'Cards', icon: <Layers />, hint: 'Recall', match: (p) => p === 'flashcards' },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { page, selected, guest, guestNote, dismissGuestNote, signIn, chatOpen, zen, levelUp } = useApp();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [page, selected?.id]);

  return (
    <div className={cx('shell', zen && 'zen')}>
      <a className="skip-link" href="#main">Skip to content</a>
      <Rail />
      <div className="shell-main">
        <Topbar />
        {guest && guestNote && (
          <div className="guest-note" role="status">
            <span><b>You are visiting.</b> Reading is free — sign in to keep your orbit, streak and recall.</span>
            <div className="row" style={{ gap: 8 }}>
              <Button size="sm" onClick={signIn}>Sign in free</Button>
              <Button size="sm" variant="ghost" onClick={dismissGuestNote}>Dismiss</Button>
            </div>
          </div>
        )}
        <main id="main" tabIndex={-1} className={cx('shell-page', chatOpen && 'behind-drawer')}>{children}</main>
      </div>
      <LevelUp value={levelUp} />
      <Dock />
    </div>
  );
}

/* ---------------------------------------------------------------- level up
   The one moment the product raises its voice. A banner drops from the top,
   the orb behind it is charged, and it leaves on its own. */

function LevelUp({ value }: { value: number | null }) {
  return (
    <AnimatePresence>
      {value !== null && (
        <motion.div
          className="levelup"
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -70, opacity: 0 }}
          transition={SPRING.bouncy}
          role="status"
          aria-live="polite"
        >
          <span className="levelup-orb" aria-hidden><Orb size={38} state="charged" /></span>
          <div>
            <p className="mono">Level {value}</p>
            <b>The sky got heavier.</b>
          </div>
          <span className="levelup-spark" aria-hidden />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------- rail */

function Rail() {
  const { page, navigate } = useApp();
  return (
    <aside className="rail" aria-label="Primary">
      <button type="button" className="rail-brand" onClick={() => navigate('dashboard')} aria-label="eduSwarm — go to Orbit">
        <Brand />
        <span>
          <b>eduSwarm</b>
          <small className="mono" style={{ display: 'block', letterSpacing: '0.12em' }}>Noösphere</small>
        </span>
      </button>

      <nav className="rail-nav" aria-label="Destinations">
        {DESTS.map((dest) => <RailItem key={dest.page} dest={dest} current={page} onGo={navigate} />)}
        <span className="rail-div" aria-hidden />
        {SECONDARY.map((dest) => <RailItem key={dest.page} dest={dest} current={page} onGo={navigate} />)}
        <RailItem
          dest={{ page: 'chat', label: 'Swarm', icon: <Sparkles />, hint: 'Think with it', match: (p) => p === 'chat' }}
          current={page}
          onGo={navigate}
          accent
        />
      </nav>

      <div className="rail-foot">
        <UniverseSwitcher />
        <AccountCard />
      </div>
    </aside>
  );
}

function RailItem({ dest, current, onGo, accent }: { dest: Dest; current: Page; onGo: (page: Page) => void; accent?: boolean }) {
  const active = dest.match(current);
  return (
    <button
      type="button"
      className={cx('rail-item', active && 'active', accent && 'accent')}
      onClick={() => onGo(dest.page)}
      aria-current={active ? 'page' : undefined}
    >
      {active && <motion.span layoutId="rail-thumb" className="rail-thumb" transition={SPRING.snappy} />}
      <span className="rail-icon">{dest.icon}</span>
      <span className="rail-copy">
        <b>{dest.label}</b>
        <small>{dest.hint}</small>
      </span>
    </button>
  );
}

function UniverseSwitcher() {
  const { goal, topics, completed, switchUniverse } = useApp();
  const universe = universeById(goal);
  return (
    <Menu
      align="left"
      trigger={({ toggle }) => (
        <button type="button" className="uni-switch" onClick={toggle} aria-label={`Switch universe. Current: ${universe.title}`}>
          <span className="uni-glyph" aria-hidden>{universe.glyph}</span>
          <span className="grow" style={{ textAlign: 'left' }}>
            <b>{universe.short}</b>
            <small className="mono" style={{ display: 'block', letterSpacing: '0.1em' }}>{completed.size}/{topics.length} lit</small>
          </span>
        </button>
      )}
    >
      <div className="menu-head"><b>Universes</b><small className="dim" style={{ display: 'block' }}>Progress is kept per universe.</small></div>
      {UNIVERSES.map((item) => (
        <MenuItem key={item.id} icon={<span className="uni-glyph sm">{item.glyph}</span>} onClick={() => { void switchUniverse(item.id); }} className={item.id === goal ? 'active' : undefined}>
          {item.title}
        </MenuItem>
      ))}
    </Menu>
  );
}

function AccountCard() {
  const { user, guest, navigate, signIn } = useApp();
  if (guest || !user) {
    return (
      <div className="rail-account">
        <div className="row" style={{ gap: 10 }}>
          <Portrait user={user} />
          <div className="grow">
            <b style={{ fontSize: 13 }}>Visiting</b>
            <small className="dim" style={{ display: 'block', fontSize: 11 }}>Progress isn’t saved</small>
          </div>
        </div>
        <Button size="sm" block onClick={signIn}>Sign in free</Button>
      </div>
    );
  }
  return (
    <button type="button" className="rail-account as-button" onClick={() => navigate('profile')}>
      <Portrait user={user} />
      <span className="grow" style={{ textAlign: 'left' }}>
        <b>{firstName(user.name)}</b>
        <small className="dim" style={{ display: 'block', fontSize: 11 }}>@{user.handle || 'learner'}</small>
      </span>
      <Settings2 size={15} className="dim" />
    </button>
  );
}

/* ----------------------------------------------------------------- topbar */

function Topbar() {
  const { guest, dashboard, openPalette, navigate, user } = useApp();
  const [scrolled, setScrolled] = useState(false);
  const { mode, setMode } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const streak = dashboard?.streak?.current || 0;
  const xp = dashboard?.xp || 0;

  return (
    <header className={cx('topbar', scrolled && 'scrolled')}>
      <button type="button" className="topbar-brand" onClick={() => navigate('dashboard')} aria-label="eduSwarm — go to Orbit">
        <ArmillaryMark size={26} />
        <span className="mono" style={{ letterSpacing: '0.14em' }}>eduSwarm</span>
      </button>

      {!guest && (
        <button type="button" className="search-pill" onClick={() => openPalette(true)} aria-label="Search everything (Command K)">
          <span className="dot" aria-hidden />
          <span className="grow truncate">Search ideas, chapters, cards…</span>
          <kbd className="kbd">⌘K</kbd>
        </button>
      )}

      <div className="grow" />

      {!guest && (
        <div className="topbar-metrics">
          <button type="button" className="metric" onClick={() => navigate('progress')} aria-label={`${streak} day streak`}>
            <b className="num">{streak}</b><span className="mono">day{streak === 1 ? '' : 's'}</span>
          </button>
          <button type="button" className="metric" onClick={() => navigate('progress')} aria-label={`${xp} experience points`}>
            <b className="num">{formatNumber(xp)}</b><span className="mono">xp</span>
          </button>
        </div>
      )}

      <button
        type="button"
        className="icon-btn"
        onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
        aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title="Theme"
      >
        <span className={cx('theme-glyph', mode === 'dark' && 'is-dark')} aria-hidden />
      </button>

      <button type="button" className="topbar-avatar" onClick={() => navigate('profile')} aria-label="Your profile">
        <Portrait user={user} size={32} />
      </button>
    </header>
  );
}

/* ------------------------------------------------------------------- dock */

const DOCK: Array<{ page: Page; label: string; icon: React.ReactNode; match: (p: Page) => boolean }> = [
  { page: 'dashboard', label: 'Orbit', icon: <Home />, match: (p) => p === 'dashboard' },
  { page: 'practice', label: 'Practice', icon: <Zap />, match: (p) => p === 'practice' },
  { page: 'discover', label: 'Reads', icon: <Compass />, match: (p) => p === 'discover' || p === 'library' },
  { page: 'profile', label: 'You', icon: <User />, match: (p) => p === 'profile' || p === 'progress' },
];

/** Floating dock. Four worlds, one mind: the centre is a live orb. */
export function Dock() {
  const { page, navigate, dashboard, chatOpen, openChat } = useApp();
  const due = dashboard?.dueReviews || 0;
  const thinking = dashboard?.streak?.activeToday === false && (dashboard?.streak?.current || 0) > 0;

  return (
    <nav className="dock" aria-label="Primary">
      <div className="dock-inner">
        {DOCK.slice(0, 2).map((item) => <DockItem key={item.page} item={item} current={page} onGo={navigate} badge={item.page === 'practice' ? due : 0} />)}
        <div className="dock-core">
          <button
            type="button"
            className={cx('dock-agent', chatOpen && 'open')}
            onClick={() => openChat({})}
            aria-label="Open the swarm — your study agents"
          >
            <Orb size={46} state={thinking ? 'thinking' : 'idle'} />
            <span className="dock-agent-label">Swarm</span>
          </button>
        </div>
        {DOCK.slice(2).map((item) => <DockItem key={item.page} item={item} current={page} onGo={navigate} badge={0} />)}
      </div>
    </nav>
  );
}

function DockItem({ item, current, onGo, badge }: {
  item: { page: Page; label: string; icon: React.ReactNode; match: (p: Page) => boolean };
  current: Page;
  onGo: (page: Page) => void;
  badge: number;
}) {
  const active = item.match(current);
  return (
    <button type="button" className={cx('dock-item', active && 'active')} onClick={() => onGo(item.page)} aria-current={active ? 'page' : undefined} aria-label={item.label}>
      {active && <motion.span layoutId="dock-thumb" className="dock-thumb" transition={SPRING.snappy} />}
      <span className="dock-icon" aria-hidden>{item.icon}</span>
      <span className="dock-label">{item.label}</span>
      {badge > 0 && <span className="dock-badge" aria-hidden>{badge > 99 ? '99' : badge}</span>}
    </button>
  );
}

/** Small inline chip used on page headers when the swarm has something to say. */
export function SwarmChip({ label }: { label: string }) {
  return <Chip tone="accent">{label}</Chip>;
}
