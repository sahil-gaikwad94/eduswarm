/**
 * SkyClock — the home hero.
 *
 * The old greeting card was a plate with a gradient in it. This is the opposite
 * instinct: nothing is boxed. The sky is painted straight onto the page and
 * dissolved by a mask, and the object in it is the learner's actual day — a
 * 24-hour ring where the arc is how much of today has burned, the notch is
 * right now, and the marks on the ring are the chapters they lit today.
 *
 * Copy is not "Good evening". Every hour of the day is a named waypoint with
 * its own weather and its own instruction, so the page says something true at
 * 06:30 and something different at 23:40. Motion is one slow drift plus the
 * comet's rotation; both stop under `prefers-reduced-motion`.
 */
import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Layers, Repeat, Timer } from 'lucide-react';
import { cx, formatNumber } from '../lib/format';
import { Button } from './ui';

type Waypoint = {
  from: number;
  to: number;
  name: string;
  a: string;
  b: string;
  line: string;
};

/** The day, in eight named weathers. `from` inclusive, `to` exclusive. */
const WAYPOINTS: Waypoint[] = [
  { from: 0, to: 4, name: 'False dawn', a: '#1b2544', b: '#3b2b6b', line: 'The hour that belongs to no one. If you are here, one idea and sleep — not a chapter.' },
  { from: 4, to: 6, name: 'The quiet hours', a: '#2a3768', b: '#7f6bb8', line: 'Nothing is being asked of you yet. Recall something you learned yesterday while it is still cheap.' },
  { from: 6, to: 9, name: 'First light', a: '#4f8bd6', b: '#f0b287', line: 'The best retention window of the day. Take the hardest idea you have been avoiding.' },
  { from: 9, to: 12, name: 'High sun', a: '#3f7fd4', b: '#7ec6c9', line: 'Sharp and shallow. Drill, do not read — short questions, quick feedback.' },
  { from: 12, to: 14, name: 'The lull', a: '#8a7bb8', b: '#d9b98a', line: 'Attention goes flat after lunch. Review old cards; do not open anything new.' },
  { from: 14, to: 17, name: 'Long light', a: '#4f8bd6', b: '#c8d84a', line: 'A steady plateau. Good for the chapter you have been circling for two days.' },
  { from: 17, to: 20, name: 'The blue hour', a: '#3b4a8f', b: '#b8477c', line: 'The sky turns and so does the mind. Consolidate: rewrite one idea in your own words.' },
  { from: 20, to: 24, name: 'Late orbit', a: '#232a4d', b: '#6a4be6', line: 'Dim the lights and the goals. One short block, then let it settle overnight.' },
];

function waypointAt(hour: number): Waypoint {
  return WAYPOINTS.find((item) => hour >= item.from && hour < item.to) || WAYPOINTS[0];
}

export type SkyClockProps = {
  name: string;
  universe: string;
  due: number;
  xp: number;
  level?: { level: number; into: number; needed: number; progress: number } | null;
  streak?: { current: number; longest: number } | null;
  accuracy?: number;
  done: number;
  total: number;
  litToday: number;
  next?: { title: string; minutes?: number } | null;
  onBegin: () => void;
  onReview: () => void;
  onPractise: () => void;
};

export function SkyClock(props: SkyClockProps) {
  const { name, universe, due, xp, level, streak, accuracy, done, total, litToday, next, onBegin, onReview, onPractise } = props;
  const reduced = useReducedMotion();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const hour = now.getHours();
  const minute = now.getMinutes();
  const point = waypointAt(hour);
  const dayFraction = (hour * 60 + minute) / 1440;

  /* The ring: midnight at the top, clockwise. Radius fixed so the ticks and the
     comet agree without measuring anything. */
  const R = 78;
  const C = 2 * Math.PI * R;
  const angle = dayFraction * 360 - 90;

  const marks = useMemo(() => {
    // Chapters lit today ride the ring between midnight and now, so the arc
    // literally accumulates what was done in it.
    const count = Math.min(litToday, 12);
    return Array.from({ length: count }, (_, index) => {
      const share = count === 1 ? 0.5 : index / (count - 1);
      const deg = share * Math.max(0.06, dayFraction) * 360 - 90;
      const rad = (deg * Math.PI) / 180;
      return { x: 100 + Math.cos(rad) * R, y: 100 + Math.sin(rad) * R, key: index };
    });
  }, [litToday, dayFraction]);

  const state = due > 0 ? 'review' : next ? 'begin' : 'done';
  const cta = state === 'review'
    ? { label: `Review ${due} idea${due === 1 ? '' : 's'}`, icon: <Repeat size={14} />, onClick: onReview }
    : state === 'begin'
      ? { label: next?.title ? `Begin · ${next.title}` : 'Begin', icon: <ArrowRight size={14} />, onClick: onBegin }
      : { label: 'Test what you know', icon: <Timer size={14} />, onClick: onPractise };

  return (
    <section
      className="hero"
      aria-label="Your sky right now"
      style={{ ['--way-a' as string]: point.a, ['--way-b' as string]: point.b }}
      onPointerMove={(event) => {
        // The weather leans a few pixels toward the pointer. No re-render.
        const node = event.currentTarget;
        const rect = node.getBoundingClientRect();
        node.style.setProperty('--hero-x', `${((event.clientX - rect.left) / rect.width - 0.5) * 22}px`);
        node.style.setProperty('--hero-y', `${((event.clientY - rect.top) / rect.height - 0.5) * 16}px`);
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty('--hero-x', '0px');
        event.currentTarget.style.setProperty('--hero-y', '0px');
      }}
    >
      <span className="hero-sky" aria-hidden><i className="hero-stars" /></span>

      <div className="hero-body">
        <div className="hero-copy">
          <p className="hero-kicker mono">
            <span className="hero-now" aria-hidden />
            {point.name} · {clock(hour, minute)} · {universe}
          </p>

          <h1 className="hero-line">
            <span className="hero-name">{name}</span>
            <span className="hero-tail">, {lead(hour)}</span>
          </h1>

          <p className="hero-say">{point.line}</p>

          <div className="hero-actions">
            <Button size="md" variant="primary" icon={cta.icon} onClick={cta.onClick}>{cta.label}</Button>
            {state === 'review' && next && (
              <Button size="md" variant="soft" onClick={onBegin}>Continue · {next.title}</Button>
            )}
            {state !== 'review' && (
              <Button size="md" variant="ghost" icon={<Layers size={14} />} onClick={onReview}>
                {due ? `${due} due` : 'Recall'}
              </Button>
            )}
          </div>

          <dl className="hero-ladder" aria-label="Instruments">
            <div><dt>XP</dt><dd className="num">{formatNumber(xp)}</dd></div>
            <div><dt>Level</dt><dd className="num">L{level?.level ?? 1}</dd></div>
            <div><dt>Streak</dt><dd className="num">{streak?.current ?? 0}</dd></div>
            <div><dt>Accuracy</dt><dd className="num">{accuracy ? `${Math.round(accuracy)}%` : '—'}</dd></div>
            <div><dt>Lit</dt><dd className="num">{done}<span className="hero-of">/{total}</span></dd></div>
          </dl>
        </div>

        {/* ------------------------------------------------------ the clock */}
        <div className="hero-clock">
          <svg viewBox="0 0 200 200" className="hero-dial" role="img" aria-label={`${clock(hour, minute)} — ${Math.round(dayFraction * 100)}% of the day spent`}>
            <defs>
              <linearGradient id="hero-arc" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={point.a} />
                <stop offset="100%" stopColor={point.b} />
              </linearGradient>
              <filter id="hero-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* the full day, unspent */}
            <circle cx="100" cy="100" r={R} className="hero-track" />
            {/* the half of the day that is night, marked out */}
            <circle
              cx="100" cy="100" r={R}
              className="hero-night"
              strokeDasharray={`${C * 0.33} ${C}`}
              transform="rotate(-90 100 100)"
            />
            {/* the arc of the day so far */}
            <circle
              cx="100" cy="100" r={R}
              className="hero-spent"
              stroke="url(#hero-arc)"
              strokeDasharray={`${C * dayFraction} ${C}`}
              transform="rotate(-90 100 100)"
              filter="url(#hero-glow)"
            />
            {/* hours, as ticks: long at 0/6/12/18 */}
            {Array.from({ length: 24 }, (_, index) => {
              const rad = ((index / 24) * 360 - 90) * (Math.PI / 180);
              const major = index % 6 === 0;
              const r1 = R - (major ? 13 : 8);
              const r2 = R - 4;
              return (
                <line
                  key={index}
                  x1={100 + Math.cos(rad) * r1} y1={100 + Math.sin(rad) * r1}
                  x2={100 + Math.cos(rad) * r2} y2={100 + Math.sin(rad) * r2}
                  className={cx('hero-tick', major && 'major', index === hour && 'now')}
                />
              );
            })}
            {/* chapters lit today */}
            {marks.map((mark) => <circle key={mark.key} cx={mark.x} cy={mark.y} r="2.4" className="hero-mark" />)}
            {/* the comet: right now */}
            <circle cx="100" cy="100" r={R} className="hero-comet-track" />
            <g transform={`rotate(${angle + 90} 100 100)`}>
              <circle cx="100" cy={100 - R} r="4.6" className="hero-comet" filter={reduced ? undefined : 'url(#hero-glow)'} />
            </g>
          </svg>

          <div className="hero-clock-copy">
            <span className="hero-clock-time mono">{clock(hour, minute)}</span>
            <span className="hero-clock-note mono">{litToday ? `${litToday} lit today` : 'nothing lit yet'}</span>
          </div>
        </div>
      </div>

      {/* the horizon: one hairline, no card edge */}
      <div className="hero-horizon" aria-hidden>
        <motion.span
          className="hero-horizon-head"
          animate={reduced ? undefined : { opacity: [0.35, 0.9, 0.35] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ left: `calc(${dayFraction * 100}% - 1px)` }}
        />
      </div>
    </section>
  );
}

function clock(hour: number, minute: number) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** The second half of the sentence: what the hour is asking for, in one verb. */
function lead(hour: number) {
  if (hour < 4) return 'still awake';
  if (hour < 6) return 'up early';
  if (hour < 9) return 'the day is new';
  if (hour < 12) return 'mid-morning';
  if (hour < 14) return 'take it slow';
  if (hour < 17) return 'long light';
  if (hour < 20) return 'the sky is turning';
  return 'late orbit';
}

export { waypointAt, WAYPOINTS };
