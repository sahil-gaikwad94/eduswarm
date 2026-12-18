/**
 * <ArtStage> — the header surface every page shares.
 *
 * The header of a page is flat paper (6.0 finalised): no photo backdrops.
 * `art`/`view`/`scrim` props are kept for call-site compatibility; the stage
 * renders bare type on the page ground via `.stage-flat`.
 */
import { cx } from '../lib/format';

export type ArtKey =
  | 'camp' | 'quest' | 'arena' | 'boss' | 'loot' | 'rematch'
  | 'journey' | 'medal' | 'books'
  | 'welcome' | 'trail' | 'win' | 'retreat'
  | 'tidewater' | 'grove' | 'dusk';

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
    <div className={cx('stage', 'stage-flat', className)} data-art={art} data-view={view} data-scrim={fade}>
      {children}
    </div>
  );
}
