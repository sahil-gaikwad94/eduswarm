/**
 * Open Peep, dressed for the desk.
 *
 * Source art: Open Peeps by Pablo Stanley (CC0 — free for any use). We never
 * ship the raw black-and-white figures: each peep sits on a colored paper
 * blob/arch, wears a washi-tape strip, and can carry a Pix pixel sticker, so
 * the cast feels like stickers slapped on a notebook instead of stock art.
 */
import { cx } from '../lib/format';
import { Pixel } from './Pixel';

const BASE = import.meta.env.BASE_URL || '/';

export type PeepMeta = { id: string; label: string; vibe: string; tone: string; emoji: string };

export const PEEPS: PeepMeta[] = [
  { id: 'mix-1', label: 'Bow', vibe: 'points up, asks why', tone: '#ffd166', emoji: 'emoji-stars' },
  { id: 'mix-2', label: 'Curly', vibe: 'arms crossed, unimpressed', tone: '#8ec9ff', emoji: 'emoji-smirk' },
  { id: 'mix-4', label: 'Dots', vibe: 'polka-dot energy', tone: '#ffa4b8', emoji: 'emoji-heart-eyes' },
  { id: 'mix-5', label: 'Beard', vibe: 'hat on, thinking hard', tone: '#7fe3b1', emoji: 'emoji-nerd' },
  { id: 'mix-6', label: 'Hug', vibe: 'sitting, knees up, listening', tone: '#c4b5fd', emoji: 'emoji-blush' },
  { id: 'mix-7', label: 'Mohawk', vibe: 'prosthetic leg, zero chill', tone: '#ff9d87', emoji: 'emoji-cool' },
];

export function peepById(id?: string | null): PeepMeta | undefined {
  return PEEPS.find((p) => p.id === id);
}

/** Avatar-spec bridge: `base: 'peep:<id>'` renders the peep bust. */
export function peepIdFromAvatar(base?: string | null): string | undefined {
  if (base?.startsWith('peep:')) {
    const id = base.slice(5);
    return peepById(id) ? id : undefined;
  }
  return undefined;
}

export function Peep({
  id,
  size = 120,
  tone,
  emoji,
  variant = 'figure',
  tape = true,
  className,
  label,
}: {
  id: string;
  size?: number;
  tone?: string;
  emoji?: string;
  variant?: 'figure' | 'bust' | 'badge';
  tape?: boolean;
  className?: string;
  label?: string;
}) {
  const meta = peepById(id);
  const bg = tone || meta?.tone || '#ffd166';
  const pix = emoji || meta?.emoji;
  const src = `${BASE}peeps/${id}.svg`;
  if (variant === 'badge') {
    return (
      <span className={cx('peep peep-badge', className)} style={{ width: size, height: size, background: bg }} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
        <img src={src} alt="" draggable={false} />
        {pix && <span className="peep-spark"><Pixel name={pix} size={Math.round(size * 0.42)} animated={false} /></span>}
      </span>
    );
  }
  return (
    <span
      className={cx('peep', `peep-${variant}`, className)}
      style={{ width: size, background: bg }}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {tape && <span className="peep-tape" aria-hidden />}
      <span className="peep-art" aria-hidden>
        <img src={src} alt="" draggable={false} />
      </span>
      {pix && <span className="peep-spark"><Pixel name={pix} size={26} animated={false} /></span>}
    </span>
  );
}

/** Wide cast photo for landing/onboarding walls. */
export function PeepScene({ className }: { className?: string }) {
  return (
    <span className={cx('peep-scene', className)} aria-hidden>
      <img src={`${BASE}peeps/trio-walk.svg`} alt="" draggable={false} />
    </span>
  );
}
