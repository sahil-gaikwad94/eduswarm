/** Specimen card for one imported source in the library catalogue. */
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Loader2, XCircle } from 'lucide-react';
import { apiGet } from '../../lib/api';
import { Card } from '../primitives';
import { humanDate } from '../../lib/format';
import {
  KIND_STAMP, sourceCredit, sourcePublishedAt, sourceStatusClass, sourceStatusLabel, type StoredSource,
} from './types';

function StatusIcon({ status }: { status: StoredSource['status'] }) {
  if (status === 'ready') return <CheckCircle2 size={13} aria-hidden />;
  if (status === 'needs_attention') return <AlertTriangle size={13} aria-hidden />;
  if (status === 'failed') return <XCircle size={13} aria-hidden />;
  return <Loader2 size={13} aria-hidden className="src-spin" />;
}

export function SourceCard({ source, onOpen }: { source: StoredSource; onOpen: (source: StoredSource) => void }) {
  const [fanOpen, setFanOpen] = useState(false);
  const [fanTitles, setFanTitles] = useState<string[] | null>(null);
  const [fanState, setFanState] = useState<'idle' | 'loading' | 'ready' | 'empty'>('idle');
  const credit = sourceCredit(source);
  const published = humanDate(sourcePublishedAt(source));
  const imported = humanDate(source.createdAt);
  const stamp = KIND_STAMP[source.kind] || source.kind;
  // Folder-deck preview: titles are fetched from the real outline on first
  // open (the list response carries no section titles) — never invented.
  const toggleFan = async () => {
    const next = !fanOpen;
    setFanOpen(next);
    if (!next || fanState === 'ready' || fanState === 'loading') return;
    setFanState('loading');
    try {
      const data = await apiGet(`/api/sources/${encodeURIComponent(source.id)}`) as { outline?: Array<{ title?: string; index?: number }> };
      const titles = (data.outline || []).slice(0, 3).map((s, i) => s.title || `Section ${(s.index ?? i) + 1}`);
      setFanTitles(titles);
      setFanState(titles.length ? 'ready' : 'empty');
    } catch { setFanState('empty'); }
  };
  return (
    <Card className="src-specimen">
      <div className="src-specimen-top">
        <span className="src-type-stamp" data-kind={source.kind} aria-label={`Source type: ${stamp}`}>{stamp}</span>
        <span className={sourceStatusClass(source.status)}>
          <StatusIcon status={source.status} /> {sourceStatusLabel(source)}
        </span>
      </div>
      <button type="button" className="src-specimen-title" onClick={() => onOpen(source)} aria-label={`Open ${source.title}`}>
        {source.title || 'Untitled source'}
      </button>
      {credit && credit !== source.title && <p className="src-specimen-credit">{credit}</p>}
      <div className="src-specimen-meta">
        {imported && <span>Imported {imported}</span>}
        {published && <span>Published {published}</span>}
        {typeof source.versionCount === 'number' && (
          <span>{source.versionCount} {source.versionCount === 1 ? 'version' : 'versions'}</span>
        )}
      </div>
      {source.failureReason && source.status !== 'ready' && (
        <p className="src-specimen-note">{source.failureReason}</p>
      )}
      {fanOpen && (
        <div className="src-fan" aria-live="polite">
          {fanState === 'loading' && <p className="muted">Opening the folder…</p>}
          {fanState === 'ready' && (fanTitles || []).map((title) => (
            <div className="src-fan-item" key={title}><span>{title}</span></div>
          ))}
          {fanState === 'empty' && <p className="muted">Contents appear in the source view.</p>}
        </div>
      )}
      <div className="src-specimen-foot">
        <button type="button" className="btn btn-ghost btn-sm src-fan-preview-btn" onClick={() => void toggleFan()} aria-expanded={fanOpen} aria-label={`${fanOpen ? 'Hide' : 'Preview contents of'} ${source.title}`}>
          {fanOpen ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />} {fanOpen ? 'Hide preview' : 'Preview contents'}
        </button>
        <button type="button" className="link src-specimen-open" onClick={() => onOpen(source)} aria-label={`Open ${source.title}`}>
          Open source
        </button>
        <button
          type="button"
          className="link src-specimen-build"
          onClick={() => window.dispatchEvent(new CustomEvent('eduswarm:build-this', { detail: { sourceId: source.id } }))}
          aria-label={`Build this from ${source.title}`}
        >
          Build this
        </button>
      </div>
    </Card>
  );
}
