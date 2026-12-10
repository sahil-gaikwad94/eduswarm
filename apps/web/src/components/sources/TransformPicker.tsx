/**
 * Transform picker: type cards gated by what the API supports for this
 * source kind, optional depth/outcome pass-through, compare-source
 * selection, then POST + job polling.
 */
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { Button, Card, Field, RadioGroup, useToast } from '../primitives';
import { newIdempotencyKey } from '../../lib/format';
import {
  TRANSFORM_LABEL, hasTranscript, isProcessingStatus, pollSourceJob, stageLabel,
  type StoredSource, type StoredSourceJob, type StoredSourceVersion, type TransformJobResponse,
} from './types';

const PICKER_TYPES = [
  'explain', 'lesson', 'brief', 'repoTour', 'videoGuide', 'conceptMap',
  'quiz', 'flashcards', 'challenge', 'compare', 'experiment',
] as const;

type PickerType = (typeof PICKER_TYPES)[number];

const BLURB: Record<string, string> = {
  explain: 'A faithful explanation of what the source says.',
  lesson: 'A guided lesson with tutor examples, labelled as invented.',
  brief: 'A research brief that pulls the key findings together.',
  repoTour: 'A tour of the repository, file by file.',
  videoGuide: 'A guide tied to moments in the video transcript.',
  conceptMap: 'The key ideas and how they link.',
  quiz: 'Questions graded by the server — answers stay hidden until you submit.',
  flashcards: 'Front-and-back cards for recall practice.',
  challenge: 'A practical, hands-on challenge built from the source.',
  compare: 'Put this source side by side with another in your library.',
  experiment: 'A hands-on model you can explore with controls.',
};

function disabledReason(type: PickerType, source: StoredSource, version?: StoredSourceVersion | null): string | null {
  if (isProcessingStatus(source.status) || source.status === 'failed') {
    return 'This source is not ready yet.';
  }
  if (source.kind === 'image') return 'This image has no extracted text to build from.';
  if (type === 'repoTour' && source.kind !== 'repo') return 'Repository tours work only for repository sources.';
  if (type === 'videoGuide') {
    if (source.kind !== 'video') return 'Video guides work only for video sources.';
    if (!hasTranscript(source, version)) return 'Needs a transcript. This import has none.';
  }
  if (type === 'brief' && !['arxiv', 'pdf', 'web', 'markdown', 'text', 'docx'].includes(source.kind)) {
    return 'Research briefs work with papers and articles.';
  }
  return null;
}

export function TransformPicker({ source, version, onOpenArtifact, onClose }: {
  source: StoredSource;
  version?: StoredSourceVersion | null;
  onOpenArtifact: (artifactId: string, deduplicated: boolean) => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [type, setType] = useState<PickerType>('explain');
  const [depth, setDepth] = useState('standard');
  const [outcome, setOutcome] = useState('');
  const [compareSourceId, setCompareSourceId] = useState('');
  const [compareSources, setCompareSources] = useState<StoredSource[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [job, setJob] = useState<StoredSourceJob | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const aliveRef = useRef(true);
  const activeJobRef = useRef<string | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    const id = window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: false }));
    return () => { aliveRef.current = false; pollAbortRef.current?.abort(); window.cancelAnimationFrame(id); };
  }, []);

  useEffect(() => {
    if (type !== 'compare') return undefined;
    let alive = true;
    setCompareLoading(true);
    setCompareError('');
    apiGet('/api/sources?limit=100')
      .then((data: { items: StoredSource[] }) => {
        if (!alive) return;
        const usable = (data.items || []).filter((s) => s.id !== source.id && (s.status === 'ready' || s.status === 'needs_attention'));
        setCompareSources(usable);
        setCompareSourceId((prev) => (prev && usable.some((s) => s.id === prev) ? prev : usable[0]?.id || ''));
      })
      .catch((e: Error) => { if (alive) setCompareError(e?.message || 'Your library could not be loaded for comparison.'); })
      .finally(() => { if (alive) setCompareLoading(false); });
    return () => { alive = false; };
  }, [type, source.id]);

  const cancelJob = async () => {
    const id = activeJobRef.current;
    if (!id || cancelling) return;
    setCancelling(true);
    try { await apiPost(`/api/sources/jobs/${encodeURIComponent(id)}/cancel`, {}); }
    catch (e) {
      if (aliveRef.current) setError((e as Error)?.message || 'This creation could not be cancelled.');
      if (aliveRef.current) setCancelling(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (type === 'compare' && !compareSourceId) {
      setError('Choose a second source from your library to compare with.');
      return;
    }
    setBusy(true);
    setError('');
    setJob(null);
    try {
      const data = (await apiPost(`/api/sources/${encodeURIComponent(source.id)}/transform`, {
        type,
        ...(depth && depth !== 'standard' ? { depth } : {}),
        ...(outcome.trim() ? { outcome: outcome.trim() } : {}),
        ...(type === 'compare' ? { compareSourceId } : {}),
      }, { headers: { 'Idempotency-Key': newIdempotencyKey('web-transform') } })) as TransformJobResponse;
      if (!aliveRef.current) return;
      if (data.artifactId) {
        toast({ text: data.deduplicated ? 'Opening the version already created.' : 'Ready.', tone: 'success' });
        onOpenArtifact(data.artifactId, Boolean(data.deduplicated));
        return;
      }
      if (!data.jobId) throw new Error('The creation did not return a job. Please try again.');
      activeJobRef.current = data.jobId;
      pollAbortRef.current?.abort();
      const pollController = new AbortController();
      pollAbortRef.current = pollController;
      const done = await pollSourceJob(data.jobId, { signal: pollController.signal, onStage: (j) => { if (aliveRef.current) setJob(j); } });
      activeJobRef.current = null;
      if (!aliveRef.current) return;
      setJob(done);
      if (done.status === 'completed' && done.artifactId) {
        toast({ text: 'Created — opening it now.', tone: 'success' });
        onOpenArtifact(done.artifactId, Boolean(data.deduplicated));
      } else if (done.status === 'cancelled') {
        setError('Creation cancelled.');
      } else if (done.timedOut) {
        setError('Still creating in the background. It will appear under this source’s artifacts when ready.');
      } else {
        setError('Creation did not finish. Try again from this source.');
      }
    } catch (e) {
      if ((e as any)?.name === 'AbortError') return;
      if (aliveRef.current) setError((e as Error)?.message || 'This could not be created — please try again.');
    } finally {
      activeJobRef.current = null;
      if (aliveRef.current) { setBusy(false); setCancelling(false); }
    }
  };

  const selectedDisabled = disabledReason(type, source, version);
  const submitDisabled = busy || Boolean(selectedDisabled) || (type === 'compare' && (!compareSourceId || compareLoading));

  return (
    <Card pop className="src-picker" role="region" aria-label="Create from this source">
      <div className="src-wizard-head">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="src-wizard-title">Create from this source</h2>
          <p className="muted src-wizard-sub">Each creation is checked against the source before it is shown. Anything that fails validation is marked “Needs attention” instead of being published.</p>
        </div>
        <Button variant="ghost" size="sm" icon={<X size={15} aria-hidden />} onClick={onClose} aria-label="Close creation options">Close</Button>
      </div>

      <form onSubmit={(event) => void submit(event)} className="src-picker-form">
        <RadioGroup
          className="src-type-grid"
          ariaLabel="Creation type"
          options={PICKER_TYPES.map((t) => {
            const reason = disabledReason(t, source, version);
            return { value: t, label: TRANSFORM_LABEL[t], disabled: Boolean(reason), title: reason || undefined };
          })}
          value={type}
          onChange={(value) => setType(value as PickerType)}
          optionClassName={(option, selected) => `src-type-card${selected ? ' active' : ''}${option.disabled ? ' disabled' : ''}`}
          renderOption={(option) => {
            const t = option.value as PickerType;
            const reason = disabledReason(t, source, version);
            return (
              <>
                <b>{TRANSFORM_LABEL[t]}</b>
                <small>{reason || BLURB[t]}</small>
              </>
            );
          }}
        />

        <div className="src-picker-options">
          <Field label="Depth" hint="Sent with the request exactly as chosen.">
            <select className="select src-depth-select" value={depth} onChange={(e) => setDepth(e.target.value)} disabled={busy}>
              <option value="standard">Standard</option>
              <option value="brief">Brief</option>
              <option value="deep">Deep</option>
            </select>
          </Field>
          <Field label="Outcome (optional)" hint="What should this help you do? Sent with the request when filled in.">
            <input
              className="input"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              disabled={busy}
              maxLength={200}
              placeholder="e.g. Prepare for an exam on this chapter"
            />
          </Field>
        </div>

        {type === 'compare' && (
          <Field label="Compare with" hint={compareLoading ? 'Loading your library…' : 'Only ready sources in your library are listed.'}>
            <select
              className="select"
              value={compareSourceId}
              onChange={(e) => setCompareSourceId(e.target.value)}
              disabled={busy || compareLoading || compareSources.length === 0}
            >
              {compareSources.length === 0 && !compareLoading && <option value="">No other ready source yet</option>}
              {compareSources.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </Field>
        )}
        {compareError && <p className="composer-notice" role="alert">{compareError}</p>}
        {error && <p className="composer-notice" role="alert">{error}</p>}

        {(busy || job) && (
          <div className="src-job-box">
            <p className="src-job-stage" role="status">
              {job?.status === 'failed' ? 'This creation did not finish. The message above says what happened.'
                : job?.status === 'cancelled' ? 'Creation cancelled.'
                : `${stageLabel(job?.stage)} — creating your ${TRANSFORM_LABEL[type].toLowerCase()}…`}
            </p>
            {busy && activeJobRef.current && (
              <Button type="button" variant="secondary" size="sm" disabled={cancelling} onClick={() => void cancelJob()}>
                {cancelling ? 'Cancelling…' : 'Cancel creation'}
              </Button>
            )}
            {busy && !activeJobRef.current && <p className="muted" role="status">Starting…</p>}
          </div>
        )}

        <div className="src-wizard-actions">
          <Button type="submit" disabled={submitDisabled}>
            {busy ? 'Creating…' : `Create ${TRANSFORM_LABEL[type].toLowerCase()}`}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
        {selectedDisabled && <p className="muted" role="note">{selectedDisabled}</p>}
      </form>
    </Card>
  );
}
