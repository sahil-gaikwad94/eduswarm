/**
 * Repairs & Papers (Arena Practice, Step 4).
 *
 * Top half: the Undertow repair stack — FSRS-6 spaced reviews (`/api/flashcards/*`)
 * shown as a max-3 swipeable card stack with live next-interval previews.
 * Bottom half: Timed Papers, the upgraded mock runner (`PapersRunner`) with MSQ
 * support, Blind Mode, the 4-quadrant autopsy and one-tap Undertow minting.
 *
 * Tone is deliberately humane: a missed day is a nudge, never a lost heart.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Layers, Lock, RotateCw, Sparkles, Wrench } from 'lucide-react';
import { useApp } from '../../app/store';
import { apiGet, apiPost } from '../../lib/api';
import { formatInterval, fsrsPreviewIntervalDays } from '../../lib/fsrs';
import { playMiss, playPass, playSelect } from '../../lib/arenaSound';
import { Button, Empty, Skeleton, useToast } from '../../components/primitives';
import { cx } from '../../lib/format';
import { PapersRunner } from '../../pages/Practice';

type UndertowCard = {
  cardKey: string;
  topicId: string;
  question: string;
  answer: string;
  fresh?: boolean;
  intervalDays?: number;
  repetitions?: number;
  difficulty?: number;
  stability?: number;
  state?: string;
  nextDueAt?: string;
  lastReviewAt?: string | null;
  updatedAt?: string;
};

const GRADES = [
  { quality: 1, label: 'Again', hint: 'rebuild' },
  { quality: 3, label: 'Hard', hint: 'shaky' },
  { quality: 4, label: 'Good', hint: 'solid' },
  { quality: 5, label: 'Easy', hint: 'automatic' },
] as const;

function StackCard({
  card, depth, revealed, onReveal, onGrade, busy,
}: {
  card: UndertowCard; depth: number; revealed: boolean;
  onReveal: () => void; onGrade: (quality: number) => void; busy: boolean;
}) {
  const reduced = useReducedMotion();
  const top = depth === 0;
  return (
    <motion.article
      className={cx('rp-card', `depth-${depth}`, top && 'top')}
      style={{ zIndex: 3 - depth }}
      aria-hidden={!top}
      drag={top && !reduced ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.5}
      onDragEnd={(_, info) => {
        if (!top || busy) return;
        if (info.offset.x < -90) onGrade(1);
        else if (info.offset.x > 90) onGrade(4);
      }}
      inert={!top ? true : undefined}
    >
      <div className="rp-card-top">
        <span className="rp-card-eyebrow">
          {card.fresh ? 'Fresh card' : 'In the undertow'}
          {typeof card.state === 'string' && card.state !== 'new' ? ` · ${card.state}` : ''}
        </span>
        {depth === 0 && <span className="rp-card-count">top</span>}
      </div>
      <p className="rp-card-q">{card.question}</p>
      {top && (revealed ? (
        <div className="rp-card-a" role="status">
          <span className="rp-card-label">Answer</span>
          <p>{card.answer}</p>
        </div>
      ) : (
        <button type="button" className="rp-reveal" onClick={onReveal}>
          <Sparkles size={15} aria-hidden /> Show answer
        </button>
      ))}
      {top && revealed && (
        <div className="rp-grades" role="group" aria-label="Grade this recall">
          {GRADES.map((grade) => (
            <button
              key={grade.quality}
              type="button"
              className={cx('rp-grade', `q-${grade.quality}`)}
              onClick={() => onGrade(grade.quality)}
              disabled={busy}
            >
              <b>{grade.label}</b>
              <span>{formatInterval(fsrsPreviewIntervalDays(card, grade.quality))}</span>
              <small>{grade.hint}</small>
            </button>
          ))}
        </div>
      )}
    </motion.article>
  );
}

export function UndertowRepairs() {
  const { guest, openSignIn, dashboard, navigate } = useApp();
  const { toast } = useToast();
  const [cards, setCards] = useState<UndertowCard[]>([]);
  const [totals, setTotals] = useState({ due: 0, fresh: 0 });
  const [loading, setLoading] = useState(!guest);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Synchronous guard: two fast clicks (or a swipe + click) would otherwise
  // both see busy=false before React re-renders and review the same card twice.
  const busyRef = useRef(false);
  const [reviewed, setReviewed] = useState(0);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const data = await apiGet('/api/flashcards/due?limit=12');
      setCards((data.due || []) as UndertowCard[]);
      setTotals({ due: Number(data.dueCount) || 0, fresh: Number(data.freshCount) || 0 });
      setRevealed(false);
    } catch (e) {
      setError((e as Error).message || 'The repair stack could not be loaded.');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!guest) void load();
  }, [guest, load]);

  const grade = async (quality: number) => {
    const card = cards[0];
    if (!card || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    playSelect();
    try {
      await apiPost('/api/flashcards/review', {
        cardKey: card.cardKey,
        topicId: card.topicId,
        question: card.question,
        answer: card.answer,
        quality,
      });
      if (quality === 1) playMiss();
      else playPass();
      setReviewed((n) => n + 1);
      setRevealed(false);
      const rest = cards.slice(1);
      setCards(rest);
      setTotals((prev) => ({ ...prev, due: Math.max(0, prev.due - 1) }));
      // Refill only when the visible stack runs dry, so the deck never flashes.
      if (rest.length === 0) void load(true);
    } catch (e) {
      toast({ text: (e as Error).message || 'That review could not be saved.', tone: 'error' });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (guest) {
    return (
      <Empty
        icon={<Lock size={26} />}
        title="Repairs are saved to your account"
        text="The Undertow reschedules what you missed with FSRS-6. Sign in to keep your card history across devices."
        action={<Button onClick={() => openSignIn(true)}>Sign in free</Button>}
      />
    );
  }

  if (loading) {
    return (
      <div className="rp-stack" aria-busy="true">
        <Skeleton kind="title" />
        <Skeleton kind="card" />
        <Skeleton kind="line" />
      </div>
    );
  }

  if (error) {
    return (
      <Empty
        icon={<RotateCw size={26} />}
        title="The repair stack could not be loaded"
        text={error}
        action={<Button variant="secondary" onClick={() => void load()}>Retry</Button>}
      />
    );
  }

  if (!cards.length) {
    return (
      <div className="rp-empty">
        <p className="rp-empty-title">Nothing pulling sideways right now.</p>
        <p className="rp-empty-sub">
          {reviewed > 0
            ? `You cleared ${reviewed} card${reviewed === 1 ? '' : 's'}. The next batch surfaces when its memory trace fades.`
            : 'Every due card is scheduled for later. Misses from papers and Concept Check land here automatically.'}
        </p>
        <div className="row wrap" style={{ gap: 8 }}>
          <Button variant="secondary" icon={<Wrench size={15} />} onClick={() => navigate('mistakes')}>
            Mistake notebook{dashboard?.mistakes ? ` · ${dashboard.mistakes}` : ''}
          </Button>
          <Button variant="ghost" icon={<RotateCw size={15} />} onClick={() => void load()}>Check again</Button>
        </div>
      </div>
    );
  }

  const ready = Math.max(cards.length, totals.due + totals.fresh);
  return (
    <div className="rp-undertow">
      <p className="rp-humane">
        <b>{ready} concept{ready === 1 ? '' : 's'} ready for a quick refresh.</b>{' '}
        No streak to break here — just memories nudging you to look again.
      </p>
      <div className="rp-stack">
        {[...cards.slice(0, 3)].reverse().map((card, i) => {
          const depth = Math.min(2, cards.slice(0, 3).length - 1 - i);
          return (
            <StackCard
              key={card.cardKey}
              card={card}
              depth={depth}
              revealed={depth === 0 && revealed}
              onReveal={() => { setRevealed(true); playSelect(); }}
              onGrade={(quality) => void grade(quality)}
              busy={busy}
            />
          );
        })}
      </div>
      <div className="rp-undertow-foot">
        <span className="muted">
          {reviewed} reviewed this session · swipe left for Again, right for Good
        </span>
        <Button size="sm" variant="ghost" icon={<Layers size={14} />} onClick={() => void load()}>Reload stack</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- the page */

export function RepairsPapers() {
  const [examActive, setExamActive] = useState(false);
  return (
    <div className={cx('rp-wrap', examActive && 'exam-active')}>
      {!examActive && (
        <section className="rp-section" aria-labelledby="rp-undertow-title">
          <header className="rp-section-head">
            <div>
              <p className="eyebrow">Undertow repairs · FSRS-6</p>
              <h2 className="rp-h2" id="rp-undertow-title">What the tide brought back</h2>
              <p className="rp-sub">Spaced repair of everything you missed. Grade honestly and the schedule does the rest.</p>
            </div>
            <span className="rp-section-code" aria-hidden>RP-01</span>
          </header>
          <UndertowRepairs />
        </section>
      )}

      {!examActive && <div className="rp-divider" aria-hidden />}

      <section className={cx('rp-section', examActive && 'rp-section-exam')} aria-labelledby="rp-papers-title">
        {!examActive && (
          <header className="rp-section-head">
            <div>
              <p className="eyebrow">Timed papers · negative marking</p>
              <h2 className="rp-h2" id="rp-papers-title">Cross the open water</h2>
              <p className="rp-sub">A real paper against the clock. MSQ items carry no negative marking; wrong MCQs cost −⅓.</p>
            </div>
            <span className="rp-section-code" aria-hidden>RP-02</span>
          </header>
        )}
        <PapersRunner onExam={setExamActive} />
      </section>
    </div>
  );
}

export default RepairsPapers;
