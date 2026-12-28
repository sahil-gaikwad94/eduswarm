/**
 * Desktop rail (5.0 Tide IA): the same four destinations as the mobile
 * dock, the universe (sea) switcher, the Ask action card, and a
 * quiet Collections group (Progress/Spaces/Missions/Source Library) so
 * secondary routes stay discoverable on desktop without becoming peers.
 * Collapsible to icon-only, persisted.
 */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookMarked, ChevronsLeft, ChevronsRight, Compass, Home, Library, Target, Trophy, User, Zap,
} from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { UNIVERSES, universeById } from '../../lib/theme';
import { cx } from '../../lib/format';
import { SPRING, Bar } from '../../motion/primitives';
import { Brand } from '../../components/Brand';
import { AskOrb } from '../../components/AskOrb';
import { Menu, MenuItem } from '../../components/overlays';

const COLLAPSED_KEY = 'eduswarm.sidebar.collapsed';

function NavItem({ page, icon, label, badge, active, collapsed, collapsedAnimating, onActivate }: {
  page: Page; icon: React.ReactNode; label: string; badge?: number; active: (current: Page) => boolean;
  collapsed: boolean; collapsedAnimating: boolean; onActivate?: () => void;
}) {
  const { page: current, navigate } = useApp();
  const isActive = active(current);
  return (
    <button
      type="button"
      className={cx('nav-item', isActive && 'active')}
      onClick={onActivate || (() => navigate(page))}
      aria-label={label}
      title={label}
      aria-current={isActive ? 'page' : undefined}
    >
      {isActive && (
        <motion.span
          layoutId={collapsed ? 'side-nav-col' : 'side-nav-exp'}
          className="nav-active-bg"
          transition={collapsedAnimating ? { duration: 0 } : SPRING.snappy}
        />
      )}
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
  const { dashboard, guest, openSignIn, navigate, immersive } = useApp();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; }
  });
  const [collapsedAnimating, setCollapsedAnimating] = useState(false);
  const collapseTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
  }, []);
  const toggleCollapsed = () => {
    setCollapsedAnimating(true);
    if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
    collapseTimer.current = window.setTimeout(() => {
      collapseTimer.current = null;
      setCollapsedAnimating(false);
    }, 240);
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0'); } catch { /* private mode */ }
      return next;
    });
  };
  const practiceBadge = (dashboard?.dueReviews || 0) + (dashboard?.mistakes || 0) || undefined;
  const navProps = { collapsed, collapsedAnimating };

  if (immersive) return null;
  return (
    <aside className={cx('sidebar', collapsed && 'collapsed')} aria-label="Primary navigation">
      <button type="button" className="brand-button" onClick={() => navigate('dashboard')} aria-label="eduSwarm home" title="Home">
        <Brand />
      </button>

      <UniverseSwitcher />

      <nav className="nav-group" aria-label="Primary">
        <NavItem {...navProps} page="dashboard" icon={<Home />} label="Home" active={(c) => c === 'dashboard' || c === 'lesson'} />
        <NavItem {...navProps} page="practice" icon={<Zap />} label="Arena" badge={practiceBadge} active={(c) => c === 'practice' || c === 'mistakes'} />
        <NavItem {...navProps} page="discover" icon={<Compass />} label="Craft" active={(c) => c === 'discover' || c === 'library' || c === 'sources'} />
        <NavItem
          {...navProps}
          page="profile"
          icon={<User />}
          label="Profile"
          active={(c) => c === 'profile' || c === 'progress'}
          onActivate={guest ? () => openSignIn(true) : undefined}
        />
      </nav>

      <AskOrb variant="rail" />

      <nav className="nav-group" aria-label="Collections">
        <p className="nav-group-label">Collections</p>
        <NavItem {...navProps} page="progress" icon={<Trophy />} label="Progress" active={(c) => c === 'progress'} />
        <NavItem {...navProps} page="sources" icon={<Library />} label="Source Library" active={(c) => c === 'sources'} />
        <NavItem {...navProps} page="missions" icon={<Target />} label="Missions" active={(c) => c === 'missions'} />
        <NavItem {...navProps} page="plan" icon={<BookMarked />} label="Today's plan" active={(c) => c === 'plan'} />
      </nav>

      <div className="sidebar-foot">
        {guest && (
          <div className="swarm-mini">
            <small>Reading &amp; starter builds are free.</small>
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
