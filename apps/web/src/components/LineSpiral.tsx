/**
 * Line Spiral (React Bits pattern) with a Canvas2D fallback.
 * Primary path is the upstream WebGL2 shader component (LineSpiralGL);
 * where WebGL2 is unavailable (old devices, some headless browsers) a 2D
 * spiral tunnel with the same sunset palette keeps the hero alive.
 */
import React, { useEffect, useRef } from 'react';
import LineSpiralGL from './LineSpiralGL';

let gl2Cache: boolean | null = null;
export function supportsWebGL2(): boolean {
  if (gl2Cache !== null) return gl2Cache;
  try {
    gl2Cache = Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch { gl2Cache = false; }
  return gl2Cache;
}

function lerpColor(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function SpiralCanvas2D({ colors, lines = 7, speed = 0.75, opacity = 0.9, className }: {
  colors?: string[]; lines?: number; speed?: number; opacity?: number; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const palette = (colors && colors.length ? colors : ['#fff1cf', '#ffc46b', '#ee8a4b', '#b9a6ff']);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let alive = true;
    let visible = true;
    let w = 0; let h = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const pulses: Array<{ t: number }> = [];
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const io = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; if (visible) wake(); }, { threshold: 0.02 });
    io.observe(wrap);
    const draw = (now: number) => {
      if (!alive) return;
      raf = 0;
      if (!visible || document.hidden) return;
      const t = now / 1000;
      const cx = w / 2 + pointer.x * 26;
      const cy = h / 2 + pointer.y * 20;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.lineCap = 'round';
      const maxR = Math.hypot(w, h) * 0.72;
      const rot = t * 0.22 * speed;
      for (let arm = 0; arm < lines; arm++) {
        const phase = (arm / lines) * Math.PI * 2 + rot;
        let prevX = cx + Math.cos(phase) * 6;
        let prevY = cy + Math.sin(phase) * 6;
        const steps = 90;
        for (let s = 1; s <= steps; s++) {
          const k = s / steps;
          const r = 6 * Math.pow(maxR / 6, k);
          const ang = phase + k * 5.2 + t * 0.05;
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r;
          const ct = (k * 1.4 + t * 0.03 + arm * 0.07) % 1;
          const seg = Math.floor(ct * (palette.length - 1));
          const frac = ct * (palette.length - 1) - seg;
          ctx.strokeStyle = lerpColor(palette[seg], palette[Math.min(seg + 1, palette.length - 1)], frac);
          ctx.globalAlpha = opacity * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5) * (1 - k * 0.35);
          ctx.lineWidth = 0.6 + k * 2.4;
          ctx.shadowBlur = 10 * k;
          ctx.shadowColor = palette[seg];
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.stroke();
          prevX = x; prevY = y;
        }
      }
      // click pulses: expanding rings from the centre
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += 0.016;
        const pr = p.t * 320;
        if (pr > maxR * 1.2) { pulses.splice(i, 1); continue; }
        ctx.globalAlpha = opacity * Math.max(0, 1 - p.t / 1.6) * 0.7;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(cx, cy, pr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    const wake = () => { if (!raf && alive) raf = requestAnimationFrame(draw); };
    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      pointer.ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest?.('a, button, input, textarea, select, label, [role="button"]')) return;
      pulses.push({ t: 0 });
      if (pulses.length > 3) pulses.shift();
      wake();
    };
    if (reduced) draw(0);
    else raf = requestAnimationFrame(draw);
    window.addEventListener('pointermove', onMove, { passive: true });
    wrap.addEventListener('pointerdown', onDown);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerdown', onDown);
    };
  }, [colors, lines, speed, opacity]);
  return (
    <div ref={wrapRef} className={`line-spiral-container ${className || ''}`}>
      <canvas ref={ref} className="line-spiral-canvas" aria-hidden="true" />
    </div>
  );
}

export default function LineSpiral(props: React.ComponentProps<typeof LineSpiralGL>) {
  const [gl2, setGl2] = React.useState<boolean | null>(null);
  React.useEffect(() => { setGl2(supportsWebGL2()); }, []);
  if (gl2 === null) return null;
  if (!gl2) {
    return <SpiralCanvas2D colors={props.colors} lines={props.lines} speed={props.speed} opacity={props.opacity} />;
  }
  return <LineSpiralGL {...props} />;
}
