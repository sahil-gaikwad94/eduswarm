/**
 * Feynman Teach-Back Examiner (Sprint 3): explain the place in your own
 * words (typed or dictated), get rubric scores plus two follow-ups from a
 * curious junior peer. Scoring ≥60 lights the place (+60 XP mastery gate).
 */
import { useState } from 'react';
import { Check, Mic, Send, Sparkles } from 'lucide-react';
import { useApp } from '../app/store';
import { MODEL_TIMEOUT_MS, apiPost } from '../lib/api';
import { cx } from '../lib/format';
import { Bar } from '../motion/primitives';
import { useDictation } from '../lib/speech';
import { Button, Card, useToast } from './primitives';

type FeynmanResult = {
  score: { accuracy: number; invariantClarity: number; edgeCases: number; total: number };
  xpAwarded: number;
  mastered: boolean;
  feedback: string;
  followUps: string[];
  misconceptions: string[];
  provider: string;
};

export function FeynmanPanel({ topicId, topicTitle }: { topicId: string; topicTitle: string }) {
  const { guest, requireAccount, refresh } = useApp();
  const { toast } = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FeynmanResult | null>(null);

  const { supported: speechAvailable, listening, toggle: toggleVoice } = useDictation((transcript) => {
    setText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${transcript}`);
  });

  const submit = async () => {
    if (busy || text.trim().length < 40) return;
    if (guest && !requireAccount()) return;
    setBusy(true);
    try {
      const data = await apiPost('/api/feynman', { topicId, text: text.trim() }, { timeoutMs: MODEL_TIMEOUT_MS });
      setResult(data);
      void refresh();
      if (data.mastered) toast({ text: `Teach-back passed (${data.score.total}/100) — place lit, +${data.xpAwarded} XP.`, tone: 'success' });
    } catch (e) {
      toast({ text: (e as Error).message || 'The examiner could not grade that yet.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (guest) return null;

  return (
    <Card className="feynman-panel">
      <p className="eyebrow">Explain to the pilot · Feynman gate</p>
      <h2>Explain {topicTitle} like you mean it</h2>
      <p className="muted">
        3–5 sentences, your own words: the core idea, the invariant that makes it work,
        and where it breaks. Score 60+ to light this place.
      </p>
      <textarea
        className="textarea"
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={4}
        maxLength={2000}
        placeholder="In my own words: this works because… the thing that must stay true is… it breaks when…"
        aria-label={`Teach back ${topicTitle} in your own words`}
      />
      <div className="row wrap">
        <Button icon={<Send size={15} />} disabled={busy || text.trim().length < 40} onClick={() => void submit()}>
          {busy ? 'Grading…' : 'Grade my teach-back'}
        </Button>
        {speechAvailable && (
          <Button variant="secondary" icon={<Mic size={15} />} onClick={toggleVoice} aria-pressed={listening}>
            {listening ? 'Listening… tap to stop' : 'Dictate'}
          </Button>
        )}
        <span className="muted">{text.trim().length}/40 min chars</span>
      </div>

      {result && (
        <div className="feynman-result" role="status">
          <div className="feynman-scores">
            {([
              ['Accuracy', result.score.accuracy, 40],
              ['Invariant clarity', result.score.invariantClarity, 30],
              ['Edge cases', result.score.edgeCases, 30],
            ] as const).map(([label, value, max]) => (
              <div className="feynman-score" key={label}>
                <span>{label} <b className="num">{value}/{max}</b></span>
                <Bar value={value / max} label={`${label} ${value} of ${max}`} />
              </div>
            ))}
          </div>
          <p className="feynman-total">
            <b>{result.score.total}/100</b>
            {result.mastered
              ? <span className="lit-stamp"><Check size={14} /> Mastery gate passed · +{result.xpAwarded} XP</span>
              : <span className="muted"> · +{result.xpAwarded} XP — 60 lights the place</span>}
          </p>
          {result.feedback && <p>{result.feedback}</p>}
          {result.followUps.length > 0 && (
            <div className="feynman-followups">
              <p className="eyebrow"><Sparkles size={13} /> A curious junior asks</p>
              <ul>
                {result.followUps.map((question, i) => <li key={i}>{question}</li>)}
              </ul>
            </div>
          )}
          {result.misconceptions.length > 0 && (
            <p className="muted">
              Filed to your misconception ledger:{' '}
              {result.misconceptions.map((m, i) => <span className="pill pill-warning" key={i}>{m}</span>)}
            </p>
          )}
          <Button size="sm" variant="ghost" onClick={() => { setText(''); setResult(null); }}>
            Try again
          </Button>
          <span className={cx('muted', 'feynman-provider')}>{result.provider === 'agent' ? 'Graded by your companion' : 'Graded by the local rubric'}</span>
        </div>
      )}
    </Card>
  );
}
