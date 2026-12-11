/**
 * Noösphere signature objects.
 *
 * Orb — one glass sphere reused everywhere (sky header, practice trial, agent
 * listener, profile aura). Its dots are real data: an idea that is due glows
 * citron; the dots scatter by a stable hash of the idea id.
 *
 * The rest (OrbitRig, Pulse, RingLabel, Constellation, Dither) are the other
 * repeated objects: rings, activity strips, mastery rings, the sky map.
 */
import { useMemo, useRef } from 'react';
import { cx } from '../lib/format';

/* ------------------------------------------------------------------- orb */

export type OrbDot = { id: string; due?: boolean; fresh?: boolean };

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function Orb({
  size = 120,
  dots = [],
  state = 'idle',
  className,
  style,
}: {
  size?: number;
  dots?: OrbDot[];
  /**
   * `charged` is the reward mood: after a correct answer the orb takes on mass —
   * a citron core, a faster turn and a rim of light. It settles back to idle on
   * its own, driven by CSS, so no timer lives in React.
   */
  state?: 'idle' | 'thinking' | 'listening' | 'flat' | 'charged';
  className?: string;
  style?: React.CSSProperties;
}) {
  // Dots live on a ring 34–46% out from the centre, placed by stable hash so
  // the same idea always sits in the same place tonight and tomorrow.
  const placed = useMemo(() => dots.slice(0, 14).map((dot, index) => {
    const seed = hash(dot.id);
    const angle = ((seed % 360) + index * 17) * (Math.PI / 180);
    const radius = 34 + ((seed >> 9) % 12);
    return {
      ...dot,
      left: `${50 + Math.cos(angle) * radius}%`,
      top: `${50 + Math.sin(angle) * radius}%`,
      dim: 5 + ((seed >> 5) % 4),
      delay: (seed % 400) / 100,
    };
  }), [dots]);

  return (
    <span
      className={cx('orb', `orb-${state}`, className)}
      style={{ ['--orb-size' as string]: `${size}px`, ...style }}
      aria-hidden
    >
      <span className="orb-core" />
      <span className="orb-grain" />
      {placed.map((dot) => (
        <span
          key={dot.id}
          className={cx('orb-dot', dot.due && 'due')}
          style={{ left: dot.left, top: dot.top, ['--dot' as string]: `${dot.dim}px`, animationDelay: `${dot.delay}s` }}
        />
      ))}
      <span className="orb-sheen" />
      <span className="orb-rim" />
    </span>
  );
}

/* ------------------------------------------------------------- orbit rig */

export function OrbitRig({ size = 280, nodes = 8, className, children }: {
  size?: number;
  nodes?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const placed = useMemo(() => Array.from({ length: nodes }, (_, index) => {
    const angle = (index / nodes) * Math.PI * 2 - Math.PI / 2;
    const radius = 46;
    return {
      left: `${50 + Math.cos(angle) * radius}%`,
      top: `${50 + Math.sin(angle) * radius * 0.52}%`,
      hot: index % 4 === 0,
    };
  }), [nodes]);
  return (
    <div className={cx('orbit-rig', className)} style={{ width: size, height: size }}>
      <span className="orbit-ring tilt-a" style={{ width: '100%', height: '100%' }} />
      <span className="orbit-ring tilt-b" style={{ width: '82%', height: '82%' }} />
      {placed.map((node, index) => (
        <span key={index} className={cx('orbit-node', node.hot && 'hot')} style={{ left: node.left, top: node.top }} aria-hidden />
      ))}
      {children}
    </div>
  );
}

/* ----------------------------------------------------------------- pulse */

export function Pulse({ days, mini, className, onPick }: {
  days: Array<{ date?: string; value: number; label?: string; today?: boolean }>;
  mini?: boolean;
  className?: string;
  onPick?: (day: { date?: string; value: number }) => void;
}) {
  const max = Math.max(1, ...days.map((day) => day.value));
  return (
    <div className={cx('pulse', mini && 'pulse-mini', className)}>
      {days.map((day, index) => {
        const key = day.date || `d${index}`;
        const ratio = day.value / max;
        const fill = day.value === 0 ? 8 : Math.round(14 + ratio * 78);
        const height = Math.round(18 + ratio * 82);
        const cell = (
          <span
            className="pulse-cell"
            data-today={day.today ? 'true' : undefined}
            style={{ ['--fill' as string]: `${fill}%`, height: `${height}%` }}
            title={day.label || `${day.value}`}
          />
        );
        return onPick ? (
          <button key={key} type="button" style={{ flex: '1 1 0', display: 'flex', alignItems: 'flex-end', height: '100%' }} onClick={() => onPick(day)} aria-label={day.label || `${day.date}: ${day.value}`}>
            {cell}
          </button>
        ) : <span key={key} style={{ flex: '1 1 0', display: 'flex', alignItems: 'flex-end', height: '100%' }}>{cell}</span>;
      })}
    </div>
  );
}

/* --------------------------------------------------------------- art plates */

export type ArtName = 'orb' | 'prism' | 'gyroscope' | 'lens' | 'aura' | 'ripple';

/**
 * A rendered studio object. The renders are shot on the same pale ground as the
 * canvas, so in light mode they sit on the page with `multiply` and a radial
 * mask; in dark mode they are inverted and hue-rotated into the night palette.
 * Decorative only — always aria-hidden.
 */
export function ArtPlate({ name, className, alt = '' }: { name: ArtName; className?: string; alt?: string }) {
  return (
    <span className={cx('art3d', className)} aria-hidden={alt ? undefined : true}>
      <img src={`/art3d/${name}.webp`} alt={alt} loading="lazy" decoding="async" draggable={false} />
    </span>
  );
}

/* ------------------------------------------------------------- ring label */

export function RingLabel({ value, size = 44, stroke = 3, tone, label }: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: 'accent' | 'moss' | 'signal' | 'ink';
  label?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const color = tone === 'moss' ? 'var(--moss)' : tone === 'signal' ? 'var(--signal)' : tone === 'ink' ? 'var(--ink)' : 'var(--cobalt)';
  return (
    <span className="ring-label" style={{ width: size, height: size, fontSize: Math.max(10, size * 0.26) }}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="color-mix(in srgb, currentColor 14%, transparent)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <span className="num" style={{ color: label ? undefined : 'var(--ink)' }}>{label ?? Math.round(clamped)}</span>
    </span>
  );
}

/* --------------------------------------------------------- constellation */

export type Star = {
  id: string;
  label: string;
  mastery: number;
  due?: boolean;
  done?: boolean;
  depth: number;
  prereqs: string[];
};

export function Constellation({ stars, height = 420, onOpen, className }: {
  stars: Star[];
  height?: number;
  onOpen: (id: string) => void;
  className?: string;
}) {
  const layout = useMemo(() => {
    const columns = new Map<number, Star[]>();
    let maxDepth = 0;
    for (const star of stars) {
      maxDepth = Math.max(maxDepth, star.depth);
      const list = columns.get(star.depth) || [];
      list.push(star);
      columns.set(star.depth, list);
    }
    const columnW = 190;
    const rows = Math.max(1, ...Array.from(columns.values()).map((list) => list.length));
    const rowH = 74;
    const width = Math.max(720, (maxDepth + 1) * columnW + 140);
    const canvasHeight = Math.max(height, rows * rowH + 80);
    const positions = new Map<string, { x: number; y: number }>();
    for (const [depth, list] of columns) {
      const span = (list.length - 1) * rowH;
      const start = (canvasHeight - span) / 2;
      list.forEach((star, index) => {
        const jitter = ((hash(star.id) % 18) - 9);
        positions.set(star.id, { x: 80 + depth * columnW + jitter, y: start + index * rowH });
      });
    }
    const links: Array<{ from: { x: number; y: number }; to: { x: number; y: number }; hot: boolean; key: string }> = [];
    for (const star of stars) {
      const to = positions.get(star.id);
      if (!to) continue;
      for (const prereq of star.prereqs) {
        const from = positions.get(prereq);
        if (from) links.push({ from, to, hot: Boolean(star.done), key: `${prereq}->${star.id}` });
      }
    }
    return { width, height: canvasHeight, positions, links };
  }, [stars, height]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);

  return (
    <div
      ref={scrollRef}
      className={cx('constellation', className)}
      style={{ maxHeight: layout.height }}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('button')) return;
        const node = scrollRef.current;
        if (!node) return;
        drag.current = { x: event.clientX, left: node.scrollLeft };
        node.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const node = scrollRef.current;
        if (!drag.current || !node) return;
        node.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <div className="constellation-canvas" style={{ width: layout.width, height: layout.height }}>
        <span className="constellation-grid" aria-hidden />
        <svg className="links" width={layout.width} height={layout.height} aria-hidden>
          {layout.links.map((link) => {
            const midX = (link.from.x + link.to.x) / 2;
            return (
              <path
                key={link.key}
                className={link.hot ? 'hot' : undefined}
                d={`M ${link.from.x} ${link.from.y} C ${midX} ${link.from.y}, ${midX} ${link.to.y}, ${link.to.x} ${link.to.y}`}
              />
            );
          })}
        </svg>
        {stars.map((star) => {
          const pos = layout.positions.get(star.id);
          if (!pos) return null;
          const size = 13 + Math.round((star.mastery / 100) * 22);
          const fill = star.done
            ? 'var(--moss)'
            : star.due
              ? 'var(--citron)'
              : star.mastery > 0
                ? 'var(--cobalt)'
                : 'var(--ground)';
          const ring = star.mastery > 0 || star.done ? 'transparent' : 'var(--line-3)';
          return (
            <button
              key={star.id}
              type="button"
              className="const-star"
              style={{ left: pos.x, top: pos.y, width: size, height: size, background: fill, boxShadow: `inset 0 0 0 1.5px ${ring}, 0 0 0 6px color-mix(in srgb, ${fill === 'var(--ground)' ? 'var(--ink)' : fill} 12%, transparent)` }}
              onClick={() => onOpen(star.id)}
              aria-label={`${star.label}, ${Math.round(star.mastery)}% mastery${star.due ? ', due for review' : ''}`}
              title={`${star.label} · ${Math.round(star.mastery)}%`}
            >
              <span className="const-label">{star.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- dither */

export function Dither({ className, corner }: { className?: string; corner?: boolean }) {
  return <span className={corner ? 'dither-corner' : 'dither'} aria-hidden />;
}
