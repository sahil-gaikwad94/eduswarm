/** Self-graded flashcards. Backs are real content from the API (not hidden answers). */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { apiPost } from '../../lib/api';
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
      <p className="muted" role="status">Card {index + 1} of {cards.length} · {gradedCount} graded</p>
      <button
        ref={flipRef}
        type="button"
        className="src-flash-card"
        onClick={() => setFlipped((v) => !v)}
        aria-pressed={flipped}
        aria-label={flipped ? `Card ${index + 1} back: ${card.back}. Activate to see the front.` : `Card ${index + 1} front: ${card.front}. Activate to flip.`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
          if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
        }}
      >
        <span className="src-flash-side">{flipped ? 'Answer' : 'Question'}</span>
        <span className="src-flash-text">{flipped ? card.back : card.front}</span>
        <span className="src-flash-hint">{flipped ? 'Activate to flip back' : 'Activate to flip'}</span>
      </button>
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
