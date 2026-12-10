/** Active-Space pill (Part III): organizational context for Missions/Sources grouping. */
import { useEffect } from 'react';
import { Check, ChevronDown, FolderOpen, Plus } from 'lucide-react';
import { useApp } from '../store';
import { Menu, MenuItem } from '../../components/overlays';
import { cx } from '../../lib/format';

export function SpaceSwitcher() {
  const { spaces, activeSpaceId, setActiveSpace, refreshSpaces, navigate, guest } = useApp();
  useEffect(() => {
    if (guest) return;
    void refreshSpaces();
    // Once per mount; later refreshes go through create/archive/delete flows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest]);

  if (guest) return null;
  const active = spaces.find((s) => s.id === activeSpaceId) || null;
  const label = active ? active.title : 'No Space';

  const openNew = () => {
    try { sessionStorage.setItem('eduswarm.newSpace', '1'); } catch { /* private mode */ }
    navigate('spaces');
  };

  return (
    <Menu
      align="right"
      className="space-switcher-menu"
      trigger={({ toggle }) => (
        <button
          type="button"
          className="space-switcher"
          onClick={toggle}
          aria-label={`Active space: ${label}. Switch space`}
          title={active ? `Active space: ${label}` : 'No active space — choose or create one'}
        >
          <FolderOpen size={16} aria-hidden />
          <span className="space-switcher-label">{label}</span>
          <ChevronDown size={15} aria-hidden />
        </button>
      )}
    >
      <div className="menu-head">
        <b>Active Space</b>
        <small>This groups Missions and Sources. It does not change Discover.</small>
      </div>
      {spaces.length === 0 ? (
        <p className="menu-head"><small>No spaces yet. Create your first one to organize missions and sources around a goal.</small></p>
      ) : spaces.map((space) => (
        <MenuItem
          key={space.id}
          icon={space.id === activeSpaceId ? <Check size={15} aria-hidden /> : <FolderOpen size={15} aria-hidden />}
          className={cx(space.id === activeSpaceId && 'active')}
          onClick={() => setActiveSpace(space.id)}
        >
          <span className="space-menu-title">{space.title}</span>
          {space.status === 'archived' && <span className="pill">Archived</span>}
        </MenuItem>
      ))}
      <div className="menu-sep" aria-hidden />
      <MenuItem icon={<Plus size={15} aria-hidden />} onClick={openNew}>New Space</MenuItem>
      <MenuItem icon={<FolderOpen size={15} aria-hidden />} onClick={() => navigate('spaces')}>All Spaces</MenuItem>
    </Menu>
  );
}
