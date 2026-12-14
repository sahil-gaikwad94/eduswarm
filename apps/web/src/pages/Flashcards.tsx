/**
 * Flashcards — loot. One chest, one honest grade. The scheduler only works
 * when the grade is honest, so the screen stays out of the way: recall, open,
 * grade, next.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Layers, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet, apiPost } from '../lib/api';
import { cx } from '../lib/format';
import { haptic } from '../lib/haptics';
import { motion, useReducedMotion } from 'framer-motion';
import { Odometer } from '../motion/primitives';
import { Dots } from '../motion/primitives';
import { SubjectIcon } from '../components/SubjectIcon';
import { Button, Card, Empty, Skeleton, useToast } from '../components/primitives';
import { PlainText } from '../components/RichText';
import { ArtStage } from '../components/ArtStage';
import { formatInterval, fsrsPreviewIntervalDays } from '../lib/fsrs';
import { loadDueSnapshot, saveDueSnapshot } from '../lib/offline';

type Card = {
  cardKey: string; topicId: string; question: string; answer: string; fresh: boolean;
  efactor?: number; intervalDays?: number; repetitions?: number;
  difficulty?: number; stability?: number; state?: string;
};

const GRADES = [
  { quality: 1, label: 'Again', hint: 'Forgot it', key: '1', tone: 'again' },
  { quality: 3, label: 'Hard', hint: 'Struggled', key: '2', tone: 'hard' },
  { quality: 4, label: 'Good', hint: 'Recalled', key: '3', tone: 'good' },
  { quality: 5, label: 'Easy', hint: 'Instant', key: '4', tone: 'easy' },
];

/** Mirrors the server's FSRS-5 so the learner sees when a card comes back. */
function nextInterval(card: Card, quality: number): string {
  return formatInterval(fsrsPreviewIntervalDays(card, quality));
}

export function Flashcards() {
  const { topics, selected, guest, user, openSignIn, navigate, refresh, dashboard } = useApp();
  const { toast } = useToast();
  const reduced = useReducedMotion();
  const [queue, setQueue] = useState<Card[]>([]);
  const [total, setTotal] = useState(0);
  const [done, setDone] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(!guest);
  const [busy, setBusy] = useState(false);
  const [deckTopic, setDeckTopic] = useState(selected?.id || topics[0]?.id || '');
  const [deckBusy, setDeckBusy] = useState(false);

  const load = useCallback(() => {
    if (guest) return;
    setLoading(true);
    setDone(0);
    setFlipped(false);
    apiGet('/api/flashcards/due?limit=30')
      .then((data) => {
        void saveDueSnapshot(data, user?.id || 'guest');
        setQueue(data.due || []);
        setTotal((data.dueCount || 0) + (data.freshCount || 0));
      })
      .catch(async () => {
        const cached = await loadDueSnapshot<any>(user?.id || 'guest');
        if (cached) {
          setQueue(cached.due || []);
          setTotal((cached.dueCount || 0) + (cached.freshCount || 0));
        }
      })
      .finally(() => setLoading(false));
  }, [guest, user?.id]);

  const forecast = dashboard?.memory?.examForecast;
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (selected?.id) setDeckTopic(selected.id); }, [selected?.id]);

  const card = queue[0];
  const topicTitle = useMemo(() => topics.find((topic) => topic.id === card?.topicId)?.title, [topics, card?.topicId]);

  const grade = useCallback(async (quality: number) => {
    if (!card || busy || !flipped) return;
    setBusy(true);
    setQueue((prev) => prev.slice(1));
    setDone((value) => value + 1);
    setFlipped(false);
    haptic(quality < 3 ? 'medium' : 'success');
    try {
      await apiPost('/api/flashcards/review', { cardKey: card.cardKey, topicId: card.topicId, question: card.question, answer: card.answer, quality });
      void refresh();
    } catch (e) {
      // Roll the optimistic dequeue back: a failed save must not eat the card.
      setQueue((prev) => [card, ...prev]);
      setDone((value) => Math.max(0, value - 1));
      setFlipped(true);
      toast({ text: (e as Error).message || 'That grade did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }, [busy, card, flipped, refresh, toast]);

  // Space flips; 1–4 grade, but only once the answer is on screen.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey || !card) return;
      if (event.key === ' ' || event.key === 'Enter') {
        if (target?.closest('button, a')) return;
        event.preventDefault();
        setFlipped((value) => !value);
        return;
      }
      const choice = GRADES.find((item) => item.key === event.key);
      if (choice && flipped) { event.preventDefault(); void grade(choice.quality); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, flipped, grade]);

  /** Pull a topic's authored cards into this session when the queue is empty. */
  const studyTopic = async () => {
    if (!deckTopic || deckBusy) return;
    setDeckBusy(true);
    try {
      const pack = await apiGet(`/api/learning/content/${encodeURIComponent(deckTopic)}`);
      const cards: Card[] = (pack.flashcards || []).map((item: { question: string; answer: string }) => ({
        cardKey: `${deckTopic}:${item.question}`, topicId: deckTopic, question: item.question, answer: item.answer, fresh: true,
      }));
      if (!cards.length) { toast({ text: 'That place has no cards yet.', tone: 'error' }); return; }
      setQueue(cards);
      setTotal(cards.length);
      setDone(0);
      setFlipped(false);
    } catch (e) {
      toast({ text: (e as Error).message || 'We could not open that deck.', tone: 'error' });
    } finally {
      setDeckBusy(false);
    }
  };

  const progress = total ? done / total : 0;

  return (
    <>
      <ArtStage art="loot" view="right" className="practice-stage">
        <div className="stage-content practice-hero">
          <div className="practice-hero-text">
            <p className="stage-eyebrow">Flashcards · spaced repetition</p>
            <h1 className="stage-title">Recall, then grade the haul</h1>
            <p className="stage-sub">Say the answer aloud, then grade yourself. Cards return on a spaced schedule.</p>
            {forecast && forecast.projectedRetention !== null && (
              <p className="stage-sub forecast-line" role="status">
                Exam-day recall: <b>{forecast.projectedRetention}%</b>
                {forecast.dueToday > 0 ? <> → <b>{forecast.projectedIfDueCleared}%</b> if you finish today’s {forecast.dueToday} due cards</> : ' — nothing due today'}
                {forecast.examDate ? ` · ${forecast.horizonDays} days to your exam` : ''}.
              </p>
            )}
          </div>
          <p className="stage-num">{queue.length}<span>chests left</span></p>
          <div className="stage-chips">
            <span className="stage-chip"><Layers size={15} /> {queue.length} cards left</span>
            <span className="stage-chip"><Check size={15} /> {done} reviewed</span>
            <span className="stage-chip"><Sparkles size={15} /> +{done * 4} XP</span>
          </div>
        </div>
      </ArtStage>

      {guest ? (
        <Card>
          <Empty
            icon={<Lock size={26} />}
            title="Flashcards need an account"
            text="Sign in and the cards from your places come back on a spaced schedule."
            action={<Button onClick={() => openSignIn(true)}>Sign in free</Button>}
          />
        </Card>
      ) : loading ? (
        <Card className="flashcard-shell" aria-busy="true" aria-label="Loading your review queue">
          <Skeleton kind="pill" />
          <Skeleton kind="card" />
          <Skeleton />
        </Card>
      ) : card ? (
        <div className="flashcard-shell animate-rise">
          <div className="flashcard-progress">
            <span className={cx('pill', card.fresh ? 'pill-accent' : 'pill-gold')}>{card.fresh ? 'New chest' : 'Due chest'}</span>
            {topicTitle && <span className="dim" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><SubjectIcon title={topicTitle} style={{ width: 15, height: 15, flex: 'none' }} />{topicTitle}</span>}
            <span className="grow" />
            <span className="num"><Odometer value={done} /> / {Math.max(total, done + queue.length)}</span>
          </div>
          <div className="flashcard-dots-row">
            <Dots total={Math.max(total, done + queue.length)} current={done} size="sm" ariaLabel={`Cards opened: ${done} of ${Math.max(total, done + queue.length)}`} />
            <span className="muted" role="status">{Math.round(progress * 100)}% through the postcard stack</span>
          </div>

          <motion.div
            key={card.cardKey}
            className="src-flash-drag"
            drag={reduced || !flipped || busy ? false : 'x'}
            dragMomentum={false}
            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x > 110 || info.velocity.x > 800) void grade(4);
              else if (info.offset.x < -110 || info.velocity.x < -800) void grade(1);
            }}
          >
          <button
            type="button"
            className={cx('flashcard', flipped && 'flipped')}
            aria-pressed={flipped}
            aria-label={flipped ? `Card back: ${card.answer}. Activate to flip back to the front.` : `Card front: ${card.question}. Activate to flip.`}
            onClick={() => { haptic('select'); setFlipped((value) => !value); }}
          >
            <span className="flashcard-inner">
              <span className={cx('flashcard-face front', card.question.length > 140 && 'long')} aria-hidden={flipped}>
                <small>Question</small>
                <strong><PlainText text={card.question} /></strong>
                <em>Tap or press Space to open</em>
              </span>
              <span className={cx('flashcard-face back', card.answer.length > 140 && 'long')} aria-hidden={!flipped}>
                <small>Answer</small>
                <strong><PlainText text={card.answer} /></strong>
                <em>Grade your recall below</em>
              </span>
            </span>
          </button>
          </motion.div>

          <div className="srs-grades" role="group" aria-label="Grade your recall">
            {GRADES.map((item) => (
              <button
                key={item.label}
                type="button"
                className={cx('srs-grade', item.tone)}
                disabled={!flipped || busy}
                onClick={() => void grade(item.quality)}
              >
                <span className="srs-key" aria-hidden>{item.key}</span>
                <b>{item.label}</b>
                <small>{item.hint} · {nextInterval(card, item.quality)}</small>
              </button>
            ))}
          </div>
          <p className="muted keys-hint">
            <kbd className="kbd">Space</kbd> flip · <kbd className="kbd">1</kbd>–<kbd className="kbd">4</kbd> grade{!flipped ? ' (flip the card first)' : ''}{flipped && !reduced ? ' · or swipe right for Good, left for Again' : ''}
          </p>
        </div>
      ) : (
        <div className="flashcard-done">
          <Card>
            <Empty
              icon={<Check size={26} />}
              title={done ? 'Session complete.' : 'Nothing due'}
              text={done
                ? `You reviewed ${done} card${done === 1 ? '' : 's'} this session. They will return before you forget.`
                : 'Nothing due right now. Study a topic below, or start a new chapter to add more cards.'}
              action={(
                <div className="row wrap">
                  <Button variant="secondary" icon={<RotateCcw size={16} />} onClick={load}>Check again</Button>
                  <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => navigate('lesson')}>Back to the trail</Button>
                </div>
              )}
            />
          </Card>

          <Card className="deck-picker">
            <p className="eyebrow">Study a topic now</p>
            <h2>Pull a place’s cards into this session</h2>
            <label className="field">
              <span className="field-label">Place</span>
              <select className="select" value={deckTopic} onChange={(event) => setDeckTopic(event.target.value)}>
                {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
              </select>
            </label>
            <Button variant="soft" icon={<Layers size={16} />} disabled={deckBusy || !deckTopic} onClick={() => void studyTopic()}>
              {deckBusy ? 'Opening…' : 'Start these cards'}
            </Button>
          </Card>
        </div>
      )}
    </>
  );
}
