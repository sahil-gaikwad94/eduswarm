/**
 * Import wizard: Link | File | Repository | Video. Every path creates a
 * server job and polls it to a terminal state; the rail only ever shows
 * stages the API reported (no invented percentages).
 */
import { useEffect, useRef, useState } from 'react';
import { FileUp, GitBranch, Link2, Upload, Video, X } from 'lucide-react';
import { apiPost, apiPutRaw } from '../../lib/api';
import { Tabs } from '../../motion/primitives';
import { Button, Card, Input, Textarea, useToast } from '../primitives';
import { JobRail } from './shared';
import { newIdempotencyKey } from '../../lib/format';
import {
  MAX_UPLOAD_BYTES, UPLOAD_ACCEPT, pollSourceJob,
  type ImportJobResponse, type StoredSourceJob,
} from './types';

type TabId = 'link' | 'file' | 'repo' | 'video';

async function sha256Hex(file: File): Promise<string> {
  if (!crypto?.subtle) throw new Error('This browser cannot hash files securely, so uploads are unavailable here. You can still import by link.');
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function normalizeRepoInput(raw: string): string {
  const value = raw.trim();
  if (/^[\w.-]+\/[\w.-]+$/.test(value)) return `https://github.com/${value}`;
  return value;
}

export function ImportWizard({ onImported, onClose }: {
  onImported: (sourceId: string, deduplicated: boolean) => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<TabId>('link');
  const [url, setUrl] = useState('');
  const [includePdf, setIncludePdf] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [repo, setRepo] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [transcript, setTranscript] = useState('');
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
    // Return focus to the control that opened the wizard when it closes
    // (Escape / Close / Cancel). On a successful import the wizard unmounts
    // while the detail view replaces the list, so the opener may already be
    // detached — isConnected guards that case.
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const id = window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: false }));
    return () => {
      aliveRef.current = false;
      pollAbortRef.current?.abort();
      window.cancelAnimationFrame(id);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  const runJob = async (jobId: string, sourceId: string) => {
    activeJobRef.current = jobId;
    pollAbortRef.current?.abort();
    const pollController = new AbortController();
    pollAbortRef.current = pollController;
    try {
      const done = await pollSourceJob(jobId, { signal: pollController.signal, onStage: (j) => { if (aliveRef.current) setJob(j); } });
      if (!aliveRef.current) return;
      setJob(done);
      if (done.status === 'completed') {
        toast({ text: 'Source ready.', tone: 'success' });
        onImported(sourceId, false);
      } else if (done.status === 'cancelled') {
        setError('Import cancelled. You can start again whenever you like.');
      } else if (done.timedOut) {
        setError('The import is still running in the background. Open Source Library again in a little while — it will show the latest state.');
        onImported(sourceId, false);
      } else {
        setError('The import did not finish. Open the source in your library to see what happened, or try again.');
        onImported(sourceId, false);
      }
    } catch (e) {
      if ((e as any)?.name === 'AbortError') return;
      if (aliveRef.current) setError((e as Error)?.message || 'The import could not be checked — open Source Library to see its state.');
    } finally {
      activeJobRef.current = null;
      if (aliveRef.current) { setBusy(false); setCancelling(false); }
    }
  };

  const finishImport = async (data: ImportJobResponse) => {
    if (!aliveRef.current) return;
    if (data.deduplicated && !data.jobId) {
      toast({ text: 'Already in your library.', tone: 'success' });
      onImported(data.sourceId, true);
      return;
    }
    if (data.jobId) {
      await runJob(data.jobId, data.sourceId);
      return;
    }
    onImported(data.sourceId, Boolean(data.deduplicated));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    setJob(null);
    setBusy(true);
    try {
      if (tab === 'link') {
        const value = url.trim();
        if (!value) throw new Error('Paste a public http(s) link first.');
        const data = (await apiPost('/api/sources/import', {
          url: value,
          ...(includePdf ? { options: { pdf: true } } : {}),
        }, { headers: { 'Idempotency-Key': newIdempotencyKey('web-import') } })) as ImportJobResponse;
        await finishImport(data);
      } else if (tab === 'repo') {
        const value = normalizeRepoInput(repo);
        if (!value) throw new Error('Paste a GitHub repository link, or type owner/name.');
        const data = (await apiPost('/api/sources/import-repo', { url: value }, { headers: { 'Idempotency-Key': newIdempotencyKey('web-import') } })) as ImportJobResponse;
        await finishImport(data);
      } else if (tab === 'video') {
        const value = videoUrl.trim();
        if (!value) throw new Error('Paste a YouTube video link first.');
        const data = (await apiPost('/api/sources/import', {
          url: value,
          ...(transcript.trim() ? { transcript: transcript.trim() } : {}),
        }, { headers: { 'Idempotency-Key': newIdempotencyKey('web-import') } })) as ImportJobResponse;
        await finishImport(data);
      } else {
        if (!file) throw new Error('Choose a file first.');
        if (file.size > MAX_UPLOAD_BYTES) throw new Error(`“${file.name}” is larger than the 25 MB import cap. Choose a smaller file.`);
        if (file.size < 1) throw new Error('That file is empty. Choose a file with content.');
        const sha256 = await sha256Hex(file);
        const intent = (await apiPost('/api/sources/uploads', {
          filename: file.name, sizeBytes: file.size, sha256,
        })) as { uploadId: string; sourceId: string };
        const put = (await apiPutRaw(`/api/sources/uploads/${encodeURIComponent(intent.uploadId)}/content`, file, {
          headers: { 'x-sha256': sha256 },
        })) as ImportJobResponse;
        await finishImport(put);
      }
    } catch (e) {
      if (aliveRef.current) setError((e as Error)?.message || 'The import could not be started. Check the link or file and try again.');
      if (aliveRef.current) setBusy(false);
    }
  };

  const cancelJob = async () => {
    const id = activeJobRef.current;
    if (!id || cancelling) return;
    setCancelling(true);
    try {
      await apiPost(`/api/sources/jobs/${encodeURIComponent(id)}/cancel`, {});
    } catch (e) {
      if (aliveRef.current) setError((e as Error)?.message || 'The import could not be cancelled.');
      if (aliveRef.current) setCancelling(false);
    }
  };

  const fileTooLarge = Boolean(file && file.size > MAX_UPLOAD_BYTES);
  const submitDisabled = busy || (tab === 'file' && (!file || fileTooLarge))
    || (tab === 'link' && !url.trim()) || (tab === 'repo' && !repo.trim()) || (tab === 'video' && !videoUrl.trim());

  return (
    <div onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
    <Card pop className="src-wizard" role="region" aria-label="Import a source">
      <div className="src-wizard-head">
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="src-wizard-title">Import a source</h2>
          <p className="muted src-wizard-sub">Bring in a page, file, repository or video. EduSwarm reads it, keeps the original linked, and shows exactly what it could extract.</p>
        </div>
        <Button variant="ghost" size="sm" icon={<X size={15} aria-hidden />} onClick={onClose} aria-label="Close import">Close</Button>
      </div>

      <Tabs
        id="import-tabs"
        label="Import type"
        value={tab}
        onChange={(id) => { setTab(id as TabId); setError(''); }}
        items={[
          { id: 'link', label: 'Link', icon: <Link2 size={16} aria-hidden /> },
          { id: 'file', label: 'File', icon: <FileUp size={16} aria-hidden /> },
          { id: 'repo', label: 'Repository', icon: <GitBranch size={16} aria-hidden /> },
          { id: 'video', label: 'Video', icon: <Video size={16} aria-hidden /> },
        ]}
      />

      <form onSubmit={(event) => void submit(event)} className="src-wizard-form">
        {tab === 'link' && (
          <div role="tabpanel" id="import-tabs-panel-link" aria-labelledby="import-tabs-tab-link" className="src-tab-panel">
            <Input
              label="Public link"
              hint="We only fetch public pages. Login-walled pages will ask for an upload instead."
              type="url"
              inputMode="url"
              placeholder="https://example.com/article"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={busy}
              autoComplete="off"
            />
            <label className="src-check-row">
              <input type="checkbox" checked={includePdf} onChange={(e) => setIncludePdf(e.target.checked)} disabled={busy} />
              <span>For arXiv links, also fetch the full PDF</span>
            </label>
          </div>
        )}

        {tab === 'file' && (
          <div role="tabpanel" id="import-tabs-panel-file" aria-labelledby="import-tabs-tab-file" className="src-tab-panel">
            <Input
              label="File"
              hint="PDF, Word, PowerPoint, Markdown, text, code, HTML or images — up to 25 MB."
              type="file"
              accept={UPLOAD_ACCEPT}
              onChange={(e) => { setFile(e.target.files?.[0] || null); setError(''); }}
              disabled={busy}
              aria-describedby={fileTooLarge ? 'src-file-size-error' : undefined}
            />
            {file && !fileTooLarge && <p className="muted src-file-note">{file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB</p>}
            {fileTooLarge && (
              <p className="composer-notice" role="alert" id="src-file-size-error">“{file?.name}” is larger than the 25 MB import cap. Choose a smaller file.</p>
            )}
            <p className="muted src-rights-note">Only import material you have the right to process.</p>
          </div>
        )}

        {tab === 'repo' && (
          <div role="tabpanel" id="import-tabs-panel-repo" aria-labelledby="import-tabs-tab-repo" className="src-tab-panel">
            <Input
              label="GitHub repository"
              hint="Paste a repository link or type owner/name. The import is pinned to one commit, shown on the source page."
              type="text"
              inputMode="url"
              placeholder="https://github.com/owner/repo or owner/repo"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              disabled={busy}
              autoComplete="off"
            />
          </div>
        )}

        {tab === 'video' && (
          <div role="tabpanel" id="import-tabs-panel-video" aria-labelledby="import-tabs-tab-video" className="src-tab-panel">
            <Input
              label="YouTube link"
              hint="Video details come from YouTube when available. The video itself plays in the official embedded player."
              type="url"
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=…"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              disabled={busy}
              autoComplete="off"
            />
            <Textarea
              label="Transcript (optional)"
              hint="Paste your own transcript, one line per segment: [01:23] text. We do not scrape transcripts."
              className="src-transcript"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              disabled={busy}
              rows={5}
              placeholder={'[00:00] Welcome back.\n[01:23] Today we look at…'}
            />
          </div>
        )}

        {error && <p className="composer-notice" role="alert">{error}</p>}

        {(busy || job) && (
          <div className="src-job-box">
            <JobRail job={job} stage={job?.stage} status={job?.status} />
            {busy && activeJobRef.current && (
              <Button type="button" variant="secondary" size="sm" disabled={cancelling} onClick={() => void cancelJob()}>
                {cancelling ? 'Cancelling…' : 'Cancel import'}
              </Button>
            )}
            {busy && !activeJobRef.current && <p className="muted" role="status">Starting…</p>}
          </div>
        )}

        <div className="src-wizard-actions">
          <Button type="submit" disabled={submitDisabled} icon={<Upload size={16} aria-hidden />}>
            {busy ? 'Importing…' : 'Import source'}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
    </div>
  );
}
