/**
 * Trace & Predict — commit to the exact output/state BEFORE the stepper
 * unlocks, then replay the precomputed trace in 0ms (active line, variables,
 * stdout, SQL stage tables). An optional sandbox experiment runs the snippet
 * in the client worker only when the learner explicitly asks for it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp, FlaskConical, Pause, Play, RotateCcw, X } from 'lucide-react';
import { apiGet, apiPost } from '../../lib/api';
import { cx, formatClock } from '../../lib/format';
import { runCode, type SandboxResult } from '../../lib/sandbox';
import { playMiss, playPass, playSelect } from '../../lib/arenaSound';
import { Button, Card, Empty, Skeleton, useToast } from '../../components/primitives';
import { tzOffsetMinutes } from '../profile/types';
import type { FocusCodeEditorHandle } from '../craft/build/FocusCodeEditor';

type TraceStep = {
  line: number;
  vars: Record<string, string>;
  stdout?: string;
  table?: { columns: string[]; rows: Array<Array<string | number | null>> };
};
type PublicTrace = {
  id: string;
  goal: string;
  title: string;
  language: 'python' | 'javascript' | 'sql';
  code: string;
  breakpointLine: number;
  options: string[];
};
type Verdict = {
  selectedIndex: number;
  correct: boolean;
  correctIndex: number;
  explanation: string;
  steps: TraceStep[];
};

const LANGUAGE_LABEL: Record<PublicTrace['language'], string> = {
  python: 'Python',
  javascript: 'JavaScript',
  sql: 'SQL',
};

export function TracePredict({ goal }: { goal: string }) {
  const { toast } = useToast();
  const [traces, setTraces] = useState<PublicTrace[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeId, setActiveId] = useState('');
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [stepIdx, setStepIdx] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState(false);
  const [committing, setCommitting] = useState(false);

  // Optional sandbox experiment (only after the prediction is committed).
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandboxCode, setSandboxCode] = useState('');
  const [sandboxRunning, setSandboxRunning] = useState(false);
  const [sandboxResult, setSandboxResult] = useState<SandboxResult | null>(null);
  const [sandboxError, setSandboxError] = useState('');
  const sandboxRef = useRef<FocusCodeEditorHandle | null>(null);
  const [sandboxEditor, setSandboxEditor] = useState<{ FocusCodeEditor: typeof import('../craft/build/FocusCodeEditor').FocusCodeEditor } | null>(null);
  const [sandboxEditorError, setSandboxEditorError] = useState('');
  const sandboxTraceRef = useRef('');
  const loadSeqRef = useRef(0);

  const load = useCallback(() => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError('');
    apiGet(`/api/arena/traces?goal=${encodeURIComponent(goal)}`)
      .then((data) => {
        if (seq !== loadSeqRef.current) return;
        const list: PublicTrace[] = data.traces || [];
        setTraces(list);
        setActiveId((prev) => (prev && list.some((trace) => trace.id === prev) ? prev : list[0]?.id || ''));
      })
      .catch((error: Error) => { if (seq === loadSeqRef.current) setLoadError(error?.message || 'Trace & Predict could not be loaded.'); })
      .finally(() => { if (seq === loadSeqRef.current) setLoading(false); });
  }, [goal]);

  useEffect(() => { load(); }, [load]);

  // Reset transient state when the world or active trace changes.
  useEffect(() => {
    setPicks({});
    setVerdicts({});
    setStepIdx({});
    setPlaying(false);
  }, [goal]);
  useEffect(() => {
    setPlaying(false);
    setSandboxOpen(false);
    setSandboxResult(null);
    setSandboxError('');
    setSandboxEditorError('');
    sandboxTraceRef.current = '';
  }, [activeId]);

  // CodeMirror is heavy: load it only when the sandbox is opened.
  useEffect(() => {
    if (!sandboxOpen || sandboxEditor) return undefined;
    let alive = true;
    import('../craft/build/FocusCodeEditor')
      .then((module) => { if (alive) setSandboxEditor({ FocusCodeEditor: module.FocusCodeEditor }); })
      .catch(() => { if (alive) setSandboxEditorError('The sandbox editor could not be loaded.'); });
    return () => { alive = false; };
  }, [sandboxEditor, sandboxOpen]);

  const active = useMemo(() => traces.find((trace) => trace.id === activeId) || traces[0] || null, [activeId, traces]);
  const verdict = active ? verdicts[active.id] : undefined;
  const pick = active ? picks[active.id] : undefined;
  const currentStep = active && verdict ? Math.min(stepIdx[active.id] ?? 0, verdict.steps.length - 1) : 0;
  const step = verdict ? verdict.steps[currentStep] : undefined;
  const steps = verdict?.steps || [];

  // Play 1× advances one step every 950 ms and stops at the end.
  useEffect(() => {
    if (!playing || !active || !verdict) return undefined;
    const max = verdict.steps.length - 1;
    const id = window.setInterval(() => {
      setStepIdx((prev) => {
        const cur = prev[active.id] ?? 0;
        return cur < max ? { ...prev, [active.id]: cur + 1 } : prev;
      });
    }, 950);
    return () => window.clearInterval(id);
  }, [active, playing, verdict]);

  useEffect(() => {
    if (playing && verdict && currentStep >= verdict.steps.length - 1) setPlaying(false);
  }, [currentStep, playing, verdict]);

  const commit = async () => {
    if (!active || verdict || committing || pick === undefined) return;
    setCommitting(true);
    try {
      const data = await apiPost(`/api/arena/traces/${encodeURIComponent(active.id)}/grade`, { selectedIndex: pick, tzOffsetMinutes: tzOffsetMinutes() });
      const nextVerdict: Verdict = {
        selectedIndex: pick,
        correct: Boolean(data.correct),
        correctIndex: Number(data.correctIndex),
        explanation: String(data.explanation || ''),
        steps: Array.isArray(data.steps) ? data.steps : [],
      };
      setVerdicts((prev) => ({ ...prev, [active.id]: nextVerdict }));
      setStepIdx((prev) => ({ ...prev, [active.id]: 0 }));
      setPlaying(false);
      if (nextVerdict.correct) playPass();
      else playMiss();
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That prediction could not be graded.', tone: 'error' });
    } finally {
      setCommitting(false);
    }
  };

  const gotoStep = (next: number) => {
    if (!active || !verdict) return;
    setPlaying(false);
    setStepIdx((prev) => ({ ...prev, [active.id]: Math.max(0, Math.min(verdict.steps.length - 1, next)) }));
  };

  const togglePlay = () => {
    if (!active || !verdict || verdict.steps.length <= 1) return;
    playSelect();
    if (playing) {
      setPlaying(false);
      return;
    }
    if (currentStep >= verdict.steps.length - 1) setStepIdx((prev) => ({ ...prev, [active.id]: 0 }));
    setPlaying(true);
  };

  // Keyboard contract: 1–4 / A–D pick, arrows move, Enter commits; after the
  // commit, left/right arrows step the trace.
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('.surge-overlay, [role="dialog"][aria-modal="true"]')) return;
      if (verdict) {
        if (event.key === 'ArrowLeft') { event.preventDefault(); gotoStep(currentStep - 1); }
        else if (event.key === 'ArrowRight') { event.preventDefault(); gotoStep(currentStep + 1); }
        return;
      }
      const key = event.key.toLowerCase();
      const count = active.options.length;
      const pickIndex = (index: number) => {
        event.preventDefault();
        setPicks((prev) => ({ ...prev, [active.id]: index }));
        playSelect();
        document.getElementById(`tp-opt-${active.id}-${index}`)?.focus({ preventScroll: true });
      };
      if (event.key === 'Enter' && pick !== undefined && !committing && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') {
        event.preventDefault();
        void commit();
        return;
      }
      let next: number | null = null;
      if (/^[1-4]$/.test(event.key) && Number(event.key) <= count) next = Number(event.key) - 1;
      else if (key.length === 1 && key >= 'a' && key <= 'd' && key.charCodeAt(0) - 97 < count) next = key.charCodeAt(0) - 97;
      else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = ((pick ?? -1) + 1 + count) % count;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = ((pick ?? 0) - 1 + count) % count;
      if (next !== null) pickIndex(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, committing, commit, currentStep, gotoStep, pick, verdict]);

  const toggleSandbox = () => {
    if (!active) return;
    if (sandboxOpen) {
      setSandboxOpen(false);
      return;
    }
    if (sandboxTraceRef.current !== active.id) {
      sandboxTraceRef.current = active.id;
      setSandboxCode(active.code);
    }
    setSandboxResult(null);
    setSandboxError('');
    setSandboxEditorError('');
    setSandboxOpen(true);
  };

  const runExperiment = async () => {
    if (!active || sandboxRunning) return;
    setSandboxRunning(true);
    setSandboxError('');
    try {
      const result = await runCode(active.language, sandboxCode);
      setSandboxResult(result);
    } catch (error) {
      setSandboxError((error as Error)?.message || 'The sandbox could not run this snippet.');
    } finally {
      setSandboxRunning(false);
    }
  };

  if (loading) {
    return (
      <div className="tp-wrap" aria-busy="true">
        <Skeleton kind="line" />
        <Skeleton kind="card" />
      </div>
    );
  }

  if (loadError) {
    return (
      <Card>
        <Empty
          icon={<CircleHelp size={26} />}
          title="Trace & Predict could not be loaded"
          text={loadError}
          action={<Button variant="secondary" onClick={load}>Retry</Button>}
        />
      </Card>
    );
  }

  if (!active) {
    return (
      <Card>
        <Empty
          icon={<CircleHelp size={26} />}
          title="No traces for this world yet"
          text="Try a Concept Check or Bug Autopsy while new traces are being written."
        />
      </Card>
    );
  }

  const SandboxEditor = sandboxEditor?.FocusCodeEditor;
  const lines = active.code.split('\n');
  const activeLine = verdict ? step?.line ?? null : active.breakpointLine;
  const stage = step && typeof step.vars?.stage === 'string' ? step.vars.stage : null;
  const watchEntries = step ? Object.entries(step.vars).filter(([key]) => key !== 'stage') : [];

  return (
    <div className="tp-wrap">
      <div className="ba-case-rail" role="group" aria-label="Trace snippets">
        {traces.map((trace) => {
          const done = verdicts[trace.id];
          return (
            <button
              key={trace.id}
              type="button"
              className={cx('ba-case-chip', trace.id === active.id && 'active')}
              aria-pressed={trace.id === active.id}
              onClick={() => setActiveId(trace.id)}
            >
              {done && <span className={cx('dot', !done.correct && 'miss')} aria-hidden />}
              {trace.title}
            </button>
          );
        })}
      </div>

      <div className="tp-card">
        <div className="tp-head">
          <div>
            <h3>{active.title}</h3>
            <p className="ba-meta">{LANGUAGE_LABEL[active.language]} · step trace unlocks after you commit</p>
          </div>
          <span className="tp-bp-caption"><span className="tp-bp-dot" aria-hidden /> Breakpoint L{active.breakpointLine}</span>
        </div>

        <div className="tp-code" role="group" aria-label="Code snippet">
          {lines.map((line, i) => {
            const n = i + 1;
            const isActive = activeLine === n;
            const isBreakpoint = active.breakpointLine === n;
            return (
              <div key={i} className={cx('tp-code-row', isActive && 'active')}>
                <span className="tp-code-num" aria-hidden>
                  {isBreakpoint && <span className="tp-bp-dot" title={`Breakpoint line ${n}`} />}
                  {n}
                </span>
                <code className="tp-code-text">{line || ' '}</code>
              </div>
            );
          })}
        </div>

        <div className="tp-options" role="radiogroup" aria-label="Possible outputs or states">
          {active.options.map((option, i) => {
            const selected = pick === i;
            const isCorrect = Boolean(verdict && verdict.correctIndex === i);
            const isWrongPick = Boolean(verdict && verdict.selectedIndex === i && verdict.correctIndex !== i);
            return (
              <button
                key={i}
                id={`tp-opt-${active.id}-${i}`}
                type="button"
                role="radio"
                tabIndex={verdict ? -1 : (selected || (pick === undefined && i === 0) ? 0 : -1)}
                aria-checked={verdict ? verdict.selectedIndex === i : selected}
                className={cx(
                  'tp-option',
                  !verdict && selected && 'selected',
                  isCorrect && 'correct',
                  isWrongPick && 'wrong',
                  verdict && !isCorrect && !isWrongPick && 'dimmed',
                )}
                disabled={Boolean(verdict) || committing}
                onClick={() => {
                  if (verdict) return;
                  setPicks((prev) => ({ ...prev, [active.id]: i }));
                  playSelect();
                }}
              >
                <span className="cc-key" aria-hidden>{String.fromCharCode(65 + i)}</span>
                <span className="tp-option-text">{option}</span>
                {verdict && isCorrect && <Check size={15} className="cc-option-mark ok" aria-hidden />}
                {verdict && isWrongPick && <X size={15} className="cc-option-mark bad" aria-hidden />}
              </button>
            );
          })}
        </div>

        {!verdict && (
          <div className="ba-actions">
            <span className="tp-locked-note">
              {pick === undefined ? 'Predict first — the stepper stays locked until you commit.' : `You picked ${String.fromCharCode(65 + pick)}. Commit to unlock the step trace.`}
            </span>
            <Button disabled={pick === undefined} loading={committing} onClick={() => void commit()}>
              Commit prediction
            </Button>
          </div>
        )}

        {verdict && (
          <>
            <div className={cx('tp-verdict', verdict.correct ? 'ok' : 'bad')} role="status">
              <div className="tp-verdict-head">
                {verdict.correct ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />}
                <span>
                  {verdict.correct ? 'Prediction correct' : `Not quite — the answer is ${String.fromCharCode(65 + verdict.correctIndex)}`}
                </span>
              </div>
              <p>{verdict.explanation}</p>
            </div>

            <div className="tp-stepper">
              <div className="tp-stepper-head">
                <span className="tp-stepper-title">Step trace{stage ? ` · ${stage}` : ''}</span>
                <span className="tp-step-count">Step {currentStep + 1} of {steps.length}</span>
              </div>
              <p className="tp-locked-note" style={{ margin: 0 }}>
                <span className="tp-bp-dot" aria-hidden /> Active line L{activeLine}{step?.stdout ? ' · stdout visible' : ''}
              </p>
              <div className="tp-controls" role="group" aria-label="Step trace controls">
                <Button size="sm" variant="secondary" icon={<ArrowLeft size={14} />} disabled={currentStep <= 0} onClick={() => gotoStep(currentStep - 1)}>
                  Prev
                </Button>
                <Button size="sm" variant="secondary" iconRight={<ArrowRight size={14} />} disabled={currentStep >= steps.length - 1} onClick={() => gotoStep(currentStep + 1)}>
                  Next
                </Button>
                <Button size="sm" variant={playing ? 'primary' : 'ghost'} icon={playing ? <Pause size={14} /> : <Play size={14} />} disabled={steps.length <= 1} onClick={togglePlay}>
                  {playing ? 'Pause' : 'Play 1×'}
                </Button>
                <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => gotoStep(0)} disabled={currentStep === 0 && !playing}>
                  Reset
                </Button>
              </div>

              {step && watchEntries.length > 0 && (
                <div className="tp-watch">
                  <span className="tp-watch-label">Variables</span>
                  <div className="tp-watch-grid">
                    {watchEntries.map(([name, value]) => (
                      <div className="tp-watch-cell" key={name}>
                        <span className="tp-watch-name">{name}</span>
                        <span className="tp-watch-val">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step?.stdout !== undefined && step.stdout !== '' && (
                <div className="tp-watch">
                  <span className="tp-stdout-label">Stdout (so far)</span>
                  <pre className="tp-stdout">{step.stdout}</pre>
                </div>
              )}

              {step?.table && (
                <div className="tp-watch">
                  <span className="tp-stdout-label">Table{stage ? ` · ${stage}` : ''}</span>
                  <div className="tp-table-wrap">
                    <table className="tp-table">
                      <thead>
                        <tr>
                          {step.table.columns.map((column, i) => <th key={i} scope="col">{column}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {step.table.rows.map((row, r) => (
                          <tr key={r}>
                            {row.map((cell, c) => <td key={c}>{cell === null || cell === undefined ? 'NULL' : String(cell)}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {steps.length === 0 && <p className="muted" style={{ margin: 0 }}>No steps were recorded for this trace.</p>}
            </div>

            <div className="tp-sandbox">
              <div className="row wrap" style={{ gap: 8 }}>
                <Button size="sm" variant="soft" icon={<FlaskConical size={14} />} aria-expanded={sandboxOpen} onClick={toggleSandbox}>
                  {sandboxOpen ? 'Close sandbox' : 'Experiment in sandbox'}
                </Button>
                <span className="tp-sandbox-meta">Runs in your browser only</span>
              </div>
              {sandboxOpen && (
                <>
                  {SandboxEditor ? (
                    <div className="ba-fix-editor">
                      <SandboxEditor
                        ref={sandboxRef}
                        value={sandboxCode}
                        onChange={setSandboxCode}
                        fileKey={`trace:${active.id}`}
                        language={active.language}
                        onRun={() => void runExperiment()}
                        ariaLabel={`Sandbox editor for ${active.title}`}
                      />
                    </div>
                  ) : (
                    <p className="muted" style={{ margin: 0 }}>{sandboxEditorError || 'Loading the editor…'}</p>
                  )}
                  <div className="row wrap" style={{ gap: 8 }}>
                    <Button size="sm" icon={<Play size={14} />} loading={sandboxRunning} onClick={() => void runExperiment()}>
                      {sandboxRunning ? 'Running…' : 'Run snippet'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<RotateCcw size={13} />}
                      disabled={sandboxRunning}
                      onClick={() => { setSandboxCode(active.code); setSandboxResult(null); setSandboxError(''); sandboxRef.current?.resetTo(active.code); }}
                    >
                      Reset snippet
                    </Button>
                  </div>
                  {sandboxError && <p role="alert" className="composer-notice">{sandboxError}</p>}
                  {sandboxResult && (
                    <>
                      {sandboxResult.status === 'timeout' && (
                        <p role="alert" className="tp-sandbox-out err">The snippet timed out (possible infinite loop).</p>
                      )}
                      {sandboxResult.status === 'unavailable' || sandboxResult.status === 'error' ? (
                        <pre className="tp-sandbox-out err">{sandboxResult.error || sandboxResult.stdout || 'The sandbox could not run this snippet.'}</pre>
                      ) : (
                        <>
                          {sandboxResult.stdout && <pre className="tp-sandbox-out">{sandboxResult.stdout}</pre>}
                          {sandboxResult.table && (
                            <div className="tp-table-wrap">
                              <table className="tp-table">
                                <thead>
                                  <tr>
                                    {sandboxResult.table.columns.map((column, i) => <th key={i} scope="col">{column}</th>)}
                                  </tr>
                                </thead>
                                <tbody>
                                  {sandboxResult.table.rows.map((row, r) => (
                                    <tr key={r}>
                                      {row.map((cell, c) => <td key={c}>{cell === null || cell === undefined ? 'NULL' : String(cell)}</td>)}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                          {!sandboxResult.stdout && !sandboxResult.table && (
                            <pre className="tp-sandbox-out">(No output — the snippet ran cleanly.)</pre>
                          )}
                        </>
                      )}
                      <span className="tp-sandbox-meta">
                        {sandboxResult.status} · {formatClock(Math.max(0, Math.round(sandboxResult.durationMs / 1000)))} · runs locally in your browser
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
