/**
 * Transhumans (Pablo Stanley, CC0) — punk sci-fi characters that replace the
 * Open Peeps cast on the landing page and in the profile-picture picker.
 * Artwork: transhumans.xyz (black-and-white line illustrations, square).
 * `base: 'trans:<id>'` + `crop {s,x,y}` on AvatarSpec drives the pfp crop:
 * scale + focal point, so learners frame the character exactly how they want.
 */
import { cx } from '../lib/format';
import { Pixel } from './Pixel';

const BASE = import.meta.env.BASE_URL || '/';

export type TransCrop = { s: number; x: number; y: number };
export const DEFAULT_CROP: TransCrop = { s: 1.35, x: 50, y: 16 };

export type TransMeta = { id: string; label: string; vibe: string; tone: string; emoji: string };

export const TRANSHUMANS: TransMeta[] = [
  { id: 'pacheco', label: 'Pacheco', vibe: 'the original', tone: '#ffd166', emoji: 'emoji-cool' },
  { id: 'pondering', label: 'Pondering', vibe: 'deep in thought', tone: '#8ec9ff', emoji: 'emoji-monocle' },
  { id: 'coffee', label: 'Coffee', vibe: 'fuelled by coffee', tone: '#ff9d87', emoji: 'emoji-joy' },
  { id: 'runner', label: 'Runner', vibe: 'always mid-sprint', tone: '#7fe3b1', emoji: 'emoji-stars' },
  { id: 'kiddo', label: 'Kiddo', vibe: 'small but mighty', tone: '#c4b5fd', emoji: 'emoji-heart-eyes' },
  { id: 'plants', label: 'Plants', vibe: 'photosynthesis mode', tone: '#b8e62e', emoji: 'emoji-blush' },
  { id: 'reflecting', label: 'Reflecting', vibe: 'professional mirror', tone: '#ffa4b8', emoji: 'emoji-smirk' },
  { id: 'groceries', label: 'Groceries', vibe: 'bag-carrying champion', tone: '#57b8ff', emoji: 'emoji-nerd' },
];

export function transById(id?: string | null): TransMeta | undefined {
  return TRANSHUMANS.find((t) => t.id === id);
}

export function transIdFromAvatar(base?: string | null): string | undefined {
  if (base?.startsWith('trans:')) {
    const id = base.slice(6);
    return transById(id) ? id : undefined;
  }
  return undefined;
}

export function TranshumanAvatar({
  id, size = 40, crop, emoji, className, label,
}: {
  id: string; size?: number; crop?: TransCrop; emoji?: string; className?: string; label?: string;
}) {
  const meta = transById(id);
  const c = crop || DEFAULT_CROP;
  const bg = meta?.tone || '#ffd166';
  return (
    <span
      className={cx('trans-avatar', className)}
      style={{ width: size, height: size, background: bg }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="trans-art" aria-hidden>
        <img
          src={`${BASE}transhumans/${id}.svg`}
          alt=""
          draggable={false}
          style={{ transform: `scale(${c.s})`, transformOrigin: `${c.x}% ${c.y}%`, objectPosition: `${c.x}% ${c.y}%` }}
        />
      </span>
      {emoji && meta && (
        <span className="trans-spark" aria-hidden><Pixel name={emoji} size={Math.round(size * 0.4)} /></span>
      )}
    </span>
  );
}

/** Full-figure sticker card for the landing hero (arch-top, colored ground). */
export function TranshumanFigure({
  id, width = 120, emoji, className, label,
}: {
  id: string; width?: number; emoji?: string; className?: string; label?: string;
}) {
  const meta = transById(id);
  const bg = meta?.tone || '#ffd166';
  return (
    <span
      className={cx('trans-figure', className)}
      style={{ width, background: bg }}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <img src={`${BASE}transhumans/${id}.svg`} alt="" draggable={false} />
      {emoji && <span className="trans-spark"><Pixel name={emoji} size={26} /></span>}
    </span>
  );
}
