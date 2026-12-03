/** Avatar menu: identity, quick links, theme mode and sign-out. */
import { ChevronDown, LogOut, Monitor, Moon, Sun, Trophy, User, Wrench } from 'lucide-react';
import { useApp } from '../store';
import { useTheme, type ThemeMode } from '../../lib/theme';
import { Menu, MenuItem } from '../../components/overlays';
import { Segmented } from '../../motion/primitives';
import { UserAvatar } from '../../components/UserAvatar';

const MODES = [
  { id: 'light', label: 'Light', icon: <Sun size={15} /> },
  { id: 'dark', label: 'Dark', icon: <Moon size={15} /> },
  { id: 'system', label: 'Auto', icon: <Monitor size={15} /> },
];

export function AvatarMenu() {
  const { user, navigate, signOut } = useApp();
  const { mode, setMode } = useTheme();
  if (!user) return null;
  return (
    <Menu
      trigger={({ toggle }) => (
        <button type="button" className="avatar-trigger" onClick={toggle} aria-label={`Account menu for ${user.name}`}>
          <UserAvatar avatar={user.avatar} size={34} />
          <b>{user.name}</b>
          <ChevronDown size={15} />
        </button>
      )}
    >
      <div className="menu-head">
        <b>{user.name}</b>
        <small>{user.handle ? `@${user.handle}` : 'Learner'}</small>
      </div>
      <MenuItem icon={<User />} onClick={() => navigate('profile')}>Profile</MenuItem>
      <MenuItem icon={<Trophy />} onClick={() => navigate('progress')}>Progress</MenuItem>
      <MenuItem icon={<Wrench />} onClick={() => navigate('mistakes')}>Mistake notebook</MenuItem>
      <div className="menu-sep" />
      <div className="menu-theme">
        <Segmented items={MODES} value={mode} onChange={(id) => setMode(id as ThemeMode)} label="Theme" />
      </div>
      <div className="menu-sep" />
      <MenuItem icon={<LogOut />} danger onClick={() => { void signOut(); }}>Sign out</MenuItem>
    </Menu>
  );
}
