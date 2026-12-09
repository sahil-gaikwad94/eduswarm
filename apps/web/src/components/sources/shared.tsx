/** Small shared pieces for the Source Library: citation chips, the human job rail, mode badge. */
import { Anchor } from 'lucide-react';
import { cx } from '../../lib/format';
import { MODE_INFO, railIndexForStage, shortAnchor, stageLabel, type ArtifactMode, type StoredSourceJob } from './types';

export function CitationChips({ refs, onCitation, label }: {
  refs?: string[];
  onCitation?: (ref: string) => void;
  label?: string;
}) {
  if (!refs?.length) return null;
  return (
    <span className="src-citations" aria-label={label || 'Source citations'}>
      {refs.map((ref) => (
        <button
          key={ref}
          type="button"
          className="src-citation-chip"
          title={`Citation anchor ${ref}`}
          aria-label={`Citation ${shortAnchor(ref)} — open in source`}
          onClick={() => onCitation?.(ref)}
        >
          <Anchor size={11} aria-hidden /> {shortAnchor(ref)}
        </button>
      ))}
    </span>
  );
}

const RAIL_STEPS = ['Checking the link', 'Fetching', 'Reading it', 'Organizing', 'Ready'];

export function JobRail({ stage, status, job }: { stage?: string; status?: string; job?: StoredSourceJob | null }) {
  const active = railIndexForStage(stage || job?.stage, status || job?.status);
  const failed = status === 'failed' || job?.status === 'failed';
  const cancelled = status === 'cancelled' || job?.status === 'cancelled';
  return (
    <div className="src-job-rail-wrap">
      <ol className="src-job-rail" aria-label="Progress">
        {RAIL_STEPS.map((step, i) => (
          <li
            key={step}
            className={cx('src-rail-step', i < active && 'done', i === active && !failed && !cancelled && 'now', failed && i === active && 'failed')}
            aria-current={i === active ? 'step' : undefined}
          >
            <span className="src-rail-dot" aria-hidden>{i < active ? '✓' : i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p className="src-job-stage" role="status">
        {failed ? 'This step did not finish. The message below says what happened.'
          : cancelled ? 'Cancelled. Nothing more will happen with this job.'
          : `${stageLabel(stage || job?.stage)}…`}
      </p>
    </div>
  );
}

export function ModeBadge({ mode, extractive }: { mode?: ArtifactMode; extractive?: boolean }) {
  if (extractive) {
    return (
      <span className="pill src-mode-badge src-mode-extract" title="Extracted from the source text, not written by a model.">
        Extract
      </span>
    );
  }
  if (!mode || !MODE_INFO[mode]) return null;
  const info = MODE_INFO[mode];
  return (
    <span className={cx('pill src-mode-badge', `src-mode-${mode.replace('_', '-')}`)} title={info.explainer}>
      {info.label}
    </span>
  );
}

export function locatorLabel(locator?: { filePath?: string; lineStart?: number; lineEnd?: number; page?: number; slide?: number; startSec?: number }): string {
  if (!locator) return '';
  if (locator.filePath) {
    return locator.lineStart ? `${locator.filePath}:${locator.lineStart}${locator.lineEnd && locator.lineEnd !== locator.lineStart ? `-${locator.lineEnd}` : ''}` : locator.filePath;
  }
  if (locator.page) return `Page ${locator.page}`;
  if (locator.slide) return `Slide ${locator.slide}`;
  if (locator.startSec !== undefined) {
    const m = Math.floor(locator.startSec / 60);
    const s = String(locator.startSec % 60).padStart(2, '0');
    return `${String(m).padStart(2, '0')}:${s}`;
  }
  return '';
}
