/**
 * <ArtStage> — the hero surface: one dusty gradient card, one rendered 3D
 * prop, giant type.
 *
 * The props are pre-rendered stills (public/art/*.webp), matted by
 * scripts/art-matte.py: the studio backdrop is removed and its contact shadow
 * kept as translucent black, so the prop sits *in* the gradient card rather
 * than on a white box. One render (quest) has shadows tinted by the prop
 * itself; it keeps its white backdrop and is blended with multiply instead.
 * No WebGL, no runtime cost: a hero is one image.
 */
import { cx } from '../lib/format';

export type ArtKey =
  | 'camp' | 'quest' | 'arena' | 'boss' | 'loot' | 'rematch'
  | 'journey' | 'medal' | 'books' | 'campfire'
  | 'welcome' | 'trail' | 'win' | 'retreat'
  | 'tidewater' | 'grove' | 'dusk';

type Art = { src: string; width: number; height: number };

const base = import.meta.env.BASE_URL;

const ART: Record<ArtKey, Art> = {
  camp: { src: `${base}art/camp.webp`, width: 952, height: 569 },
  quest: { src: `${base}art/quest.webp`, width: 1305, height: 768 },
  arena: { src: `${base}art/arena.webp`, width: 532, height: 559 },
  boss: { src: `${base}art/boss.webp`, width: 549, height: 538 },
  loot: { src: `${base}art/loot.webp`, width: 685, height: 657 },
  rematch: { src: `${base}art/rematch.webp`, width: 496, height: 613 },
  journey: { src: `${base}art/journey.webp`, width: 653, height: 618 },
  medal: { src: `${base}art/medal.webp`, width: 528, height: 656 },
  books: { src: `${base}art/books.webp`, width: 798, height: 598 },
  campfire: { src: `${base}art/campfire.webp`, width: 552, height: 466 },
  // Dedicated renders for these are still to come; the nearest prop stands in.
  welcome: { src: `${base}art/campfire.webp`, width: 552, height: 466 },
  trail: { src: `${base}art/quest.webp`, width: 1305, height: 768 },
  win: { src: `${base}art/medal.webp`, width: 528, height: 656 },
  retreat: { src: `${base}art/rematch.webp`, width: 496, height: 613 },
  tidewater: { src: `${base}art/arena.webp`, width: 532, height: 559 },
  grove: { src: `${base}art/books.webp`, width: 798, height: 598 },
  dusk: { src: `${base}art/journey.webp`, width: 653, height: 618 },
};

/** Props matted from a render whose shadows were tinted by the prop itself. */
const MULTIPLY: Partial<Record<ArtKey, boolean>> = { quest: true, trail: true };

export type ArtStageProps = {
  art: ArtKey;
  /** 'right' keeps the left half of the card for copy; 'full' centres the prop. */
  view?: 'full' | 'right';
  className?: string;
  children?: React.ReactNode;
};

export function ArtStage({ art, view = 'full', className, children }: ArtStageProps) {
  const { src, width, height } = ART[art];
  return (
    <div className={cx('stage', className)} data-art={art}>
      <div className={cx('stage-view', view === 'right' && 'right')} aria-hidden="true">
        <img
          className={cx('stage-art', MULTIPLY[art] && 'multiply')}
          src={src}
          width={width}
          height={height}
          alt=""
          decoding="async"
        />
      </div>
      {children}
    </div>
  );
}
