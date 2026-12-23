/**
 * Full-bleed Friendly Duel player (Phase 2B, Step 5).
 *
 * Three phases: the perforated arrival ticket → 5 deterministic rounds with
 * live ghost telemetry → the showdown card with a canvas PNG share.
 *
 * Guests play everything: grading rides the stateless endpoints and the only
 * Store write is the completed run's benchmark. Round selection is identical
 * for both players (duelRounds.ts), and the sender's timing is only ever a
 * client-side comparison against `t`/`ok` from the public benchmark.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Clock3, Share2, Swords, X } from 'lucide-react';
import { API, apiGet, apiPost } from '../../lib/api';
import { universeById } from '../../lib/theme';
import { cx, formatClock } from '../../lib/format';
import { playMiss, playPass, playSelect, playTicketTear, playTick } from '../../lib/arenaSound';
import { useToast } from '../../components/primitives';
import { haptic } from '../../lib/haptics';
import { tzOffsetMinutes } from '../profile/types';
import { useApp } from '../../app/store';
import { useUnlockToasts } from '../profile/UnlockToast';
import { DUEL_ITEM_LABELS, WaxSealCard, rememberPendingClaim } from '../profile/DuelClaimGate';
import type { DuelClaimPreview, DuelClaimResult } from '../profile/types';
import type { DuelParams } from './duelParams';
import { loadDuelRounds, type DuelRound } from './duelRounds';
import { DuelArrivalTicket, type DuelBenchmark } from './DuelTicket';
import { generateDuelSeed } from './prng';
import { downloadDuelCard, formatDuelClock, renderDuelShareCard } from './DuelShareCard';

const BLITZ_SECONDS = 45;
const NAME_KEY = 'eduswarm.duel.name';

type Phase = 'arrival' | 'playing' | 'showdown';

type RoundOutcome = {
  round: DuelRound;
  ok: boolean;
  /** Round duration in ms (t is rebuilt as a cumulative array on submit). */
  ms: number;
  explanation: string;
  correctAnswer: string;
  note?: string;
  correctIndex?: number;
  correctIndices?: number[];
  timedOut?: boolean;
  /** The committed selection, exactly as the server's canonical grader reads it. */
  answer?: unknown;
};

function readStoredName(): string {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
}

/** Round pips: done = filled, current = ring, future = hollow. */
function RoundPips({ index, outcomes, total = 5 }: { index: number; outcomes: RoundOutcome[]; total?: number }) {
  return (
    <span className="duel-pips" aria-label={`Round ${Math.min(index + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cx(
            'duel-pip',
            i < outcomes.length && (outcomes[i].ok ? 'won' : 'lost'),
            i === index && i >= outcomes.length && 'current',
          )}
        />
      ))}
    </span>
  );
}

export function DuelArena({ params, onExitToApp }: { params: DuelParams; onExitToApp: () => void }) {
  const { toast } = useToast();
  const { openSignIn } = useApp();
  const { pushUnlocks } = useUnlockToasts();
  const reducedMotion = useReducedMotion();
  const [link, setLink] = useState<DuelParams>(params);
  const universe = universeById(link.w);

  /* ------------------------------------------------------- arrival data */
  const [rounds, setRounds] = useState<DuelRound[] | null>(null);
  const [roundsState, setRoundsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [roundsError, setRoundsError] = useState('');
  const [name, setName] = useState(readStoredName);
  const [benchmark, setBenchmark] = useState<DuelBenchmark | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(Boolean(params.b));

  const loadRounds = useCallback((next: DuelParams) => {
    setRoundsState('loading');
    setRoundsError('');
    loadDuelRounds(next)
      .then((items) => { setRounds(items); setRoundsState('ready'); })
      .catch((error: Error) => {
        setRoundsState('error');
        setRoundsError(error?.message || 'The rounds could not be dealt.');
      });
  }, []);

  useEffect(() => { loadRounds(link); }, [link, loadRounds]);

  useEffect(() => {
    if (!params.b) { setBenchmarkLoading(false); return undefined; }
    let alive = true;
    setBenchmarkLoading(true);
    apiGet(`/api/arena/duels/runs/${encodeURIComponent(params.b)}`)
      .then((data) => {
        if (!alive) return;
        setBenchmark({ name: String(data.name || 'Your friend'), score: Number(data.score) || 0, ms: Number(data.ms) || 0, t: Array.isArray(data.t) ? data.t : [], ok: Array.isArray(data.ok) ? data.ok : [] });
      })
      .catch(() => { /* cold start or expired run: the duel still deals */ })
      .finally(() => { if (alive) setBenchmarkLoading(false); });
    return () => { alive = false; };
  }, [params.b]);

  const onNameChange = (value: string) => {
    setName(value);
    try { localStorage.setItem(NAME_KEY, value); } catch { /* private mode */ }
  };
  const displayName = name.trim().slice(0, 20) || 'You';

  /* --------------------------------------------------------- play state */
  const [phase, setPhase] = useState<Phase>('arrival');
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);
  const [roundStartedAt, setRoundStartedAt] = useState(0);
  const [liveRoundMs, setLiveRoundMs] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(BLITZ_SECONDS);
  const [picks, setPicks] = useState<number[]>([]);
  const [linePick, setLinePick] = useState<number | null>(null);
  const [diagnosisId, setDiagnosisId] = useState<string | null>(null);
  const [reveal, setReveal] = useState<RoundOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [myRun, setMyRun] = useState<{ score: number; ms: number; t: number[]; ok: number[] } | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [submittingRun, setSubmittingRun] = useState(false);
  const [openRound, setOpenRound] = useState<number | null>(null);
  // Server-signed claim loop: the start token is minted on accept, and the
  // finish posts answers (never the client's score) back for grading.
  const [startToken, setStartToken] = useState<string | null>(null);
  const [claimPreview, setClaimPreview] = useState<DuelClaimPreview | null>(null);
  const [claimToken, setClaimToken] = useState<string | null>(null);
  const [claimResult, setClaimResult] = useState<DuelClaimResult | null>(null);
  const [claimDismissed, setClaimDismissed] = useState(false);

  const current = rounds?.[index] || null;
  const revealRef = useRef<RoundOutcome | null>(null);
  revealRef.current = reveal;
  const busyRef = useRef(false);
  busyRef.current = busy;

  const startDuel = () => {
    if (roundsState !== 'ready' || !rounds) return;
    playTicketTear();
    haptic('medium');
    const nowMs = Date.now();
    setPhase('playing');
    setIndex(0);
    setOutcomes([]);
    setReveal(null);
    setPicks([]);
    setLinePick(null);
    setDiagnosisId(null);
    setRoundStartedAt(nowMs);
    setLiveRoundMs(0);
    setSecondsLeft(BLITZ_SECONDS);
    setMyRun(null);
    setRunId(null);
    setStartToken(null);
    setClaimPreview(null);
    setClaimToken(null);
    setClaimResult(null);
    setClaimDismissed(false);
    // Signed start timestamp: no DB write, and the server later measures the
    // real elapsed time from it. A failed request simply skips the claim card.
    void apiPost('/api/arena/duels/start', { seed: link.seed, w: link.w, f: link.f })
      .then((data) => setStartToken(String(data?.startToken || '') || null))
      .catch(() => setStartToken(null));
  };

  // Active clock (reveal reading time never counts) + blitz countdown.
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const id = window.setInterval(() => {
      if (revealRef.current) return; // frozen while the verdict is on screen
      setLiveRoundMs(Date.now() - roundStartedAt);
      if (link.p === 'blitz') setSecondsLeft(Math.max(0, BLITZ_SECONDS - Math.floor((Date.now() - roundStartedAt) / 1000)));
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, roundStartedAt, link.p]);

  // Cumulative active time across completed rounds + the live round.
  const activeMs = outcomes.reduce((total, outcome) => total + outcome.ms, 0) + (reveal ? 0 : liveRoundMs);

  // Last-five-seconds tick (only while the round is still open).
  useEffect(() => {
    if (phase !== 'playing' || link.p !== 'blitz' || reveal || secondsLeft > 5 || secondsLeft <= 0) return;
    playTick();
  }, [secondsLeft, phase, link.p, reveal]);

  // Blitz timeout: record the round as lost and reveal the advance control.
  useEffect(() => {
    if (phase !== 'playing' || link.p !== 'blitz' || secondsLeft > 0 || revealRef.current || busyRef.current || !current) return;
    const outcome: RoundOutcome = {
      round: current,
      ok: false,
      ms: Date.now() - roundStartedAt,
      explanation: '',
      correctAnswer: '',
      timedOut: true,
    };
    setReveal(outcome);
    setOutcomes((prev) => [...prev, outcome]);
    playMiss();
  }, [secondsLeft, phase, link.p, current, roundStartedAt]);

  const canLock = Boolean(current) && !reveal && !busy && (
    current?.type === 'flaw' ? linePick !== null : picks.length > 0
  );

  const lockRound = useCallback(async () => {
    if (!current || reveal || busy) return;
    setBusy(true);
    const ms = Date.now() - roundStartedAt;
    try {
      let payload: Record<string, any>;
      if (current.type === 'concept') {
        payload = await apiPost('/api/quiz/grade', {
          questionId: current.id,
          ...(current.kind === 'msq' ? { selectedIndices: picks } : { selectedIndex: picks[0] }),
          tzOffsetMinutes: tzOffsetMinutes(),
        });
      } else if (current.type === 'flaw') {
        if (linePick === null) { setBusy(false); return; }
        payload = await apiPost(`/api/agora/flaws/${encodeURIComponent(current.id)}/attempt`, {
          line: linePick,
          ...(diagnosisId ? { diagnosisId } : {}),
          tzOffsetMinutes: tzOffsetMinutes(),
        });
      } else {
        payload = await apiPost(`/api/arena/traces/${encodeURIComponent(current.id)}/grade`, { selectedIndex: picks[0], tzOffsetMinutes: tzOffsetMinutes() });
      }
      const correctIndex = typeof payload.correctIndex === 'number'
        ? payload.correctIndex
        : typeof payload.buggyLine === 'number' ? payload.buggyLine : undefined;
      const correctIndices: number[] | undefined = Array.isArray(payload.correctIndices)
        ? payload.correctIndices
        : current.type === 'concept' && current.kind === 'mcq' && correctIndex !== undefined ? [correctIndex] : undefined;
      const outcome: RoundOutcome = {
        round: current,
        ok: Boolean(payload.correct),
        ms,
        explanation: String(payload.explanation || ''),
        correctAnswer: current.type === 'trace'
          ? current.options[Number(payload.correctIndex)] || ''
          : current.type === 'concept'
            ? String(payload.correctAnswer || '')
            : correctIndex !== undefined ? `L${correctIndex}: ${current.lines[correctIndex - 1] || ''}` : '',
        note: String(payload.distractorNote || payload.diagnosisReason || '') || undefined,
        correctIndex,
        correctIndices,
        answer: current.type === 'concept'
          ? (current.kind === 'msq' ? picks : picks[0])
          : current.type === 'flaw'
            ? { line: linePick, ...(diagnosisId ? { diagnosisId } : {}) }
            : picks[0],
      };
      setReveal(outcome);
      setOutcomes((prev) => [...prev, outcome]);
      if (outcome.ok) playPass(); else playMiss();
    } catch (error) {
      toast({ text: (error as Error).message || 'That round could not be graded.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }, [busy, current, diagnosisId, linePick, picks, reveal, roundStartedAt, toast]);

  const submitRun = useCallback(async (final: RoundOutcome[]) => {
    const t: number[] = [];
    let sum = 0;
    for (const outcome of final) { sum += outcome.ms; t.push(sum); }
    const ok = final.map((outcome) => (outcome.ok ? 1 : 0));
    const score = ok.reduce((total: number, flag) => total + flag, 0);
    setMyRun({ score, ms: sum, t, ok });
    setPhase('showdown');
    setSubmittingRun(true);
    let savedId = '';
    try {
      const saved = await apiPost('/api/arena/duels/runs', {
        seed: link.seed, w: link.w, f: link.f, p: link.p,
        name: displayName, score, ms: sum, t, ok,
      });
      savedId = String(saved.id || '');
      setRunId(savedId);
    } catch {
      // The card is still complete locally; only the shared benchmark is missing.
    }
    if (startToken) {
      try {
        const claim = await apiPost('/api/arena/duels/claim-token', {
          duelSeed: link.seed,
          w: link.w,
          f: link.f,
          answers: final.map((outcome) => outcome.answer ?? null),
          startToken,
          ...(link.b ? { benchmarkRunId: link.b } : {}),
        }) as DuelClaimResult;
        if (claim?.preview) setClaimPreview(claim.preview);
        if (claim?.claimToken) {
          setClaimToken(claim.claimToken);
          rememberPendingClaim(claim.claimToken);
        }
        if (claim?.immediate) {
          setClaimResult(claim);
          if (Array.isArray(claim.unlocks) && claim.unlocks.length) pushUnlocks(claim.unlocks);
          else if (Array.isArray(claim.items)) {
            pushUnlocks(claim.items.map((id) => ({
              id,
              name: DUEL_ITEM_LABELS[id] || id,
              kind: id.startsWith('frame') ? 'frame' : id.startsWith('title') ? 'title' : undefined,
            })));
          }
        }
      } catch {
        // Claim can fail on a too-fast run or a cold start; the scorecard stays.
      }
    }
    setSubmittingRun(false);
  }, [displayName, link, pushUnlocks, startToken]);

  const nextRound = useCallback(() => {
    if (!reveal) return;
    if (index + 1 >= 5) { void submitRun(outcomes); return; }
    setIndex((value) => value + 1);
    setReveal(null);
    setPicks([]);
    setLinePick(null);
    setDiagnosisId(null);
    setSecondsLeft(BLITZ_SECONDS);
    setLiveRoundMs(0);
    setRoundStartedAt(Date.now());
  }, [index, outcomes, reveal, submitRun]);

  const pickOption = useCallback((optionIndex: number) => {
    if (!current || reveal) return;
    playSelect();
    if (current.type === 'concept' && current.kind === 'msq') {
      setPicks((prev) => (prev.includes(optionIndex) ? prev.filter((i) => i !== optionIndex) : [...prev, optionIndex].sort((a, b) => a - b)));
    } else {
      setPicks([optionIndex]);
    }
  }, [current, reveal]);

  // Keyboard: 1-4 pick, Enter locks / advances.
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (reveal) {
        if (event.key === 'Enter') { event.preventDefault(); nextRound(); }
        return;
      }
      if (/^[1-4]$/.test(event.key)) {
        const option = Number(event.key) - 1;
        if (current && current.type !== 'flaw' && option < (current.options?.length || 0)) { event.preventDefault(); pickOption(option); }
        return;
      }
      if (event.key === 'Enter' && canLock) { event.preventDefault(); void lockRound(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canLock, current, lockRound, nextRound, phase, pickOption, reveal]);

  /* ------------------------------------------------------- ghost delta */
  // Compared only at completed-round boundaries: my cumulative active time vs
  // the sender's stored cumulative t, so reading time never fakes a lead.
  const ghost = useMemo(() => {
    if (!benchmark || !benchmark.t.length || outcomes.length === 0) return null;
    const i = Math.min(outcomes.length - 1, benchmark.t.length - 1);
    const myCum = outcomes.slice(0, i + 1).reduce((total, outcome) => total + outcome.ms, 0);
    const delta = (myCum - benchmark.t[i]) / 1000;
    if (Math.abs(delta) < 0.2) return { text: `Even after R${i + 1}`, tone: 'even' as const };
    if (delta > 0) return { text: `${benchmark.name} · R${i + 1} +${delta.toFixed(1)}s ahead`, tone: 'behind' as const };
    return { text: `You · R${i + 1} +${(-delta).toFixed(1)}s ahead`, tone: 'ahead' as const };
  }, [benchmark, outcomes]);

  /* --------------------------------------------------------- rematch */
  const rematch = () => {
    const nextSeed = generateDuelSeed();
    const next: DuelParams = { ...link, seed: nextSeed, b: undefined };
    setLink(next);
    setPhase('arrival');
    setBenchmark(null);
    setOutcomes([]);
    setReveal(null);
    setMyRun(null);
    setRunId(null);
    setStartToken(null);
    setClaimPreview(null);
    setClaimToken(null);
    setClaimResult(null);
    setClaimDismissed(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('duel', nextSeed);
      url.searchParams.delete('b');
      window.history.replaceState(null, '', url.toString());
    } catch { /* non-browser */ }
  };

  /* ------------------------------------------------------ share card */
  const verdict = useMemo(() => {
    if (!myRun) return 'DUEL COMPLETE';
    if (!benchmark) return myRun.score >= 4 ? 'STRONG RUN' : myRun.score >= 3 ? 'CLOSE RUN' : 'RUN LOGGED';
    if (myRun.score > benchmark.score) return 'YOU WON';
    if (myRun.score < benchmark.score) return 'CLOSE RUN';
    const diff = Math.round((benchmark.ms - myRun.ms) / 1000);
    if (diff > 0) return `YOU WON BY ${diff}s`;
    if (diff < 0) return 'CLOSE RUN';
    return 'TIED ON SCORE';
  }, [benchmark, myRun]);

  // In dev API is '' (same-origin proxy): fall back to this origin so shared
  // links stay absolute instead of turning into un-shareable relative paths.
  const shareOrigin = API || (typeof window !== 'undefined' ? window.location.origin : '');
  const shareLink = `${shareOrigin}/d/${link.seed}?w=${link.w}&f=${link.f}&p=${link.p}${runId ? `&b=${runId}` : ''}`;
  const [sharing, setSharing] = useState(false);
  const share = async () => {
    if (!myRun || sharing) return;
    setSharing(true);
    try {
      const blob = await renderDuelShareCard({
        seed: link.seed,
        world: universe.title,
        yourName: displayName,
        yourScore: myRun.score,
        yourMs: myRun.ms,
        rounds: outcomes.map((outcome) => ({ ok: outcome.ok })),
        opponent: benchmark ? { name: benchmark.name, score: benchmark.score, ms: benchmark.ms } : null,
        verdict,
        link: shareLink,
      });
      if (!blob) return;
      const file = new File([blob], `eduswarm-duel-${link.seed}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'EduSwarm Friendly Duel', text: verdict }); return; }
        catch { return; /* the user cancelled the share sheet */ }
      }
      downloadDuelCard(blob, link.seed);
      try { await navigator.clipboard.writeText(shareLink); toast({ text: 'Card downloaded and duel link copied.', tone: 'success' }); }
      catch { toast({ text: 'Card downloaded.', tone: 'success' }); }
    } finally {
      setSharing(false);
    }
  };
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`I scored ${myRun?.score ?? 0}/5 on an EduSwarm Friendly Duel (seed #${link.seed}). Beat me: ${shareLink}`)}`;

  /* ------------------------------------------------------- render */
  if (phase === 'arrival') {
    return (
      <DuelArrivalTicket
        params={link}
        worldLabel={universe.title}
        name={name}
        onNameChange={onNameChange}
        onAccept={startDuel}
        onExit={onExitToApp}
        roundsState={roundsState}
        roundsError={roundsError}
        benchmark={benchmark}
        benchmarkLoading={benchmarkLoading}
      />
    );
  }

  if (phase === 'showdown' && myRun) {
    return (
      <div className="duel-full duel-showdown-page">
        <div className="duel-full-inner">
          <div className="arena-ticket-wrap animate-rise">
            <article className="arena-ticket duel-showdown">
              <header className="duel-showdown-head">
                <span className="arena-ticket-eyebrow">Friendly Duel <i aria-hidden>·</i> Showdown</span>
                <span className="duel-stamp" data-tone={benchmark && myRun.score < benchmark.score ? 'muted' : 'gold'}>{verdict}</span>
              </header>

              <div className="duel-versus">
                <div className="duel-versus-col you">
                  <span className="arena-spec-label">You</span>
                  <b className="duel-versus-name">{displayName}</b>
                  <span className="duel-versus-score"><NumberFlow value={myRun.score} /> / 5</span>
                  <span className="duel-versus-time">{formatDuelClock(myRun.ms)}</span>
                </div>
                <span className="duel-versus-vs" aria-hidden>vs</span>
                <div className="duel-versus-col them">
                  <span className="arena-spec-label">Sender</span>
                  <b className="duel-versus-name">{benchmark?.name || 'Your friend'}</b>
                  <span className="duel-versus-score">{benchmark ? `${benchmark.score} / 5` : '—'}</span>
                  <span className="duel-versus-time">{benchmark ? formatDuelClock(benchmark.ms) : 'no target'}</span>
                </div>
              </div>

              <div className="arena-ticket-perf" aria-hidden />

              <div className="duel-showdown-body">
                <p className="arena-spec-label">Round by round</p>
                <div className="duel-round-strip" role="list">
                  {outcomes.map((outcome, i) => (
                    <button
                      key={i}
                      type="button"
                      role="listitem"
                      className={cx('duel-round-chip', outcome.ok ? 'ok' : 'bad', openRound === i && 'open')}
                      aria-expanded={openRound === i}
                      onClick={() => setOpenRound(openRound === i ? null : i)}
                    >
                      {outcome.ok ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
                      <span>R{i + 1}</span>
                      {benchmark?.ok?.[i] !== undefined && (
                        <small className={cx('duel-round-ghost', benchmark.ok[i] ? 'ok' : 'bad')}>
                          {benchmark.ok[i] ? '✓' : '✗'}
                        </small>
                      )}
                    </button>
                  ))}
                </div>
                {openRound !== null && outcomes[openRound] && (
                  <div className={cx('duel-round-detail', outcomes[openRound].ok ? 'ok' : 'bad')}>
                    <b>Round {openRound + 1} · {outcomes[openRound].ok ? 'won' : outcomes[openRound].timedOut ? 'timed out' : 'missed'} · {formatDuelClock(outcomes[openRound].ms)}</b>
                    {!outcomes[openRound].ok && outcomes[openRound].correctAnswer && (
                      <p><b>Correct:</b> {outcomes[openRound].correctAnswer}</p>
                    )}
                    {outcomes[openRound].explanation && <p>{outcomes[openRound].explanation}</p>}
                    {outcomes[openRound].note && <p className="duel-round-note">{outcomes[openRound].note}</p>}
                  </div>
                )}

                <div className="duel-showdown-actions">
                  <button type="button" className="btn btn-primary" onClick={() => void share()} disabled={sharing}>
                    <Share2 size={15} aria-hidden /> {sharing ? 'Rendering card…' : 'Share the scorecard'}
                  </button>
                  <a className="btn btn-secondary" href={whatsappHref} target="_blank" rel="noreferrer">
                    <Swords size={15} aria-hidden /> Send on WhatsApp
                  </a>
                  <button type="button" className="btn btn-secondary" onClick={rematch}>
                    Rematch (new seed)
                  </button>
                </div>

                <p className="duel-showdown-fine">
                  {submittingRun ? 'Saving your benchmark…' : runId ? 'Benchmark saved for 30 days.' : 'Played locally — the benchmark could not be saved.'}
                </p>
                <button type="button" className="duel-exit-link" onClick={onExitToApp}>
                  Save your duel record &amp; explore EduSwarm free <ArrowRight size={13} aria-hidden />
                </button>
              </div>
            </article>
          </div>
          {claimPreview && !claimDismissed && !claimResult?.alreadyClaimed && (
            <WaxSealCard
              preview={claimPreview}
              claimToken={claimToken}
              onSignIn={claimToken ? () => openSignIn(true) : undefined}
              onRematch={() => { try { window.open(whatsappHref, '_blank', 'noopener'); } catch { /* popup blocked */ } }}
              onDismiss={() => setClaimDismissed(true)}
            />
          )}
        </div>
      </div>
    );
  }

  /* ----------------------------------------------------------- playing */
  if (!current || !rounds) {
    return (
      <div className="duel-full">
        <div className="duel-full-inner">
          <p className="duel-loading">Dealing the rounds…</p>
        </div>
      </div>
    );
  }

  const isLast = index + 1 >= 5;
  return (
    <div className="duel-full duel-play">
      <div className="duel-play-shell">
        <header className="duel-play-top">
          <button type="button" className="duel-leave" onClick={() => setPhase('arrival')}>
            <ArrowLeft size={15} aria-hidden /> Leave
          </button>
          <RoundPips index={index} outcomes={outcomes} />
          <span className={cx('duel-clock', link.p === 'blitz' && secondsLeft <= 10 && 'warn')}>
            <Clock3 size={14} aria-hidden />
            {link.p === 'blitz' ? (
              <NumberFlow value={Math.max(0, secondsLeft)} format={{ minimumIntegerDigits: 2 }} />
            ) : (
              formatClock(Math.floor(activeMs / 1000))
            )}
            {link.p === 'blitz' && <span className="duel-clock-unit">s</span>}
          </span>
        </header>

        <div className="duel-play-meta">
          <span className="duel-round-label">Round {index + 1} of 5 · {current.type === 'concept' ? 'Concept' : current.type === 'flaw' ? 'Bug Autopsy' : 'Trace'}</span>
          {ghost && <span className={cx('duel-ghost', ghost.tone)}>{ghost.text}</span>}
        </div>

        {link.p === 'blitz' && (
          <div className="duel-timer-bar" aria-hidden>
            <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, secondsLeft / BLITZ_SECONDS))})` }} />
          </div>
        )}

        <main className="duel-round-card">
          <motion.div
            key={index}
            className="duel-round-slide"
            initial={reducedMotion ? false : { opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
          >
          {current.type === 'concept' && (
            <>
              <div className="duel-round-tags">
                <span className={cx('cc-kind-badge', current.kind === 'msq' && 'msq')}>
                  {current.kind === 'msq' ? 'MSQ · Select all that apply' : 'MCQ · One answer'}
                </span>
                <span className="duel-round-topic">{current.subject}{current.topic ? ` · ${current.topic}` : ''}</span>
              </div>
              <h1 className="duel-round-q">{current.question}</h1>
              <div className="duel-options" role={current.kind === 'msq' ? 'group' : 'radiogroup'} aria-label={current.kind === 'msq' ? 'Select all correct answers' : 'Choose one answer'}>
                {current.options.map((option, i) => {
                  const picked = picks.includes(i);
                  const isCorrect = Boolean(reveal) && (reveal?.correctIndices?.includes(i) ?? reveal?.correctIndex === i);
                  const isWrongPick = Boolean(reveal) && picked && !isCorrect;
                  return (
                    <button
                      key={i}
                      type="button"
                      role={current.kind === 'msq' ? 'checkbox' : 'radio'}
                      aria-checked={picked}
                      className={cx('duel-option', picked && 'selected', isCorrect && 'correct', isWrongPick && 'wrong', Boolean(reveal) && !isCorrect && !isWrongPick && 'dimmed')}
                      disabled={Boolean(reveal)}
                      onClick={() => pickOption(i)}
                    >
                      <span className={cx('duel-option-key', current.kind === 'msq' && 'square')}>
                        {current.kind === 'msq' && picked ? <Check size={12} aria-hidden /> : String.fromCharCode(65 + i)}
                      </span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {current.type === 'flaw' && (
            <>
              <h1 className="duel-round-q">{current.title}</h1>
              <p className="duel-hint">Tap the line that breaks.</p>
              <ol className="duel-code">
                {current.lines.map((line, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      className={cx(
                        'duel-code-line',
                        linePick === i + 1 && 'selected',
                        Boolean(reveal) && reveal?.correctIndex === i + 1 && 'buggy',
                        Boolean(reveal) && linePick === i + 1 && reveal?.correctIndex !== i + 1 && 'miss',
                      )}
                      disabled={Boolean(reveal)}
                      onClick={() => { setLinePick(i + 1); playSelect(); }}
                    >
                      <span className="duel-code-num">{i + 1}</span>
                      <code>{line || ' '}</code>
                    </button>
                  </li>
                ))}
              </ol>
              {current.diagnoses.length > 0 && !reveal && (
                <div className="duel-diag">
                  <span className="arena-spec-label">Root cause (optional)</span>
                  <div className="duel-diag-chips">
                    {current.diagnoses.map((diagnosis) => (
                      <button
                        key={diagnosis.id}
                        type="button"
                        className="duel-diag-chip"
                        aria-pressed={diagnosisId === diagnosis.id}
                        onClick={() => setDiagnosisId(diagnosisId === diagnosis.id ? null : diagnosis.id)}
                      >
                        {diagnosis.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {current.type === 'trace' && (
            <>
              <h1 className="duel-round-q">{current.title}</h1>
              <pre className="duel-trace-code">
                {current.code.split('\n').map((line, i) => (
                  <span key={i} className={cx('duel-trace-line', i + 1 === current.breakpointLine && 'breakpoint')}>
                    <span className="duel-code-num">{i + 1}</span>
                    <code>{line || ' '}</code>
                  </span>
                ))}
              </pre>
              <p className="duel-hint">
                ● L{current.breakpointLine} is the breakpoint. Commit to the exact state before the stepper unlocks.
              </p>
              <div className="duel-options" role="radiogroup" aria-label="Predict the output">
                {current.options.map((option, i) => {
                  const picked = picks.includes(i);
                  const isCorrect = Boolean(reveal) && reveal?.correctIndex === i;
                  const isWrongPick = Boolean(reveal) && picked && !isCorrect;
                  return (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      className={cx('duel-option', picked && 'selected', isCorrect && 'correct', isWrongPick && 'wrong', Boolean(reveal) && !isCorrect && !isWrongPick && 'dimmed')}
                      disabled={Boolean(reveal)}
                      onClick={() => pickOption(i)}
                    >
                      <span className="duel-option-key">{String.fromCharCode(65 + i)}</span>
                      <span className="duel-trace-option">{option}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {!reveal && (
            <div className="duel-lock-row">
              <span className="duel-keys-hint">1–4 pick · Enter locks</span>
              <button type="button" className="btn btn-primary duel-lock" disabled={!canLock || busy} onClick={() => void lockRound()}>
                {busy ? 'Checking…' : current.type === 'flaw' ? 'Inspect line' : current.type === 'trace' ? 'Lock prediction' : 'Lock answer'}
                <ArrowRight size={15} aria-hidden />
              </button>
            </div>
          )}

          {reveal && (
            <div className={cx('duel-reveal', reveal.ok ? 'ok' : 'bad')} role="status">
              <div className="duel-reveal-head">
                {reveal.ok ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
                <span>{reveal.ok ? 'Round won' : reveal.timedOut ? 'Time — round lost' : 'Missed'}</span>
                <small>{formatDuelClock(reveal.ms)}</small>
              </div>
              {!reveal.ok && reveal.correctAnswer && (
                <p className="duel-reveal-answer"><b>Correct:</b> {reveal.correctAnswer}</p>
              )}
              {reveal.explanation && <p>{reveal.explanation}</p>}
              {reveal.note && <p className="duel-reveal-note">{reveal.note}</p>}
              <div className="duel-reveal-foot">
                <span className="duel-reveal-tally">{outcomes.filter((outcome) => outcome.ok).length} won so far</span>
                <button type="button" className="btn btn-primary" onClick={nextRound}>
                  {isLast ? 'See the showdown' : 'Next round'} <ArrowRight size={15} aria-hidden />
                </button>
              </div>
            </div>
          )}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
