/** Self-graded flashcards. Backs are real content from the API (not hidden answers). */
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { cx } from '../../lib/format';
import { Dots, NumberTicker } from '../../motion/primitives';
import { Button } from '../primitives';
import { CitationChips } from './shared';
import type { PublicArtifact, QuizAttemptResponse } from './types';

export function FlashcardDeck({ artifact, onCitation }: {
  artifact: PublicArtifact;
  onCitation?: (ref: string) => void;
}) {
  const cards = artifact.content?.cards || [];
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [grades, setGrades] = useState<Array<boolean | null>>(() => cards.map(() => null));
  const [result, setResult] = useState<QuizAttemptResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reduced = useReducedMotion();
  const flipRef = useRef<HTMLButtonElement | null>(null);
  const card = cards[index];
  const gradedCount = grades.filter((g) => g !== null).length;

  useEffect(() => { setFlipped(false); }, [index]);

  if (!cards.length || !card) {
    return <p className="muted">This deck has no cards. Open the source to read the material it was built from.</p>;
  }

  const move = (delta: number) => {
    setIndex((prev) => Math.min(cards.length - 1, Math.max(0, prev + delta)));
  };

  const grade = (known: boolean) => {
    setGrades((prev) => prev.map((g, i) => (i === index ? known : g)));
    if (index < cards.length - 1) setIndex(index + 1);
  };

  const submit = async () => {
    if (busy || gradedCount < cards.length) return;
    setBusy(true);
    setError('');
    try {
      const answers = cards.map((_, i) => ({ known: Boolean(grades[i]) }));
      const data = (await apiPost(`/api/artifacts/${encodeURIComponent(artifact.id)}/attempts`, { answers })) as QuizAttemptResponse;
      setResult(data);
    } catch (e) {
      setError((e as Error)?.message || 'Your review could not be saved — please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    const knownCount = result.results.filter((r) => r.known).length;
    return (
      <div className="src-flash-summary" role="status">
        <h3>Review saved</h3>
        <p>{knownCount} of {result.total} marked known. {result.feedback}</p>
        <Button variant="secondary" icon={<RotateCcw size={15} aria-hidden />} onClick={() => { setResult(null); setGrades(cards.map(() => null)); setIndex(0); }}>
          Review again
        </Button>
      </div>
    );
  }

  return (
    <div className="src-flash">
      <div className="src-flash-progress">
        <p className="muted" role="status">Card <NumberTicker value={index + 1} /> of {cards.length} · {gradedCount} graded</p>
        <Dots total={cards.length} current={gradedCount} ariaLabel="Cards graded" />
      </div>
      <div className="src-flash-stage">
        {index < cards.length - 1 && <div className="src-flash-peek" aria-hidden />}
        <motion.div
          key={index}
          className="src-flash-drag"
          drag={reduced ? false : 'x'}
          dragMomentum={false}
          dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
          dragElastic={0.6}
          onDragEnd={(_, info) => {
            if (info.offset.x > 110 || info.velocity.x > 800) grade(true);
            else if (info.offset.x < -110 || info.velocity.x < -800) grade(false);
          }}
        >
          <button
            ref={flipRef}
            type="button"
            className="src-flash-card src-flash-scene"
            onClick={() => setFlipped((v) => !v)}
            aria-pressed={flipped}
            aria-label={flipped ? `Card ${index + 1} back: ${card.back}. Activate to see the front.` : `Card ${index + 1} front: ${card.front}. Activate to flip.`}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
              if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
            }}
          >
            <span className={cx('src-flash-inner', flipped && 'flipped')}>
              <span className="src-flash-face" aria-hidden={flipped}>
                <span className="src-flash-side">Question</span>
                <span className="src-flash-text">{card.front}</span>
                <span className="src-flash-hint">Activate to flip</span>
              </span>
              <span className="src-flash-face src-flash-back" aria-hidden={!flipped}>
                <span className="src-flash-side">Answer</span>
                <span className="src-flash-text">{card.back}</span>
                <span className="src-flash-hint">Activate to flip back</span>
              </span>
            </span>
          </button>
        </motion.div>
      </div>
      {!reduced && <p className="muted">Swipe right for Known, left for Still learning — or use the buttons below.</p>}
      <CitationChips refs={card.claimRefs} onCitation={onCitation} label={`Source passages for card ${index + 1}`} />
      {error && <p className="composer-notice" role="alert">{error}</p>}
      <div className="src-flash-actions">
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={15} aria-hidden />} disabled={index === 0} onClick={() => move(-1)} aria-label="Previous card">Previous</Button>
        <Button variant="secondary" size="sm" onClick={() => setFlipped((v) => !v)}><RotateCcw size={15} aria-hidden /> Flip</Button>
        <Button variant="secondary" size="sm" icon={<ArrowRight size={15} aria-hidden />} disabled={index === cards.length - 1} onClick={() => move(1)} aria-label="Next card">Next</Button>
      </div>
      <div className="src-flash-grades" role="group" aria-label="Grade this card">
        <Button variant="soft" onClick={() => grade(true)} aria-pressed={grades[index] === true}>Known</Button>
        <Button variant="ghost" onClick={() => grade(false)} aria-pressed={grades[index] === false}>Still learning</Button>
      </div>
      {gradedCount === cards.length ? (
        <div className="src-flash-submit">
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save review'}</Button>
        </div>
      ) : (
        <p className="muted">Grade every card, then save your review.</p>
      )}
    </div>
  );
}
