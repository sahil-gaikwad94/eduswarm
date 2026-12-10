/** Server-graded quiz. Answers are stripped by the API pre-submit and only revealed by the attempt response. */
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { SPRING, Stagger, StaggerItem } from '../../motion/primitives';
import { Button } from '../primitives';
import { CitationChips } from './shared';
import type { PublicArtifact, QuizAttemptResponse } from './types';

export function QuizPlayer({ artifact, onCitation }: {
  artifact: PublicArtifact;
  onCitation?: (ref: string) => void;
}) {
  const questions = artifact.content?.questions || [];
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizAttemptResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reduced = useReducedMotion();
  const answered = questions.filter((q) => typeof answers[q.id] === 'number').length;
  const resultById = new Map((result?.results || []).map((r) => [String(r.questionId || ''), r]));

  const submit = async () => {
    if (busy || answered < questions.length) return;
    setBusy(true);
    setError('');
    try {
      const payload = questions.map((q) => ({ questionId: q.id, optionIndex: answers[q.id] }));
      const data = (await apiPost(`/api/artifacts/${encodeURIComponent(artifact.id)}/attempts`, { answers: payload })) as QuizAttemptResponse;
      setResult(data);
    } catch (e) {
      setError((e as Error)?.message || 'Your answers could not be graded — please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!questions.length) {
    return <p className="muted">This quiz has no questions. Open the source to read the material it was built from.</p>;
  }

  return (
    <div className="src-quiz">
      <p className="muted src-quiz-intro" role="status">
        {result
          ? `${result.results.filter((r) => r.correct).length} of ${result.total} correct. ${result.feedback}`
          : `${answered} of ${questions.length} answered. Answers are checked by the server when you submit.`}
      </p>
      {error && <p className="composer-notice" role="alert">{error}</p>}
      <ol className="src-quiz-list">
        {questions.map((question, qi) => {
          const graded = result ? resultById.get(question.id) : undefined;
          return (
            <li key={question.id} className="src-quiz-item">
              <fieldset disabled={Boolean(result) || busy} className="src-quiz-fieldset">
                <legend>
                  <b>Question {qi + 1}.</b> {question.prompt}
                </legend>
                <Stagger className="src-quiz-options">
                  {question.options.map((option, oi) => {
                    const picked = answers[question.id] === oi;
                    const isCorrectAnswer = Boolean(result && graded?.correctIndex === oi);
                    const isWrongPick = Boolean(result && picked && graded && !graded.correct);
                    return (
                      <StaggerItem key={oi}>
                        <motion.label
                          whileTap={reduced ? undefined : { scale: 0.98 }}
                          className={[
                            'src-quiz-option',
                            picked && !result ? 'chosen' : '',
                            isCorrectAnswer ? 'correct' : '',
                            isWrongPick ? 'wrong' : '',
                          ].filter(Boolean).join(' ')}
                        >
                          <input
                            type="radio"
                            name={`quiz-${artifact.id}-${question.id}`}
                            value={oi}
                            checked={picked}
                            onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: oi }))}
                          />
                          <span>{option}</span>
                          <AnimatePresence initial={false}>
                            {picked && !result && (
                              <motion.span
                                key="picked"
                                className="src-quiz-picked"
                                aria-hidden
                                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                                transition={reduced ? { duration: 0.12 } : SPRING.snappy}
                              >
                                <Check size={14} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                          {result && isCorrectAnswer && <span className="src-quiz-mark"><Check size={14} aria-hidden /> Correct answer</span>}
                          {result && isWrongPick && <span className="src-quiz-mark"><X size={14} aria-hidden /> Your pick</span>}
                        </motion.label>
                      </StaggerItem>
                    );
                  })}
                </Stagger>
              </fieldset>
              <div className="src-quiz-foot">
                {graded && (
                  <span className={graded.correct ? 'pill pill-success' : 'pill pill-warning'}>
                    {graded.correct ? 'Correct' : 'Not correct — the correct answer is marked above'}
                  </span>
                )}
                <CitationChips refs={question.claimRefs} onCitation={onCitation} label={`Source passages for question ${qi + 1}`} />
              </div>
            </li>
          );
        })}
      </ol>
      {!result && (
        <div className="src-quiz-actions">
          <Button disabled={busy || answered < questions.length} onClick={() => void submit()}>
            {busy ? 'Checking…' : 'Submit answers'}
          </Button>
          {answered < questions.length && <span className="muted">Answer every question to submit.</span>}
        </div>
      )}
      {result && (
        <Button variant="secondary" onClick={() => { setResult(null); setAnswers({}); }}>
          Try again
        </Button>
      )}
    </div>
  );
}
