/**
 * Flashcards — the recall hall.
 *
 * One card in the air at a time. Say the answer before you turn it over, then
 * grade honestly; FSRS decides when it comes back. The only chrome is the deck
 * progress and the four grades.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Check, Layers, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet, apiPost } from '../lib/api';
import { cx } from '../lib/format';
import { haptic } from '../lib/haptics';
import { sfx } from '../lib/sound';
import { massBurst } from '../motion/burst';
import { NumberTicker, SPRING } from '../motion/primitives';
import { Button, Chip, EmptyState, Select, Skeleton, useToast } from '../components/ui';
import { RingLabel } from '../components/noosphere';
import { PlainText } from '../components/RichText';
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
    // The four grades have four voices: Again is a thud, Easy is the top of
    // the ladder. Good and Easy also throw a little mass off the card.
    sfx(quality >= 3 ? 'correct' : 'wrong', Math.max(0, quality - 1));
    if (quality >= 3) {
      const node = document.querySelector('.recall-stage') || document.querySelector('.flip-card');
      const rect = node?.getBoundingClientRect();
      massBurst(rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 }, quality === 4 ? 'gold' : 'good');
    }
    try {
      await apiPost('/api/flashcards/review', { cardKey: card.cardKey, topicId: card.topicId, question: card.question, answer: card.answer, quality });
      void refresh();
    } catch (error) {
      setQueue((prev) => [card, ...prev]);
      setDone((value) => Math.max(0, value - 1));
      setFlipped(true);
      toast({ text: (error as Error).message || 'That grade did not save.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }, [busy, card, flipped, refresh, toast]);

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

  const studyTopic = async () => {
    if (!deckTopic || deckBusy) return;
    setDeckBusy(true);
    try {
      const pack = await apiGet(`/api/learning/content/${encodeURIComponent(deckTopic)}`);
      const cards: Card[] = (pack.flashcards || []).map((item: { question: string; answer: string }) => ({
        cardKey: `${deckTopic}:${item.question}`, topicId: deckTopic, question: item.question, answer: item.answer, fresh: true,
      }));
      if (!cards.length) { toast({ text: 'That chapter has no cards yet.', tone: 'error' }); return; }
      setQueue(cards);
      setTotal(cards.length);
      setDone(0);
      setFlipped(false);
    } catch (error) {
      toast({ text: (error as Error).message || 'That deck could not open.', tone: 'error' });
    } finally {
      setDeckBusy(false);
    }
  };

  const remaining = Math.max(total, done + queue.length);
  const progress = remaining ? done / remaining : 0;

  if (guest) {
    return (
      <div className="recall">
        <div className="recall-plate">
          <span className="recall-plate-glyph" aria-hidden><Layers size={22} /></span>
          <p className="mono">recall hall</p>
          <h1>Cards need an account</h1>
          <p className="dim" style={{ maxWidth: '42ch' }}>Sign in and the cards from your chapters come back on a spaced schedule — right before you would forget them.</p>
          <Button icon={<Lock size={14} />} onClick={() => openSignIn(true)}>Sign in free</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="recall">
      <header className="recall-head">
        <div>
          <p className="mono">recall hall · fsrs-5</p>
          <h1>Turn the card over</h1>
        </div>
        <div className="recall-head-stats">
          <span className="instrument"><b className="num"><NumberTicker value={queue.length} /></b><small>left</small></span>
          <span className="instrument"><b className="num">{done}</b><small>graded</small></span>
          <RingLabel value={progress * 100} size={48} stroke={4} />
        </div>
      </header>

      {forecast && forecast.projectedRetention !== null && (
        <div className="recall-forecast">
          <Sparkles size={14} />
          <p>
            Exam-day recall <b>{forecast.projectedRetention}%</b>
            {forecast.dueToday > 0 ? <> → <b>{forecast.projectedIfDueCleared}%</b> if you clear today’s {forecast.dueToday} due</> : ' — nothing due today'}
            {forecast.examDate ? ` · ${forecast.horizonDays} days out` : ''}
          </p>
        </div>
      )}

      {loading ? (
        <div className="recall-stage"><Skeleton kind="card" style={{ height: 320 }} /></div>
      ) : card ? (
        <div className="recall-stage">
          <div className="recall-meta">
            <Chip tone={card.fresh ? 'accent' : 'moss'}>{card.fresh ? 'New card' : 'Due now'}</Chip>
            {topicTitle && <span className="dim truncate" style={{ fontSize: 12.5 }}>{topicTitle}</span>}
            <span className="grow" />
            <span className="mono">{done + 1} / {remaining}</span>
          </div>

          <motion.div
            key={card.cardKey}
            className="recall-drag"
            drag={reduced || !flipped || busy ? false : 'x'}
            dragMomentum={false}
            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
            dragElastic={0.55}
            onDragEnd={(_, info) => {
              if (info.offset.x > 110 || info.velocity.x > 800) void grade(4);
              else if (info.offset.x < -110 || info.velocity.x < -800) void grade(1);
            }}
          >
            <button
              type="button"
              className={cx('flip-card', flipped && 'flipped')}
              aria-pressed={flipped}
              aria-label={flipped ? `Answer: ${card.answer}. Activate to flip back.` : `Question: ${card.question}. Activate to flip.`}
              onClick={() => { haptic('select'); sfx(!flipped ? 'pick' : 'tap'); setFlipped((value) => !value); }}
            >
              <span className="flip-inner">
                <span className={cx('flip-face front', card.question.length > 140 && 'long')} aria-hidden={flipped}>
                  <span className="flip-eyebrow mono">question</span>
                  <strong><PlainText text={card.question} /></strong>
                  <span className="flip-hint">space or tap to turn</span>
                </span>
                <span className={cx('flip-face back', card.answer.length > 140 && 'long')} aria-hidden={!flipped}>
                  <span className="flip-eyebrow mono">answer</span>
                  <strong><PlainText text={card.answer} /></strong>
                  <span className="flip-hint">grade your recall below</span>
                </span>
              </span>
            </button>
          </motion.div>

          <div className="recall-grades" role="group" aria-label="Grade your recall">
            {GRADES.map((item) => (
              <button
                key={item.label}
                type="button"
                className={cx('recall-grade', item.tone)}
                disabled={!flipped || busy}
                onClick={() => void grade(item.quality)}
              >
                <span className="recall-grade-key mono">{item.key}</span>
                <b>{item.label}</b>
                <small>{nextInterval(card, item.quality)}</small>
              </button>
            ))}
          </div>
          <p className="recall-keys mono">
            <kbd className="kbd">space</kbd> flip · <kbd className="kbd">1</kbd>–<kbd className="kbd">4</kbd> grade{!flipped ? ' · turn the card first' : reduced ? '' : ' · or swipe'}
          </p>
        </div>
      ) : (
        <div className="recall-done">
          <div className="recall-plate">
            <span className="recall-plate-glyph" aria-hidden><Check size={22} /></span>
            <h2>{done ? 'Stack cleared.' : 'Clear sky — nothing due.'}</h2>
            <p className="dim" style={{ maxWidth: '44ch' }}>
              {done ? `${done} card${done === 1 ? '' : 's'} graded this session. They return right before you would forget them.` : 'Nothing is scheduled right now. Pull a chapter’s deck in, or come back tomorrow.'}
            </p>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button variant="soft" icon={<RotateCcw size={14} />} onClick={load}>Check again</Button>
              <Button variant="ghost" icon={<ArrowLeft size={14} />} onClick={() => navigate('dashboard')}>Back to orbit</Button>
            </div>
          </div>

          <div className="recall-picker">
            <p className="mono">pull a deck in</p>
            <Select label="Chapter" value={deckTopic} onChange={(event) => setDeckTopic(event.target.value)}>
              {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
            </Select>
            <Button variant="primary" icon={<Layers size={14} />} disabled={deckBusy || !deckTopic} onClick={() => void studyTopic()}>
              {deckBusy ? 'Opening…' : 'Open the deck'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
