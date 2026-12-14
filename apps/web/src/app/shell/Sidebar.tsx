/**
 * Desktop rail (5.0 Tide IA): the same four destinations as the mobile
 * dock, the universe (sea) switcher, the Ask-the-Dean action card, and a
 * quiet Collections group (Progress/Spaces/Missions/Source Library) so
 * secondary routes stay discoverable on desktop without becoming peers.
 * Collapsible to icon-only, persisted.
 */
import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookMarked, ChevronsLeft, ChevronsRight, Compass, FolderOpen, Home, Library, Target, Trophy, User, Zap,
} from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { UNIVERSES, universeById } from '../../lib/theme';
import { cx } from '../../lib/format';
import { SPRING, Bar } from '../../motion/primitives';
import { Brand } from '../../components/Brand';
import { AskOrb } from '../../components/AskOrb';
import { Menu, MenuItem } from '../../components/overlays';
import { Button } from '../../components/primitives';

const COLLAPSED_KEY = 'eduswarm.sidebar.collapsed';

function NavItem({ page, icon, label, badge, active }: {
  page: Page; icon: React.ReactNode; label: string; badge?: number; active: (current: Page) => boolean;
}) {
  const { page: current, navigate } = useApp();
  const isActive = active(current);
  return (
    <button
      type="button"
      className={cx('nav-item', isActive && 'active')}
      onClick={() => navigate(page)}
      aria-label={label}
      title={label}
      aria-current={isActive ? 'page' : undefined}
    >
      {isActive && <motion.span layoutId="side-nav" className="nav-active-bg" transition={SPRING.snappy} />}
      {icon}
      <span>{label}</span>
      {badge ? <span className="nav-badge">{badge}</span> : null}
    </button>
  );
}

function UniverseSwitcher() {
  const { goal, topics, completed, switchUniverse } = useApp();
  const universe = universeById(goal);
  return (
    <Menu
      align="left"
      className="universe-menu"
      trigger={({ toggle }) => (
        <button type="button" className="universe-switcher" onClick={toggle} aria-label={`Switch sea, current: ${universe.title}`}>
          <span className="sr-only">Switch sea: </span>
          <span className="universe-switcher-top">
            <span className="universe-orb">{universe.glyph}</span>
            <span className="grow">
              <b>{universe.short}</b>
              <small>{topics.length} places · {completed.size} lit</small>
            </span>
          </span>
          <Bar value={topics.length ? completed.size / topics.length : 0} label="Sea progress" />
        </button>
      )}
    >
      <div className="menu-head">
        <b>Switch sea</b>
        <small>Progress is kept per sea.</small>
      </div>
      {UNIVERSES.map((item) => (
        <MenuItem
          key={item.id}
          icon={<span className="universe-orb sm">{item.glyph}</span>}
          onClick={() => { void switchUniverse(item.id); }}
          className={item.id === goal ? 'active' : undefined}
        >
          {item.title}
        </MenuItem>
      ))}
    </Menu>
  );
}

export function Sidebar() {
  const { dashboard, guest, signIn, navigate } = useApp();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; }
  });
  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0'); } catch { /* private mode */ }
      return next;
    });
  };
  const practiceBadge = (dashboard?.dueReviews || 0) + (dashboard?.mistakes || 0) || undefined;

  return (
    <aside className={cx('sidebar', collapsed && 'collapsed')} aria-label="Primary navigation">
      <button type="button" className="brand-button" onClick={() => navigate('dashboard')} aria-label="eduSwarm home" title="Home">
        <Brand />
      </button>

      <UniverseSwitcher />

      <nav className="nav-group" aria-label="Primary">
        <NavItem page="dashboard" icon={<Home />} label="Home" active={(c) => c === 'dashboard' || c === 'lesson'} />
        <NavItem page="practice" icon={<Zap />} label="Practice" badge={practiceBadge} active={(c) => c === 'practice' || c === 'flashcards' || c === 'mistakes'} />
        <NavItem page="discover" icon={<Compass />} label="Reads" active={(c) => c === 'discover' || c === 'library' || c === 'sources'} />
        <NavItem page="profile" icon={<User />} label={guest ? 'Log in' : 'Profile'} active={(c) => c === 'profile' || c === 'progress'} />
      </nav>

      <AskOrb variant="rail" />

      <nav className="nav-group" aria-label="Collections">
        <p className="nav-group-label">Collections</p>
        <NavItem page="progress" icon={<Trophy />} label="Progress" active={(c) => c === 'progress'} />
        <NavItem page="sources" icon={<Library />} label="Source Library" active={(c) => c === 'sources'} />
        <NavItem page="spaces" icon={<FolderOpen />} label="Spaces" active={(c) => c === 'spaces'} />
        <NavItem page="missions" icon={<Target />} label="Missions" active={(c) => c === 'missions'} />
        <NavItem page="plan" icon={<BookMarked />} label="Today's plan" active={(c) => c === 'plan'} />
      </nav>

      <div className="sidebar-foot">
        {guest && (
          <div className="swarm-mini">
            <b>Reading is free</b>
            <small>Sign in to save your shoreline, streak and rockpools.</small>
            <Button size="sm" onClick={signIn}>Sign in</Button>
          </div>
        )}
        <button
          type="button"
          className="sidebar-collapse"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight size={17} /> : <ChevronsLeft size={17} />}
          <span>Collapse</span>
        </button>
      </div>
    </aside>
  );
}
