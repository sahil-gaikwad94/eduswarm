/**
 * Moon — the sky's own clock, drawn from the learner's actual day.
 *
 * The phase is the real lunar phase for tonight (synodic month from a known
 * new moon), so the same date shows the same moon to everybody — it is a fact,
 * not an ornament. The tide is the learner's: it rises with chapters lit today
 * and pulls back as the night goes on. Nothing here needs a network or a timer
 * faster than a minute.
 */
import { useEffect, useMemo, useState } from 'react';
import { cx } from '../lib/format';

const SYNODIC = 29.530588853;
/** 2000-01-06 18:14 UTC — a known new moon. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

export function moonPhase(at: Date): { phase: number; name: string; waxing: boolean } {
  const days = (at.getTime() - NEW_MOON) / 86_400_000;
  const phase = ((days % SYNODIC) + SYNODIC) % SYNODIC / SYNODIC;
  const waxing = phase < 0.5;
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  let index: number;
  if (phase < 0.03 || phase > 0.97) index = 0;
  else if (phase < 0.22) index = 1;
  else if (phase < 0.28) index = 2;
  else if (phase < 0.47) index = 3;
  else if (phase < 0.53) index = 4;
  else if (phase < 0.72) index = 5;
  else if (phase < 0.78) index = 6;
  else index = 7;
  return { phase, name: names[index], waxing };
}

export function SkyMoon({ lit, total, className, compact }: {
  /** chapters lit today */
  lit: number;
  /** chapters in the universe */
  total: number;
  className?: string;
  compact?: boolean;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const moon = useMemo(() => moonPhase(now), [now]);
  const tide = total > 0 ? Math.min(1, lit / Math.max(1, Math.min(total, 12))) : 0;
  const hours = now.getHours() + now.getMinutes() / 60;
  const night = hours >= 18 || hours < 5;

  return (
    <div className={cx('sky-moon', compact && 'sky-moon-compact', night && 'at-night', className)}>
      <span className="sky-moon-disc" style={{ ['--phase' as string]: String(moon.phase) }} aria-hidden>
        <span className="sky-moon-shadow" />
      </span>
      <div className="sky-moon-copy">
        <p className="mono">{moon.name}</p>
        <span className="sky-moon-tide" aria-hidden>
          <i style={{ width: `${Math.round(6 + tide * 94)}%` }} />
        </span>
        <small className="dim">
          {lit > 0 ? `${lit} lit today` : 'nothing lit yet'} · tide {night ? 'high' : 'low'}
        </small>
      </div>
    </div>
  );
}
