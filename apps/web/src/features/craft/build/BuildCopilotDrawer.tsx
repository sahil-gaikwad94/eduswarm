/**
 * Diff-aware Socratic co-pilot drawer.
 *
 * L1 asks a conceptual question, L2 isolates the line/expression, L3 gives a
 * short pseudocode outline — never the full solution. Sends the current focus
 * diff and failing test output to the API (which reads the commit contract
 * from storage and falls back to a local hint when the runtime is offline).
 */
import { useEffect, useState } from 'react';
import { Loader2, MessageCircle, Sparkles, X } from 'lucide-react';
import { apiPost } from '../../../lib/api';
import { cx } from '../../../lib/format';
import { commitFocusDiff, type BuildBlueprint, type BuildCommit } from './model';

export type BuildCopilotDrawerProps = {
  open: boolean;
  onClose: () => void;
  blueprint: BuildBlueprint;
  commit: BuildCommit;
  commitIndex: number;
  seedCode: string;
  currentCode: string;
  failure: string;
  chaosFailure?: string;
  hintLevel?: number;
  onLevelUsed?: (level: number) => void;
};

const LEVELS = [
  { level: 1, label: 'L1 · Question', hint: 'Conceptual question only' },
  { level: 2, label: 'L2 · Isolate', hint: 'Name the line or missing case' },
  { level: 3, label: 'L3 · Pseudocode', hint: 'Short structural outline' },
];

export function BuildCopilotDrawer({
  open,
  onClose,
  blueprint,
  commit,
  commitIndex,
  seedCode,
  currentCode,
  failure,
  chaosFailure = '',
  hintLevel = 0,
  onLevelUsed,
}: BuildCopilotDrawerProps) {
  const [level, setLevel] = useState(1);
  const [includeChaos, setIncludeChaos] = useState(false);
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState('');

  useEffect(() => {
    if (!open) return;
    setHint('');
    setError('');
    setProvider('');
    // Opened right after a chaos failure: include that output by default.
    setIncludeChaos(!failure && Boolean(chaosFailure));
    setLevel(Math.min(3, Math.max(1, (Number(hintLevel) || 0) + 1)));
    // New commit resets the drawer state; hintLevel comes from the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, commitIndex, blueprint.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const combinedFailure = [failure, includeChaos ? chaosFailure : ''].filter(Boolean).join('\n').slice(0, 1500);
  const diff = commitFocusDiff(seedCode, currentCode);

  const ask = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiPost('/api/craft/build/hint', {
        blueprintId: blueprint.id,
        commitIndex,
        level,
        diff,
        failure: combinedFailure,
        chaos: includeChaos,
      }, { timeoutMs: 60_000 });
      const text = String(data?.hint || '').trim();
      if (!text) throw new Error('The co-pilot returned an empty hint.');
      setHint(text);
      setProvider(String(data?.provider || ''));
      onLevelUsed?.(level);
    } catch (caught: any) {
      setError(String(caught?.message || 'The co-pilot could not answer right now.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="bwe-copilot-backdrop" onClick={onClose} aria-hidden />
      <aside className="bwe-copilot" role="dialog" aria-label="Socratic co-pilot" aria-modal="false">
        <header className="bwe-copilot-head">
          <div>
            <span className="bwe-eyebrow"><Sparkles size={12} aria-hidden /> Diff-aware co-pilot</span>
            <b>{commit.title}</b>
          </div>
          <button type="button" className="bwe-icon-btn" onClick={onClose} aria-label="Close co-pilot">
            <X size={15} aria-hidden />
          </button>
        </header>

        <p className="bwe-copilot-note">
          Never the complete answer. The co-pilot reads your current focus-zone diff and failing tests. Escalate only when stuck.
        </p>

        <div className="bwe-levels" role="group" aria-label="Hint level">
          {LEVELS.map((entry) => (
            <button
              key={entry.level}
              type="button"
              className={cx('bwe-level', level === entry.level && 'active')}
              aria-pressed={level === entry.level}
              onClick={() => setLevel(entry.level)}
              title={entry.hint}
            >
              <b>{entry.label}</b>
              <small>{entry.hint}</small>
            </button>
          ))}
        </div>

        <label className="bwe-toggle">
          <input
            type="checkbox"
            checked={includeChaos}
            onChange={(event) => setIncludeChaos(event.target.checked)}
          />
          <span>Include chaos test failures</span>
        </label>

        {(failure || (includeChaos && chaosFailure)) && (
          <div className="bwe-copilot-failure">
            <span>Failing tests</span>
            <pre>{combinedFailure.slice(0, 600) || 'No failing output captured yet.'}</pre>
          </div>
        )}

        <button type="button" className="bwe-primary-btn" onClick={() => void ask()} disabled={loading}>
          {loading ? <Loader2 size={14} className="bwe-spin" aria-hidden /> : <MessageCircle size={14} aria-hidden />}
          {loading ? 'Thinking…' : `Ask for L${level} hint`}
        </button>

        {error && <p className="bwe-error" role="alert">{error}</p>}

        {hint && (
          <div className="bwe-copilot-hint" role="status">
            <span className="bwe-eyebrow">L{level} hint{provider ? ` · ${provider}` : ''}</span>
            <p>{hint}</p>
          </div>
        )}

        <footer className="bwe-copilot-foot">
          The diff sent: {diff ? `${diff.split('\n').length} changed lines` : 'none yet (still at seed)'}.
        </footer>
      </aside>
    </>
  );
}
