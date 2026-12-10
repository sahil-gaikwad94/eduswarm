/** Specimen card for one imported source in the library catalogue. */
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from 'lucide-react';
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
  const credit = sourceCredit(source);
  const published = humanDate(sourcePublishedAt(source));
  const imported = humanDate(source.createdAt);
  const stamp = KIND_STAMP[source.kind] || source.kind;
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
      <div className="src-specimen-foot">
        <button type="button" className="link src-specimen-open" onClick={() => onOpen(source)} aria-label={`Open ${source.title}`}>
          Open source
        </button>
      </div>
    </Card>
  );
}
