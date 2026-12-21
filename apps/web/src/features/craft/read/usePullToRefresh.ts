/** Pull-to-refresh for the Read stream (touch only).
 *
 *  Engages only at the very top of the page, ignores horizontal gestures (the
 *  tag/media strips), and reports spring resistance while pulling. Releasing
 *  past the threshold runs a silent cache revalidation.
 */
import { useEffect, useRef, useState } from 'react';

const THRESHOLD = 64;
const MAX_PULL = 120;

export function usePullToRefresh(onRefresh: () => Promise<void>, enabled: boolean) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  const start = useRef<{ x: number; y: number; tracking: boolean } | null>(null);
  const pullRef = useRef(0);
  pullRef.current = pull;
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  // Closing the surface mid-gesture must not strand a half-open indicator.
  useEffect(() => {
    if (enabled) return;
    pullRef.current = 0;
    setPull(0);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onStart = (event: TouchEvent) => {
      if (refreshingRef.current || window.scrollY > 0 || event.touches.length !== 1) { start.current = null; return; }
      const touch = event.touches[0];
      start.current = { x: touch.clientX, y: touch.clientY, tracking: true };
    };
    const onMove = (event: TouchEvent) => {
      const origin = start.current;
      if (!origin?.tracking || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - origin.x;
      const dy = touch.clientY - origin.y;
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) { origin.tracking = false; pullRef.current = 0; setPull(0); return; }
      if (dy <= 0 || window.scrollY > 0) {
        if (pullRef.current) { pullRef.current = 0; setPull(0); }
        return;
      }
      if (dy > 8) {
        event.preventDefault();
        // Spring resistance: fast at first, asymptotic near the cap. The ref
        // is written synchronously so touchend sees the last distance even
        // when React has not re-rendered yet.
        const next = Math.min(MAX_PULL, Math.round(Math.pow(dy, 0.82) * 2.6));
        pullRef.current = next;
        setPull(next);
      }
    };
    const onEnd = () => {
      const origin = start.current;
      start.current = null;
      if (!origin?.tracking) return;
      const distance = pullRef.current;
      pullRef.current = 0;
      setPull(0);
      if (distance < THRESHOLD) return;
      refreshingRef.current = true;
      setRefreshing(true);
      void refreshRef.current().finally(() => {
        refreshingRef.current = false;
        setRefreshing(false);
      });
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [enabled]);

  return { pull, refreshing, threshold: THRESHOLD };
}
