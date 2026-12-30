/**
 * Gradient ASCII (React Bits pattern) with a Canvas2D fallback.
 * Primary path is the upstream WebGL2 component (GradientAsciiGL); where
 * WebGL2 is unavailable a 2D glyph field with the same sunset palette and
 * cursor scramble keeps the onboarding stage alive.
 */
import React, { useEffect, useRef } from 'react';
import GradientAsciiGL from './GradientAsciiGL';
import { supportsWebGL2 } from './LineSpiral';

function lerpColor(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const CHARS = ' .:-=+*#%@';

function AsciiCanvas2D({ colors, cellSize = 16, glyphOpacity = 0.8, speed = 0.8, gradientOpacity = 0.85 }: {
  colors?: string[]; cellSize?: number; glyphOpacity?: number; speed?: number; gradientOpacity?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const palette = (colors && colors.length ? colors : ['#ffe9b8', '#f6ad6b', '#ee8a4b', '#b9a6ff']);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let alive = true;
    let visible = true;
    let w = 0; let h = 0;
    const pointer = { x: -9999, y: -9999 };
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${cellSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; if (visible) wake(); }, { threshold: 0.02 });
    io.observe(wrap);
    const draw = (now: number) => {
      if (!alive) return;
      raf = 0;
      if (!visible || document.hidden) return;
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / cellSize) + 1;
      const rows = Math.ceil(h / cellSize) + 1;
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const x = gx * cellSize + cellSize / 2;
          const y = gy * cellSize + cellSize / 2;
          const dx = x - w / 2;
          const dy = y - h / 2;
          const pinch = 1 / (1 + Math.hypot(dx, dy) / (Math.min(w, h) * 0.9));
          let v = 0.5 + 0.5 * Math.sin(x * 0.014 + t * speed + Math.sin(y * 0.011 - t * 0.6 * speed) * 1.6);
          v = 0.25 + 0.75 * v * (0.45 + 0.55 * pinch);
          if (v < 0.14) continue;
          const distM = Math.hypot(x - pointer.x, y - pointer.y);
          const scramble = distM < 90;
          const ch = scramble && Math.random() > 0.4
            ? CHARS[Math.floor(Math.random() * CHARS.length)]
            : CHARS[Math.min(CHARS.length - 1, Math.floor(v * CHARS.length))];
          if (ch === ' ') continue;
          const seg = Math.min(palette.length - 2, Math.floor(v * (palette.length - 1)));
          ctx.fillStyle = lerpColor(palette[Math.max(0, seg)], palette[Math.min(palette.length - 1, seg + 1)], v * (palette.length - 1) - seg);
          ctx.globalAlpha = glyphOpacity * gradientOpacity * Math.min(1, v * 1.6);
          ctx.fillText(ch, x, y);
        }
      }
      ctx.globalAlpha = 1;
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    const wake = () => { if (!raf && alive) raf = requestAnimationFrame(draw); };
    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      wake();
    };
    if (reduced) draw(0);
    else raf = requestAnimationFrame(draw);
    window.addEventListener('pointermove', onMove, { passive: true });
    const onVis = () => { if (!document.hidden) wake(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [colors, cellSize, glyphOpacity, speed, gradientOpacity]);
  return (
    <div ref={wrapRef} className="gradient-ascii-container">
      <canvas ref={ref} className="gradient-ascii-canvas" aria-hidden="true" />
    </div>
  );
}

export default function GradientAscii(props: React.ComponentProps<typeof GradientAsciiGL>) {
  const [gl2, setGl2] = React.useState<boolean | null>(null);
  React.useEffect(() => { setGl2(supportsWebGL2()); }, []);
  if (gl2 === null) return null;
  if (!gl2) {
    return (
      <AsciiCanvas2D
        colors={props.colors}
        cellSize={props.cellSize}
        glyphOpacity={props.glyphOpacity}
        speed={props.speed}
        gradientOpacity={props.gradientOpacity}
      />
    );
  }
  return <GradientAsciiGL {...props} />;
}
