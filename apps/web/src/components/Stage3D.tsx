/**
 * Lazy 3D stage. three.js lives in its own chunk and never enters the main
 * bundle; until it arrives (and if WebGL is missing) the CSS poster stands in.
 */
import { Suspense, lazy } from 'react';
import type { StageProps } from '../three/Stage';
import { StageShell } from '../three/StageShell';

const LazyStage = lazy(() => import('../three/Stage'));

export type { StageProps };

export function Stage3D(props: StageProps) {
  return (
    <Suspense fallback={<StageShell {...props} />}>
      <LazyStage {...props} />
    </Suspense>
  );
}
