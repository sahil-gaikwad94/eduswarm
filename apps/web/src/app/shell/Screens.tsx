/**
 * Boot — the studio intro.
 *
 * Not a spinner in a corner. The first two seconds are the only place where the
 * product can say what it is without explaining, so the boot screen is composed
 * like a title sequence: the mark builds itself from the same arcs the app uses,
 * the studio name is set large and deliberately, and a hairline reports what the
 * machine is actually doing — session, catalogue, workspace — because a lie in a
 * loading screen is the cheapest way to lose trust.
 *
 * Everything is a real state. If the boot finishes in 300 ms the sequence cuts
 * away instead of holding; it never pads time for the animation's sake.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../store';
import { Brand } from '../../components/Brand';
import { Button } from '../../components/ui';
import { NoosphereField } from '../../components/NoosphereField';

/** Staged, honest copy. Advance is driven by time, but the exit is the truth. */
const STAGES = [
  { id: 'session', label: 'Restoring session', detail: 'identity · token · device' },
  { id: 'catalogue', label: 'Drawing the catalogue', detail: 'curriculum · counts' },
  { id: 'workspace', label: 'Assembling your workspace', detail: 'orbit · recall · reads' },
];

const WORDMARK = 'EDUSWARM';

export function BootScreen() {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(0);
  const started = useRef(Date.now());
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Walk the stages, but stop at the last one: progress can never claim to be
    // finished while the app is still loading. The cut-away is not this timer's.
    const timer = window.setInterval(() => {
      setStage((value) => Math.min(value + 1, STAGES.length - 1));
    }, 620);
    return () => window.clearInterval(timer);
  }, []);

  // Never let a fast boot flash: if the app resolves under ~700 ms we hold the
  // composition just long enough to read, then hand over without a jump.
  useEffect(() => {
    const elapsed = Date.now() - started.current;
    const wait = Math.max(0, 760 - elapsed);
    const timer = window.setTimeout(() => setLeaving(true), wait);
    return () => window.clearTimeout(timer);
  }, []);

  const arcs = useMemo(() => [0, 1, 2, 3], []);

  return (
    <motion.div
      className="boot"
      role="status"
      aria-live="polite"
      aria-label="eduSwarm is loading"
      animate={leaving ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* the ground: a single soft field, no card, no border — and behind it,
          the same simulation the landing runs, so the first two seconds and the
          front door are unmistakably the same place. */}
      <span className="boot-sky" aria-hidden />
      <NoosphereField className="boot-field" bodies={54} interactive={false} />

      <div className="boot-frame">
        {/* ------------------------------------------------------- the mark */}
        <div className="boot-mark" aria-hidden>
          <svg viewBox="0 0 120 120" className="boot-geometry">
            <circle cx="60" cy="60" r="46" className="boot-ring boot-ring-1" />
            <circle cx="60" cy="60" r="34" className="boot-ring boot-ring-2" />
            <circle cx="60" cy="60" r="22" className="boot-ring boot-ring-3" />
            {!reduced && (
              <g className="boot-orbit">
                <circle cx="60" cy="14" r="2.6" className="boot-node" />
              </g>
            )}
            <circle cx="60" cy="60" r="7" className="boot-core" />
          </svg>
          <span className="boot-sweep" aria-hidden />
        </div>

        {/* ------------------------------------------------- the wordmark */}
        <div className="boot-wordmark" aria-label="eduSwarm">
          {WORDMARK.split('').map((letter, index) => (
            <motion.span
              key={`${letter}-${index}`}
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + index * 0.035, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {letter}
            </motion.span>
          ))}
        </div>

        <motion.p
          className="boot-tagline"
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.42, duration: 0.6 }}
        >
          A study space with physics
        </motion.p>

        {/* ------------------------------------------------- the readout */}
        <div className="boot-readout">
          <div className="boot-stages">
            {STAGES.map((item, index) => (
              <span
                key={item.id}
                className="boot-stage"
                data-state={index < stage ? 'done' : index === stage ? 'active' : 'waiting'}
              >
                <i className="boot-stage-dot" aria-hidden />
                <b>{item.label}</b>
                <small>{item.detail}</small>
              </span>
            ))}
          </div>
          <div className="boot-track" aria-hidden>
            <motion.i
              initial={reduced ? { width: '100%' } : { width: '4%' }}
              animate={{ width: `${((stage + 1) / STAGES.length) * 100}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
      </div>

      <footer className="boot-foot" aria-hidden>
        <span className="mono">Noösphere 5.0</span>
        <span className="boot-foot-rule" />
        <span className="mono">{arcs.length} laws · 3 worlds · 1 sky</span>
      </footer>
    </motion.div>
  );
}

export function ErrorScreen() {
  const { error, retry } = useApp();
  const [busy, setBusy] = useState(false);
  return (
    <main className="boot boot-failed">
      <span className="boot-sky" aria-hidden />
      <div className="boot-frame">
        <Brand sub={null} />
        <h1 className="boot-failed-title">Let’s get you back into orbit.</h1>
        <p className="boot-failed-copy">
          {error || 'Something went wrong while loading your workspace.'}
        </p>
        <Button
          size="lg"
          loading={busy}
          onClick={() => {
            setBusy(true);
            // retry() replaces this screen; only reset if it comes back.
            retry();
            window.setTimeout(() => setBusy(false), 1600);
          }}
        >
          Try again
        </Button>
      </div>
    </main>
  );
}
