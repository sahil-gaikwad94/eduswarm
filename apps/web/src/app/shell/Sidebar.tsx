/** Desktop sidebar: brand, universe switcher, navigation and the team card. */
import { motion } from 'framer-motion';
import {
  BookOpen, ChevronDown, FileText, GraduationCap, Home, Layers, MessagesSquare, NotebookPen, Search, Send, ShieldCheck,
  Target, Trophy, User, Wrench, Zap, CheckCircle2,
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

function NavItem({ page, icon, label, badge, active }: {
  page: Page; icon: React.ReactNode; label: string; badge?: number; active: (current: Page) => boolean;
}) {
  const { page: current, navigate } = useApp();
  const isActive = active(current);
  return (
    <button type="button" className={cx('nav-item', isActive && 'active')} onClick={() => navigate(page)} aria-current={isActive ? 'page' : undefined}>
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
        <button type="button" className="universe-switcher" onClick={toggle}>
          <span className="sr-only">Switch learning universe: </span>
          <span className="universe-switcher-top">
            <span className="universe-orb">{universe.glyph}</span>
            <span className="grow">
              <b>{universe.short}</b>
              <small>{topics.length} topics · {completed.size} done</small>
            </span>
            <ChevronDown size={16} />
          </span>
          <Bar value={topics.length ? completed.size / topics.length : 0} label="Universe progress" />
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
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <button type="button" className="brand-button" onClick={() => navigate('dashboard')} aria-label="eduSwarm home">
        <Brand />
      </button>

      <UniverseSwitcher />

      <nav className="nav-group" aria-label="Study">
        <p className="nav-group-label">Study</p>
        <NavItem page="dashboard" icon={<Home />} label="Home" active={(current) => current === 'dashboard'} />
        <NavItem page="plan" icon={<Target />} label="Mission" active={(current) => current === 'plan'} />
        {selected && <NavItem page="lesson" icon={<BookOpen />} label="Current lesson" active={(current) => current === 'lesson'} />}
      </nav>

      <nav className="nav-group" aria-label="Practice">
        <p className="nav-group-label">Practice</p>
        <NavItem page="practice" icon={<Zap />} label="Practice" active={(current) => current === 'practice' || current === 'kit-practice'} />
        <NavItem page="flashcards" icon={<Layers />} label="Flashcards" badge={dashboard?.dueReviews} active={(current) => current === 'flashcards'} />
        <NavItem page="mistakes" icon={<Wrench />} label="Mistakes" badge={dashboard?.mistakes} active={(current) => current === 'mistakes'} />
      </nav>

      <nav className="nav-group" aria-label="Explore">
        <p className="nav-group-label">Explore</p>
        <NavItem page="library" icon={<NotebookPen />} label="Reading" active={(current) => current === 'library'} />
        <NavItem page="discussions" icon={<MessagesSquare />} label="Discuss" active={(current) => current === 'discussions'} />
      </nav>

      <nav className="nav-group" aria-label="You">
        <p className="nav-group-label">You</p>
        <NavItem page="progress" icon={<Trophy />} label="Progress" active={(current) => current === 'progress'} />
        <NavItem page="profile" icon={<User />} label="Profile" active={(current) => current === 'profile'} />
      </nav>

      <div className="sidebar-foot">
        {guest ? (
          <div className="swarm-mini">
            <b>Reading is free</b>
            <small>Sign in to save progress, streaks and mistake repairs.</small>
            <Button variant="lime" size="sm" onClick={signIn}>Sign in</Button>
          </div>
        ) : (
          <div className="swarm-mini">
            <div className="swarm-dots" aria-hidden>
              {TEAM.map((agent) => <i key={agent.id} title={agent.name}>{agent.icon}</i>)}
            </div>
            <b>Your team is ready</b>
            <small>Six agents research, write, practise and fact-check every kit.</small>
          </div>
        )}
        <span className="sr-only">Current page: {page}</span>
      </div>
    </aside>
  );
}
