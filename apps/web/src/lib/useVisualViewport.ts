/**
 * Visual-viewport tracking (item 16): publishes --vvh (visual height) and
 * --vv-bottom (layout-viewport pixels hidden behind the visual viewport,
 * i.e. the on-screen keyboard overlap) as CSS vars on <html> so drawers,
 * composers and selection bars can size/offset against the VISIBLE area
 * instead of the layout viewport the keyboard covers.
 */
import { useEffect } from 'react';

export function useVisualViewport(): void {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    if (!vv) {
      root.style.setProperty('--vvh', '100dvh');
      root.style.setProperty('--vv-bottom', '0px');
      return undefined;
    }
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
        const hidden = Math.max(0, window.innerHeight - (vv.offsetTop + vv.height));
        root.style.setProperty('--vv-bottom', `${Math.round(hidden)}px`);
      });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      root.style.removeProperty('--vvh');
      root.style.removeProperty('--vv-bottom');
    };
  }, []);
}
