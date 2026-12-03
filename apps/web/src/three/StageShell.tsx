/**
 * The stage's DOM: gradient sky, grain, poster and content. No three.js in
 * here, so it can render before (and without) the WebGL chunk.
 */
import type { RefObject } from 'react';
import { cx } from '../lib/format';
import type { SceneKey } from './scenes';

export type StageShellProps = {
  scene: SceneKey;
  /** Where the 3D composition sits inside the stage. */
  view?: 'full' | 'right';
  hostRef?: RefObject<HTMLDivElement | null>;
  live?: boolean;
  bare?: boolean;
  className?: string;
  children?: React.ReactNode;
};

export function StageShell({ scene, view = 'full', hostRef, live, bare, className, children }: StageShellProps) {
  return (
    <div className={cx('stage', bare && 'stage-bare', className)} data-scene={scene}>
      <div ref={hostRef} className={cx('stage-view', view === 'right' && 'right')} aria-hidden="true">
        <div className={cx('stage-poster', live && 'hidden')}>
          <i />
          <i />
          <i />
        </div>
      </div>
      {children}
    </div>
  );
}
