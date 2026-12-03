/** The learner's Doddly avatar. */
import { cx } from '../lib/format';
import { AvatarFace, avatarColorById } from './Mascot';
import type { AvatarSpec } from '../app/types';

export function UserAvatar({ avatar, size = 34, className }: { avatar?: AvatarSpec; size?: number; className?: string }) {
  const color = avatarColorById(avatar?.color);
  return (
    <span
      className={cx('user-avatar', className)}
      style={{ width: size, height: size, background: `color-mix(in srgb, ${color.fill} 16%, var(--surface-3))` }}
      aria-hidden
    >
      <AvatarFace color={color.id} accessory={avatar?.accessory || 'none'} size={size * 0.86} />
    </span>
  );
}
