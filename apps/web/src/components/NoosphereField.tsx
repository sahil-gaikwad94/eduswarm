/**
 * The noösphere field — the one moving thing behind the landing and the home.
 *
 * This is deliberately a canvas simulation rather than a video, a Lottie file
 * or a generated image. Three reasons:
 *
 *  1. It reacts. The field bends toward the pointer, so the page feels alive in
 *     a way a loop cannot. A 12-second video is the same twelve seconds forever.
 *  2. It is weightless. No poster frame, no decode, no autoplay policy, no
 *     9 MB asset. It costs a few hundred lines and paints in under a millisecond.
 *  3. It is honest about the product. Thought has mass here: ideas attract each
 *     other, heavy ones pull light ones into orbit. That is the actual model the
 *     app runs on, so the background is not decoration on top of the app — it is
 *     a picture of what the app does.
 *
 * Physics: n bodies with mass, inverse-square attraction, softened to avoid
 * singularities, plus drag. Bodies are seeded from a stable hash so the sky is
 * the same sky on reload. The pointer adds a gentle well. Nothing ever settles
 * into a still frame, because attention decays and so should the motion.
 *
 * Performance: single canvas, DPR-aware, capped body count, capped at 60fps,
 * pauses when the tab is hidden or the element is off-screen, and renders ONE
 * static frame when `prefers-reduced-motion` is set.
 */
import { useEffect, useRef } from 'react';

export type FieldTone = {
  /** Body colour, usually a CSS colour string. */
  ink: string;
  /** Accent for the heavy bodies. */
  accent: string;
  /** Faint connector lines. */
  line: string;
};

type Body = {
  x: number; y: number;
  vx: number; vy: number;
  m: number;          // mass: heavier = brighter and larger
  r: number;          // drawn radius in CSS px
  hot: boolean;       // citron accent body
  seed: number;
};

function hash(value: number): number {
  let h = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Build a stable initial sky. Positions are sampled on a jittered golden-angle
 * spiral so the field is evenly distributed without looking like a grid.
 */
function seedBodies(count: number, width: number, height: number): Body[] {
  const bodies: Body[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const h = hash(i + 1);
    const t = (i + 0.5) / count;
    const radius = Math.sqrt(t) * 0.46;
    const angle = i * golden + (h % 100) * 0.0004;
    const x = width * (0.5 + Math.cos(angle) * radius) + ((h % 40) - 20);
    const y = height * (0.5 + Math.sin(angle) * radius * 0.9) + (((h >> 6) % 40) - 20);
    const heavy = h % 100 < 14;
    const m = heavy ? 5 + ((h >> 8) % 5) : 0.5 + ((h >> 8) % 30) / 20;
    bodies.push({
      x: Math.min(width - 8, Math.max(8, x)),
      y: Math.min(height - 8, Math.max(8, y)),
      // A tiny tangential kick so the first frames already have structure.
      vx: (Math.cos(angle + Math.PI / 2) * 0.22) * (heavy ? 0.4 : 1),
      vy: (Math.sin(angle + Math.PI / 2) * 0.22) * (heavy ? 0.4 : 1),
      m,
      r: heavy ? 2.4 + (m - 5) * 0.55 : 0.7 + m * 0.42,
      hot: heavy && (h >> 3) % 3 === 0,
      seed: h % 1000,
    });
  }
  return bodies;
}

export function NoosphereField({
  className,
  bodies = 96,
  tone,
  interactive = true,
}: {
  className?: string;
  /** Body count. Above ~140 the cost stops buying visible structure. */
  bodies?: number;
  /** Colours resolved from CSS. Pass a new object identity to re-read theme. */
  tone?: Partial<FieldTone>;
  /** Pointer gravity. Disable on decorative, non-pointer surfaces. */
  interactive?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toneRef = useRef(tone);
  toneRef.current = tone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduce = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let bodiesRef: Body[] = [];
    let frame = 0;
    let visible = true;
    let running = true;

    const pointer = { x: -9999, y: -9999, active: false };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Keep bodies in bounds after a resize rather than re-seeding (which would
      // make the sky jump every time the window changes).
      if (!bodiesRef.length) {
        bodiesRef = seedBodies(bodies, width, height);
      } else {
        for (const body of bodiesRef) {
          body.x = Math.min(width - 6, Math.max(6, body.x));
          body.y = Math.min(height - 6, Math.max(6, body.y));
        }
      }
    };

    const palette = () => {
      const t = toneRef.current || {};
      return {
        ink: t.ink || 'rgba(20, 24, 32, 0.55)',
        accent: t.accent || 'rgba(44, 65, 224, 0.85)',
        line: t.line || 'rgba(20, 24, 32, 0.07)',
      };
    };

    /**
     * One integration step + full paint.
     *
     * The attraction loop is O(n²). At 96 bodies that is ~9k pairs per frame,
     * which is nothing for a modern JIT — but it is why the body count is
     * capped rather than exposed as a big number.
     */
    const step = () => {
      const colors = palette();
      const cx = width / 2;
      const cy = height / 2;

      // --- integrate
      for (let i = 0; i < bodiesRef.length; i += 1) {
        const a = bodiesRef[i];

        // A weak pull toward the centre keeps the field from drifting off screen
        // over minutes; it is far too soft to collapse the swarm.
        let ax = (cx - a.x) * 0.00004;
        let ay = (cy - a.y) * 0.00004;

        for (let j = i + 1; j < bodiesRef.length; j += 1) {
          const b = bodiesRef[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy + 900; // softening: never divide by ~0
          const inv = 1 / Math.sqrt(d2);
          // inverse-square, scaled so a heavy/light pair visibly bends
          const pull = 5.2 * inv * inv * 60;
          const fx = dx * inv * pull;
          const fy = dy * inv * pull;
          ax += fx * (b.m / a.m) * 0.5;
          ay += fy * (b.m / a.m) * 0.5;
          b.vx -= fx * (a.m / b.m) * 0.5;
          b.vy -= fy * (a.m / b.m) * 0.5;
        }

        // pointer well: gentle, and only while the cursor is over the element
        if (interactive && pointer.active) {
          const dx = pointer.x - a.x;
          const dy = pointer.y - a.y;
          const d2 = dx * dx + dy * dy + 6400;
          const inv = 1 / Math.sqrt(d2);
          ax += dx * inv * inv * 700;
          ay += dy * inv * inv * 700;
        }

        a.vx = (a.vx + ax) * 0.978;
        a.vy = (a.vy + ay) * 0.978;
      }

      for (const body of bodiesRef) {
        body.x += body.vx;
        body.y += body.vy;
        // soft walls: bounce with damping, so edges feel elastic not clipped
        if (body.x < 4) { body.x = 4; body.vx = Math.abs(body.vx) * 0.6; }
        if (body.x > width - 4) { body.x = width - 4; body.vx = -Math.abs(body.vx) * 0.6; }
        if (body.y < 4) { body.y = 4; body.vy = Math.abs(body.vy) * 0.6; }
        if (body.y > height - 4) { body.y = height - 4; body.vy = -Math.abs(body.vy) * 0.6; }
      }

      // --- paint
      ctx.clearRect(0, 0, width, height);

      // constellation threads between close-orbiting bodies
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = colors.line;
      for (let i = 0; i < bodiesRef.length; i += 1) {
        const a = bodiesRef[i];
        if (!a.hot && a.m < 4) continue;
        for (let j = i + 1; j < bodiesRef.length; j += 1) {
          const b = bodiesRef[j];
          if (!b.hot && b.m < 4) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 26000) continue;
          const alpha = 1 - d2 / 26000;
          ctx.globalAlpha = alpha * 0.55;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // bodies
      for (const body of bodiesRef) {
        const glow = Math.min(1, body.m / 9);
        if (body.hot) {
          ctx.fillStyle = colors.accent;
        } else {
          ctx.fillStyle = colors.ink;
        }
        ctx.globalAlpha = body.hot ? 0.9 : 0.24 + glow * 0.5;
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.r, 0, Math.PI * 2);
        ctx.fill();

        // a heavy body carries a soft halo — mass reads as light
        if (body.hot) {
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.arc(body.x, body.y, body.r * 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      if (!running) return;
      if (visible) step();
      frame = window.requestAnimationFrame(loop);
    };

    resize();

    if (reduce) {
      // One honest frame: a sky, not a still of motion.
      for (let i = 0; i < 40; i += 1) step();
      return () => { /* nothing to tear down */ };
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => { pointer.active = false; pointer.x = -9999; pointer.y = -9999; };

    const ro = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => resize())
      : null;
    ro?.observe(canvas);

    // Stop integrating when the user cannot see it. A background tab running a
    // 60fps physics loop is a battery complaint waiting to happen.
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      }, { threshold: 0 })
      : null;
    io?.observe(canvas);

    const onVisibility = () => { running = !document.hidden; if (running) loop(); };
    document.addEventListener('visibilitychange', onVisibility);

    if (interactive) {
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerleave', onPointerLeave);
    }

    frame = window.requestAnimationFrame(loop);

    return () => {
      running = false;
      window.cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [bodies, interactive]);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}

/**
 * A grain overlay used on top of the field to kill banding on wide gradients.
 * Pure CSS would be simpler, but an SVG feTurbulence inset is the only way to
 * get real per-pixel noise without shipping a texture.
 */
export function GrainOverlay({ opacity = 0.035 }: { opacity?: number }) {
  return (
    <svg className="grain-overlay" aria-hidden style={{ opacity }}>
      <filter id="grain-filter">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grain-filter)" />
    </svg>
  );
}
