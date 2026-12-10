/** Ask this source: source-faithful by default, with an honest abstention state. */
import { useEffect, useRef, useState } from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { Button, Card, Input, Select, useToast } from '../primitives';
import { CitationChips } from './shared';
import { newIdempotencyKey } from '../../lib/format';
import {
  MODE_INFO, isProcessingStatus, pollSourceJob, stageLabel,
  type PublicArtifact, type StoredSource, type TransformJobResponse,
} from './types';

export function AskPanel({ source, onCitation }: {
  source: StoredSource;
  onCitation?: (ref: string) => void;
}) {
  const { toast } = useToast();
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<'source_faithful' | 'synthesis'>('source_faithful');
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState<PublicArtifact | null>(null);
  const [stage, setStage] = useState<string | undefined>(undefined);
  const aliveRef = useRef(true);
  const activeJobRef = useRef<string | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; pollAbortRef.current?.abort(); };
  }, []);

  const notReady = isProcessingStatus(source.status) || source.status === 'failed';

  const cancelJob = async () => {
    const id = activeJobRef.current;
    if (!id || cancelling) return;
    setCancelling(true);
    try { await apiPost(`/api/sources/jobs/${encodeURIComponent(id)}/cancel`, {}); }
    catch (e) {
      if (aliveRef.current) setError((e as Error)?.message || 'This question could not be cancelled.');
      if (aliveRef.current) setCancelling(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = question.trim();
    if (busy || clean.length < 3) return;
    setBusy(true);
    setError('');
    setAnswer(null);
    setStage('queued');
    try {
      const data = (await apiPost(`/api/sources/${encodeURIComponent(source.id)}/ask`, {
        question: clean, mode,
      }, { headers: { 'Idempotency-Key': newIdempotencyKey('web-ask') } })) as TransformJobResponse;
      if (!aliveRef.current) return;
      let artifactId = data.artifactId;
      if (data.deduplicated && artifactId) toast({ text: 'Opening the earlier answer to this question.' });
      if (!artifactId) {
        if (!data.jobId) throw new Error('The question did not return a job. Please try again.');
        activeJobRef.current = data.jobId;
        pollAbortRef.current?.abort();
        const pollController = new AbortController();
        pollAbortRef.current = pollController;
        const done = await pollSourceJob(data.jobId, { signal: pollController.signal, onStage: (j) => { if (aliveRef.current) setStage(j.stage); } });
        activeJobRef.current = null;
        if (!aliveRef.current) return;
        if (done.status === 'cancelled') { setError('Question cancelled.'); return; }
        if (done.status === 'failed') { setError('The question did not finish. Please try again.'); return; }
        if (done.timedOut) { setError('Still answering in the background. Ask again in a little while — repeat questions are reused.'); return; }
        artifactId = done.artifactId;
      }
      if (!artifactId) throw new Error('No answer came back. Please try again.');
      const artifact = (await apiGet(`/api/artifacts/${encodeURIComponent(artifactId)}`)) as PublicArtifact;
      if (!aliveRef.current) return;
      setAnswer(artifact);
      setStage('ready');
    } catch (e) {
      if ((e as any)?.name === 'AbortError') return;
      if (aliveRef.current) setError((e as Error)?.message || 'This question could not be answered — please try again.');
    } finally {
      activeJobRef.current = null;
      if (aliveRef.current) { setBusy(false); setCancelling(false); }
    }
  };

  const abstained = Boolean(answer?.content?.abstained);

  return (
    <Card className="src-ask" role="region" aria-label="Ask this source">
      <h2 className="src-section-title"><MessageCircleQuestion size={18} aria-hidden /> Ask this source</h2>
      {notReady ? (
        <p className="muted">This source is not ready to answer questions yet. {source.failureReason || 'Wait for the import to finish, then ask.'}</p>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="src-ask-form">
          <Input
            label="Your question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={busy}
            maxLength={500}
            placeholder="Ask about something this source covers…"
          />
          <Select label="How should answers be grounded?" hint={MODE_INFO[mode].explainer} value={mode} onChange={(e) => setMode(e.target.value as 'source_faithful' | 'synthesis')} disabled={busy}>
            <option value="source_faithful">Stick to this source</option>
            <option value="synthesis">Use background knowledge too</option>
          </Select>
          {error && <p className="composer-notice" role="alert">{error}</p>}
          {busy && (
            <div className="src-job-box">
              <p className="src-job-stage" role="status">{stageLabel(stage)} — reading the source for your answer…</p>
              {activeJobRef.current && (
                <Button type="button" variant="secondary" size="sm" disabled={cancelling} onClick={() => void cancelJob()}>
                  {cancelling ? 'Cancelling…' : 'Cancel'}
                </Button>
              )}
            </div>
          )}
          <div className="src-wizard-actions">
            <Button type="submit" disabled={busy || question.trim().length < 3}>
              {busy ? 'Thinking…' : 'Ask this source'}
            </Button>
          </div>
        </form>
      )}

      {answer && abstained && (
        <div className="src-ask-abstained" role="status">
          <b>This source doesn’t cover that</b>
          <p>{answer.reason || 'No passage in this source is relevant enough to answer that question. Try rephrasing, or ask about a topic the source covers.'}</p>
        </div>
      )}
      {answer && !abstained && (
        <div className="src-ask-answer" role="status">
          <b>{answer.content?.title || 'Answer'}</b>
          <p>{answer.content?.answer || answer.summary}</p>
          <CitationChips refs={answer.content?.claimRefs} onCitation={onCitation} label="Source passages for this answer" />
        </div>
      )}
    </Card>
  );
}
