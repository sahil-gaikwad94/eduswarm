/**
 * <Stage> — the vivid hero surface. CSS paints the sky, grain and poster
 * immediately; the shared WebGL canvas fades in over the poster as soon as
 * its first frame is drawn. Without WebGL the poster simply stays.
 *
 * The canvas is decorative: it is aria-hidden and never takes pointer events,
 * so every interaction has a DOM equivalent. The engine hands the one canvas
 * to whichever mounted stage is most on screen; this component only has to
 * notice when the canvas arrives in (or leaves) its own host.
 */
import { useEffect, useRef, useState } from 'react';
import { stageEngine } from './engine';
import { StageShell, type StageShellProps } from './StageShell';

export type StageProps = Omit<StageShellProps, 'hostRef' | 'live'> & {
  /** Hex colour for the scene's accent objects and rim light. Defaults to --accent. */
  accent?: string;
};

function resolveAccent(host: HTMLElement, accent?: string): string {
  if (accent) return accent;
  // A stage inside a [data-universe] preview shows that universe's accent.
  const scope = host.closest('[data-universe]') || document.documentElement;
  const value = getComputedStyle(scope).getPropertyValue('--accent').trim();
  return value || '#2b6a90';
}

export default function Stage({ scene, accent, ...shell }: StageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const engine = stageEngine();
    let resize: ResizeObserver | undefined;
    let canvas: MutationObserver | undefined;
    let mounted = false;

    // Building a scene (geometry, materials, shader compiles) is one long task.
    // Doing it while the page is still fading in stalls that fade, so the poster
    // holds the stage until the browser has a quiet moment.
    const build = () => {
      mounted = engine.mount(host, scene, resolveAccent(host, accent), () => setLive(true));
      if (!mounted) return;
      resize = new ResizeObserver(() => engine.resize());
      resize.observe(host);
      // Another stage claimed the shared canvas: fall back to the poster.
      canvas = new MutationObserver(() => { if (!host.querySelector('canvas')) setLive(false); });
      canvas.observe(host, { childList: true });
    };
    const idle = typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(build, { timeout: 600 })
      : window.setTimeout(build, 400);

    return () => {
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle as number);
      else window.clearTimeout(idle as number);
      resize?.disconnect();
      canvas?.disconnect();
      if (mounted) engine.unmount(host);
    };
  }, [scene, accent]);

  return <StageShell scene={scene} hostRef={hostRef} live={live} {...shell} />;
}
