/**
 * <ArtStage> — the header surface every page shares.
 *
 * The header of a page is a picture, not a colour: a wide matte-3D render
 * (public/art/bg-*.webp) fills the card edge to edge, and a paper-coloured
 * scrim fades it out under the copy so type never sits on texture. The pastel
 * gradient stays underneath as the paint before the image decodes (and the
 * only thing that shows if an image ever fails to load).
 *
 * No WebGL, no runtime cost: a page header is one image and one gradient.
 */
import { cx } from '../lib/format';

export type ArtKey =
  | 'camp' | 'quest' | 'arena' | 'boss' | 'loot' | 'rematch'
  | 'journey' | 'medal' | 'books' | 'campfire'
  | 'welcome' | 'trail' | 'win' | 'retreat'
  | 'tidewater' | 'grove' | 'dusk';

/** Which rendered backdrop stands behind each page. */
const BG: Record<ArtKey, string> = {
  camp: 'bg-camp',
  quest: 'bg-quest',
  arena: 'bg-arena',
  boss: 'bg-boss',
  loot: 'bg-loot',
  rematch: 'bg-arena',
  journey: 'bg-journey',
  medal: 'bg-medal',
  books: 'bg-books',
  campfire: 'bg-campfire',
  welcome: 'bg-camp',
  trail: 'bg-quest',
  win: 'bg-win',
  retreat: 'bg-boss',
  tidewater: 'bg-books',
  grove: 'bg-camp',
  dusk: 'bg-campfire',
};

const base = import.meta.env.BASE_URL;

/** The backdrop file for a page, for surfaces that draw their own header. */
export function artSrc(key: ArtKey): string {
  return `${base}art/${BG[key]}.webp`;
}

export type ArtStageProps = {
  art: ArtKey;
  /** 'right' keeps the left half of the card for copy; 'full' centres it. */
  view?: 'full' | 'right';
  /** Which side the copy sits on — decides where the paper fade goes. */
  scrim?: 'left' | 'bottom' | 'top';
  className?: string;
  children?: React.ReactNode;
};

export function ArtStage({ art, view = 'full', scrim, className, children }: ArtStageProps) {
  const fade = scrim || (view === 'right' ? 'left' : 'bottom');
  return (
    <div className={cx('stage', className)} data-art={art} data-view={view} data-scrim={fade}>
      <div className="stage-bg" style={{ backgroundImage: `url("${artSrc(art)}")` }} aria-hidden="true" />
      {children}
    </div>
  );
}
