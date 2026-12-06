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
        <button type="button" className="avatar-trigger" onClick={toggle}>
          <UserAvatar avatar={user.avatar} name={user.name} size={34} />
          <b>{user.name}</b>
          <span className="sr-only">Account menu</span>
          <ChevronDown size={15} />
        </button>
      )}
    >
      <div className="menu-head">
        <b>{user.name}</b>
        <small>{user.handle ? `@${user.handle}` : 'Hero'}</small>
      </div>
      <MenuItem icon={<User />} onClick={() => navigate('profile')}>Hero</MenuItem>
      <MenuItem icon={<Trophy />} onClick={() => navigate('progress')}>Journey</MenuItem>
      <MenuItem icon={<Wrench />} onClick={() => navigate('mistakes')}>Rematches</MenuItem>
      <div className="menu-sep" />
      <div className="menu-theme">
        <Segmented items={MODES} value={mode} onChange={(id) => setMode(id as ThemeMode)} label="Theme" />
      </div>
      <div className="menu-sep" />
      <MenuItem icon={<LogOut />} danger onClick={() => { void signOut(); }}>Sign out</MenuItem>
    </Menu>
  );
}
