/** Desktop rail: brand, world switcher, navigation and the party card.
 *  Nav merge (2026-12-09): ONE visible "Arena" entry stands for the former
 *  Agora + Quest(plan) + practice(kit-practice) destinations. It navigates to
 *  'agora' today (merged Arena page: Challenges/Quests/Community). Underlying
 *  pages stay reachable (palette commands, in-page links, deep links) and the
 *  entry stays highlighted on all of them. Collapsible to icon-only, persisted. */
import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen, ChevronDown, ChevronsLeft, ChevronsRight, Compass, FileText, FolderOpen, GraduationCap, Home, Layers, Library, Search, Send, ShieldCheck,
  Sparkles, Target, Trophy, User, Wrench, Zap, CheckCircle2,
} from 'lucide-react';
import { useApp } from '../store';
import type { Page } from '../types';
import { UNIVERSES, universeById } from '../../lib/theme';
import { cx } from '../../lib/format';
import { SPRING, Bar } from '../../motion/primitives';
import { Brand } from '../../components/Brand';
import { Menu, MenuItem } from '../../components/overlays';
import { Button } from '../../components/primitives';

const TEAM = [
  { id: 'dean', name: 'Dean', icon: <GraduationCap /> },
  { id: 'researcher', name: 'Researcher', icon: <Search /> },
  { id: 'notes', name: 'Notes', icon: <FileText /> },
  { id: 'practice', name: 'Practice', icon: <CheckCircle2 /> },
  { id: 'checker', name: 'Fact-checker', icon: <ShieldCheck /> },
  { id: 'publisher', name: 'Publisher', icon: <Send /> },
];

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
        <button type="button" className="universe-switcher" onClick={toggle} aria-label={`Switch universe, current: ${universe.title}`}>
          <span className="sr-only">Switch world: </span>
          <span className="universe-switcher-top">
            <span className="universe-orb">{universe.glyph}</span>
            <span className="grow">
              <b>{universe.short}</b>
              <small>{topics.length} places · {completed.size} lit</small>
            </span>
            <ChevronDown size={16} />
          </span>
          <Bar value={topics.length ? completed.size / topics.length : 0} label="World progress" />
        </button>
      )}
    >
      <div className="menu-head">
        <b>Switch universe</b>
        <small>Progress is kept per universe.</small>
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
  const { page, selected, dashboard, guest, signIn, navigate } = useApp();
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

  return (
    <aside className={cx('sidebar', collapsed && 'collapsed')} aria-label="Primary navigation">
      <button type="button" className="brand-button" onClick={() => navigate('dashboard')} aria-label="eduSwarm home" title="Home">
        <Brand />
      </button>

      <UniverseSwitcher />

      <nav className="nav-group" aria-label="Overview">
        <p className="nav-group-label">Overview</p>
        <NavItem page="dashboard" icon={<Home />} label="Home" active={(current) => current === 'dashboard'} />
        {selected && <NavItem page="lesson" icon={<BookOpen />} label="Current lesson" active={(current) => current === 'lesson'} />}
      </nav>

      <nav className="nav-group" aria-label="Practice">
        <p className="nav-group-label">Practice</p>
        {/* Merged Arena: single entry for Agora + Quest/plan + practice. */}
        <NavItem
          page="agora"
          icon={<Zap />}
          label="Arena"
          active={(current) => ['agora', 'practice', 'kit-practice', 'plan'].includes(current)}
        />
        <NavItem page="flashcards" icon={<Layers />} label="Flashcards" badge={dashboard?.dueReviews} active={(current) => current === 'flashcards'} />
        <NavItem page="mistakes" icon={<Wrench />} label="Mistakes" badge={dashboard?.mistakes} active={(current) => current === 'mistakes'} />
      </nav>

      <nav className="nav-group" aria-label="Library">
        <p className="nav-group-label">Library</p>
        <NavItem page="sources" icon={<Library />} label="Source Library" active={(current) => current === 'sources'} />
        <NavItem page="discover" icon={<Compass />} label="Discover" active={(current) => current === 'discover' || current === 'library'} />
        <NavItem page="spaces" icon={<FolderOpen />} label="Spaces" active={(current) => current === 'spaces'} />
        <NavItem page="missions" icon={<Target />} label="Missions" active={(current) => current === 'missions'} />
      </nav>

      <nav className="nav-group" aria-label="You">
        <p className="nav-group-label">You</p>
        <NavItem page="chat" icon={<Sparkles />} label="Ask the Dean" active={(current) => current === 'chat'} />
        <NavItem page="progress" icon={<Trophy />} label="Progress" active={(current) => current === 'progress'} />
        <NavItem page="profile" icon={<User />} label="Profile" active={(current) => current === 'profile'} />
      </nav>

      <div className="sidebar-foot">
        {guest ? (
          <div className="swarm-mini">
            <b>Reading is free</b>
            <small>Sign in to save your map, streak and rematches.</small>
            <Button size="sm" onClick={signIn}>Sign in</Button>
          </div>
        ) : (
          <div className="swarm-mini">
            <div className="swarm-dots" aria-hidden>
              {TEAM.map((agent) => <i key={agent.id} title={agent.name}>{agent.icon}</i>)}
            </div>
            <b>Your party is ready</b>
            <small>Six companions scout, write, drill and fact-check every place.</small>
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
        <span className="sr-only">Current page: {page}</span>
      </div>
    </aside>
  );
}
