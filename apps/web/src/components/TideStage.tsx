/**
 * <TideStage> — every 5.0 hero is the same ocean in a different state.
 * Code-rendered only: a CSS sea-light poster underneath, the lazy WebGL
 * TideSurface fading in on its first frame (mounts only near viewport).
 * `canvas={false}` renders the poster alone — used where a second live
 * canvas on the same screen would waste GPU (embedded sub-heroes).
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { cx } from '../lib/format';
import type { TideVariant } from '../three/TideSurface';

const TideSurface = lazy(() => import('../three/TideSurface').then((m) => ({ default: m.TideSurface })));

export type { TideVariant };

export function TideStage({
  variant, amplitude, canvas = true, className, children,
}: {
  variant: TideVariant;
  amplitude?: number;
  canvas?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canvas) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNear(true);
    }, { rootMargin: '240px' });
    io.observe(el);
    return () => io.disconnect();
  }, [canvas]);

  return (
    <div ref={ref} className={cx('tide-hero', className)} data-variant={variant}>
      {canvas && near && (
        <Suspense fallback={null}>
          <TideSurface variant={variant} amplitude={amplitude} />
        </Suspense>
      )}
      <div className="tide-hero-scrim" aria-hidden="true" />
      <div className="tide-hero-content">{children}</div>
    </div>
  );
}
