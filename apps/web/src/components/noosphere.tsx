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
import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import ForceGraph2D from 'react-force-graph-2d';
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

/**
 * Constellation — the sky as a real force-directed map.
 *
 * Built on `react-force-graph-2d` (MIT): d3-force pulls prerequisites together,
 * so the syllabus draws its own shape instead of us guessing at columns. Nodes
 * are painted by hand on canvas — size carries mastery, moss means lit, citron
 * means due — and hovering springs the graph apart slightly, as if the thought
 * has weight. Click a star to open its chapter; the map is also readable as a
 * list for keyboard and screen-reader users.
 */
type ForceNode = Star & { x?: number; y?: number; fx?: number; fy?: number };
type ForceLink = { source: string | ForceNode; target: string | ForceNode };

export function Constellation({ stars, height = 460, onOpen, className }: {
  stars: Star[];
  height?: number;
  onOpen: (id: string) => void;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<{ d3ReheatSimulation?: () => void; centerAt?: (x: number, y: number, ms?: number) => void; zoomToFit?: (ms?: number, px?: number) => void } | null>(null);
  const [size, setSize] = useState({ w: 720, h: height });
  const [hover, setHover] = useState<string | null>(null);
  const [list, setList] = useState(false);
  const reduced = useReducedMotion();
  /**
   * Canvas is the renderer, but it is not guaranteed: a locked-down browser or a
   * headless test can refuse a 2D context. Fall back to the list, which carries
   * exactly the same information, instead of throwing.
   */
  const [canvasOk] = useState(() => {
    if (typeof document === 'undefined') return false;
    try { return Boolean(document.createElement('canvas').getContext('2d')); } catch { return false; }
  });

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return undefined;
    const measure = () => setSize({ w: Math.max(280, node.clientWidth), h: height });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [height]);

  const data = useMemo(() => {
    const ids = new Set(stars.map((star) => star.id));
    const nodes: ForceNode[] = stars.map((star) => ({ ...star }));
    const links: ForceLink[] = [];
    for (const star of stars) {
      for (const prereq of star.prereqs) {
        if (ids.has(prereq)) links.push({ source: prereq, target: star.id });
      }
    }
    return { nodes, links };
  }, [stars]);

  const colours = useMemo(() => {
    if (typeof window === 'undefined') return { ink: '#0b0e13', dim: '#9aa3b2', moss: '#2a7156', citron: '#c8d84a', cobalt: '#2c41e0', ground: '#ffffff', line: '#d5dbe4' };
    const read = (name: string, fallback: string) => {
      const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return value || fallback;
    };
    return {
      ink: read('--ink', '#0b0e13'),
      dim: read('--ink-3', '#9aa3b2'),
      moss: read('--moss', '#2a7156'),
      citron: read('--citron', '#c8d84a'),
      cobalt: read('--cobalt', '#2c41e0'),
      ground: read('--ground', '#ffffff'),
      line: read('--line-2', '#d5dbe4'),
    };
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => graphRef.current?.zoomToFit?.(reduced ? 0 : 600, 52), 380);
    return () => window.clearTimeout(id);
  }, [data, size.w, size.h, reduced]);

  return (
    <div className={cx('constellation', className)} ref={wrapRef}>
      <div className="constellation-toolbar">
        <p className="mono">
          {stars.filter((s) => s.done).length} lit · {stars.filter((s) => s.due).length} due
          {canvasOk && !list ? ' · drag to move, scroll to zoom' : ''}
        </p>
        {canvasOk && (
          <button type="button" className="constellation-view" onClick={() => setList((value: boolean) => !value)} aria-pressed={list}>
            {list ? 'Map' : 'List'}
          </button>
        )}
      </div>

      {list || !canvasOk ? (
        <div className="constellation-list" role="list">
          {[...stars].sort((a, b) => a.depth - b.depth || a.label.localeCompare(b.label)).map((star) => (
            <button key={star.id} type="button" role="listitem" className="constellation-row" onClick={() => onOpen(star.id)}>
              <span className={cx('constellation-dot', star.done && 'done', star.due && 'due')} aria-hidden style={{ ['--m' as string]: String(Math.max(8, star.mastery)) }} />
              <span className="grow"><b>{star.label}</b><small className="dim">{star.mastery}% mass{star.done ? ' · lit' : ''}{star.due ? ' · due' : ''}</small></span>
            </button>
          ))}
        </div>
      ) : (
        <div className="constellation-canvas" style={{ height: size.h }}>
          <ForceGraph2D
            ref={graphRef as never}
            width={size.w}
            height={size.h}
            graphData={data as never}
            backgroundColor="rgba(0,0,0,0)"
            cooldownTicks={reduced ? 0 : 120}
            d3AlphaDecay={0.024}
            d3VelocityDecay={0.32}
            nodeRelSize={5}
            linkColor={() => colours.line}
            linkWidth={(link) => {
              const source = typeof link.source === 'object' ? (link.source as ForceNode) : null;
              return source?.done ? 1.6 : 1;
            }}
            linkDirectionalParticles={0}
            onNodeHover={(node) => setHover((node as ForceNode | null)?.id || null)}
            onNodeClick={(node) => onOpen((node as ForceNode).id)}
            nodeCanvasObject={(node, ctx, scale) => {
              const star = node as ForceNode;
              const x = star.x || 0;
              const y = star.y || 0;
              const r = 5 + (star.mastery / 100) * 10;
              const isHover = hover === star.id;
              const fill = star.done ? colours.moss : star.due ? colours.citron : star.mastery > 0 ? colours.cobalt : colours.ground;

              if (star.due || isHover) {
                ctx.beginPath();
                ctx.arc(x, y, r + 6, 0, Math.PI * 2);
                ctx.fillStyle = star.due ? 'rgba(200, 216, 74, 0.22)' : 'rgba(44, 65, 224, 0.14)';
                ctx.fill();
              }
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.fillStyle = fill;
              ctx.fill();
              ctx.lineWidth = star.mastery > 0 || star.done ? 0 : 1;
              ctx.strokeStyle = colours.line;
              ctx.stroke();

              if (scale > 0.85) {
                ctx.font = `${isHover ? 600 : 500} ${11 / scale}px Geist, system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillStyle = isHover ? colours.ink : colours.dim;
                const label = star.label.length > 26 ? `${star.label.slice(0, 25)}…` : star.label;
                ctx.fillText(label, x, y + r + 5 / scale);
              }
            }}
            nodePointerAreaPaint={(node, color, ctx) => {
              const star = node as ForceNode;
              const r = 6 + (star.mastery / 100) * 10;
              ctx.beginPath();
              ctx.arc(star.x || 0, star.y || 0, Math.max(r, 12), 0, Math.PI * 2);
              ctx.fillStyle = color;
              ctx.fill();
            }}
          />
        </div>
      )}
    </div>
  );
}


export function Dither({ className, corner }: { className?: string; corner?: boolean }) {
  return <span className={corner ? 'dither-corner' : 'dither'} aria-hidden />;
}
