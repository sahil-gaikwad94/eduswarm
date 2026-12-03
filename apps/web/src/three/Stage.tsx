/**
 * <Stage> — the vivid hero surface. CSS paints the sky, grain and poster
 * immediately; the shared WebGL canvas fades in over the poster as soon as
 * its first frame is drawn. Without WebGL the poster simply stays.
 *
 * The canvas is decorative: it is aria-hidden and never takes pointer events,
 * so every interaction has a DOM equivalent.
 */
import { useEffect, useRef, useState } from 'react';
import { stageEngine } from './engine';
import { StageShell, type StageShellProps } from './StageShell';

export type StageProps = Omit<StageShellProps, 'hostRef' | 'live'> & {
  /** Hex colour for the scene's accent objects and rim light. Defaults to --accent. */
  accent?: string;
};

function resolveAccent(accent?: string): string {
  if (accent) return accent;
  const value = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  return value || '#2563ff';
}

export default function Stage({ scene, accent, ...shell }: StageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const engine = stageEngine();
    const mounted = engine.mount(host, scene, resolveAccent(accent), () => setLive(true));
    if (!mounted) return undefined;

    const resize = new ResizeObserver(() => engine.resize());
    resize.observe(host);
    const visible = new IntersectionObserver(([entry]) => engine.setVisible(entry.isIntersecting), { threshold: 0.01 });
    visible.observe(host);
    // Another stage can claim the single shared canvas; fall back to the poster.
    const canvas = new MutationObserver(() => { if (!host.querySelector('canvas')) setLive(false); });
    canvas.observe(host, { childList: true });

    return () => {
      resize.disconnect();
      visible.disconnect();
      canvas.disconnect();
      engine.unmount(host);
    };
  }, [scene, accent]);

  return <StageShell scene={scene} hostRef={hostRef} live={live} {...shell} />;
}
