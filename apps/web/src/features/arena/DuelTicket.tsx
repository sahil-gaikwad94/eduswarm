/**
 * Friendly Duel arrival ticket (Phase 2B, Step 5).
 *
 * The first thing a WhatsApp recipient sees: a perforated "Admit-One" ticket
 * with the sender's benchmark, a 16px name input (iOS never zooms), and a
 * hold-to-accept control that also accepts a plain tap for accessibility.
 * Nothing here requires data to have loaded: the rounds deal in the player.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Swords } from 'lucide-react';
import type { DuelParams } from './duelParams';
import { formatDuelClock } from './DuelShareCard';

export type DuelBenchmark = { name: string; score: number; ms: number; t: number[]; ok: number[] };

const FORMAT_LABEL: Record<DuelParams['f'], string> = {
  mixed: 'Mixed 5',
  flaw: 'Bug Autopsy',
  trace: 'Trace Sprint',
  concept: 'Concept Blitz',
};

const HOLD_MS = 750;

/** Tactile accept: the fill sweeps while held, and a quick tap still accepts. */
export function DuelAcceptButton({ onAccept, disabled, label }: { onAccept: () => void; disabled?: boolean; label: string }) {
  const [progress, setProgress] = useState(0);
  const raf = useRef(0);
  const startRef = useRef(0);
  const doneRef = useRef(false);

  const cancel = useCallback(() => {
    cancelAnimationFrame(raf.current);
    if (!doneRef.current) setProgress(0);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const accept = useCallback(() => {
    if (doneRef.current || disabled) return;
    doneRef.current = true;
    cancelAnimationFrame(raf.current);
    setProgress(1);
    onAccept();
  }, [disabled, onAccept]);

  const begin = useCallback(() => {
    if (disabled || doneRef.current) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - startRef.current) / HOLD_MS);
      setProgress(next);
      if (next >= 1) { accept(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [accept, disabled]);

  return (
    <button
      type="button"
      className="duel-accept"
      disabled={disabled}
      onPointerDown={begin}
      onPointerUp={accept}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); accept(); }
      }}
    >
      <span className="duel-accept-fill" style={{ transform: `scaleX(${progress})` }} aria-hidden />
      <span className="duel-accept-label">{label} <ArrowRight size={16} aria-hidden /></span>
    </button>
  );
}

export function DuelArrivalTicket({
  params, worldLabel, name, onNameChange, onAccept, onExit,
  roundsState, roundsError, benchmark, benchmarkLoading,
}: {
  params: DuelParams;
  worldLabel: string;
  name: string;
  onNameChange: (value: string) => void;
  onAccept: () => void;
  onExit: () => void;
  roundsState: 'loading' | 'ready' | 'error';
  roundsError?: string;
  benchmark: DuelBenchmark | null;
  benchmarkLoading: boolean;
}) {
  return (
    <div className="duel-full">
      <div className="duel-full-inner">
        <div className="arena-ticket-wrap animate-rise">
          <article className="arena-ticket duel-ticket">
            <header className="duel-ticket-head">
              <span className="arena-ticket-eyebrow">
                Friendly Duel <i aria-hidden>·</i> {worldLabel.toUpperCase()}
              </span>
              <span className="duel-ticket-seal" aria-hidden><Swords size={16} /></span>
              <h1 className="duel-ticket-title">
                {benchmark ? `${benchmark.name} challenged you` : 'You’ve been challenged'}
              </h1>
              <p className="duel-ticket-sub">
                Five quick rounds, same seed for both of you. No signup needed.
              </p>
            </header>

            <div className="arena-spec-grid duel-ticket-specs">
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Rounds</span>
                <span className="arena-spec-val">5</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Format</span>
                <span className="arena-spec-val">{FORMAT_LABEL[params.f]}</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Pace</span>
                <span className="arena-spec-val">{params.p === 'blitz' ? 'Blitz 45s' : 'Untimed'}</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Seed</span>
                <span className="arena-spec-val">#{params.seed}</span>
              </div>
            </div>

            {benchmark ? (
              <p className="duel-target-pill">
                Target to beat: <b>{benchmark.score} / 5</b> · {formatDuelClock(benchmark.ms)}
              </p>
            ) : benchmarkLoading ? (
              <p className="duel-target-pill loading" aria-live="polite">
                <span className="duel-shimmer" aria-hidden /> Reading the sender’s score…
              </p>
            ) : null}

            <div className="arena-ticket-perf" aria-hidden />

            <div className="duel-ticket-body">
              <label className="duel-name-field">
                <span className="arena-spec-label">Your first name</span>
                <input
                  className="duel-name-input"
                  value={name}
                  maxLength={20}
                  autoComplete="given-name"
                  placeholder="e.g. Sahil"
                  onChange={(event) => onNameChange(event.target.value)}
                />
              </label>

              {roundsState === 'error' ? (
                <div className="duel-arrival-error" role="alert">
                  <p>{roundsError || 'The rounds could not be dealt. Check your connection and try again.'}</p>
                  <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>Reload the duel</button>
                </div>
              ) : (
                <DuelAcceptButton
                  onAccept={onAccept}
                  disabled={roundsState !== 'ready'}
                  label={roundsState === 'ready' ? 'Hold to Accept' : 'Dealing the rounds…'}
                />
              )}
              <p className="duel-ticket-fine">
                Hold or tap. Your run is saved only when you finish all five rounds.
              </p>
              <button type="button" className="duel-exit-link" onClick={onExit}>
                Just browsing? Open EduSwarm <ArrowRight size={13} aria-hidden />
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
