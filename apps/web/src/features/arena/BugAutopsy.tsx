/**
 * Bug Autopsy — tap the broken line, name the root cause in an opaque Sheet,
 * read the verdict, then optionally flip a failing WASM check from red to
 * green in FocusCodeEditor.
 *
 * Guest-safe: GET /api/agora/flaws and POST /api/agora/flaws/:id/attempt grade
 * guests statelessly with zero DB writes. Peer comments and publishing stay
 * signed-in only and never block the autopsy flow.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleHelp, MessageSquare, Plus, RotateCcw, Sparkles, Wrench, X } from 'lucide-react';
import { useApp } from '../../app/store';
import { apiGet, apiPost } from '../../lib/api';
import { cx, formatClock } from '../../lib/format';
import { runTests, type SandboxResult } from '../../lib/sandbox';
import { playMiss, playPass, playSelect } from '../../lib/arenaSound';
import { Sheet } from '../../motion/primitives';
import { Button, Card, Empty, Skeleton, useToast } from '../../components/primitives';
import { tzOffsetMinutes } from '../profile/types';

type MasteryBadge = { title: string; score: number } | null;
type Diagnosis = { id: string; label: string };
type FixLanguage = 'javascript' | 'python' | 'sql';
type FixSpec = { language: FixLanguage; files: Record<string, string>; testCode: string };
type Flaw = {
  id: string;
  title: string;
  lines: string[];
  authorName: string;
  kind: string;
  topicId: string;
  attempted: boolean;
  pickedLine: number | null;
  correct: boolean | null;
  attempts: number;
  peersCaughtPct: number | null;
  masteryBadge?: MasteryBadge;
  diagnoses?: Diagnosis[];
  buggyLine?: number;
  explanation?: string;
  fixSpec?: FixSpec;
  diagnosisCorrect?: boolean | null;
  diagnosisReason?: string | null;
};
type Verdict = {
  correct: boolean;
  buggyLine: number;
  explanation: string;
  pickedLine: number;
  diagnosisCorrect?: boolean | null;
  diagnosisReason?: string | null;
  fixSpec?: FixSpec;
  peersCaughtPct: number | null;
};
type FlawComment = { id: string; authorName: string; body: string; createdAt: string; masteryBadge?: MasteryBadge };
type FlawQuestionResult = {
  correct: boolean;
  buggyLine: number;
  explanation: string;
  pickedLine: number;
  alreadyAttempted?: boolean;
  peersCaughtPct: number | null;
  diagnosisCorrect?: boolean | null;
  diagnosisReason?: string | null;
  fixSpec?: FixSpec;
};

function Badge({ badge }: { badge?: MasteryBadge }) {
  if (!badge) return null;
  return <span className="pill pill-accent">{badge.title} · {badge.score}% mastery</span>;
}

function editableFiles(spec: FixSpec): string[] {
  const keys = Object.keys(spec.files);
  const editable = keys.filter((name) => name !== 'schema.sql' && name !== 'seed.sql');
  return editable.length ? editable : keys;
}

/* --------------------------------------------------------- peer thread */

function FlawThread({ flawId }: { flawId: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<FlawComment[] | null>(null);
  const [commentsError, setCommentsError] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setCommentsError('');
    apiGet(`/api/agora/flaws/${encodeURIComponent(flawId)}/comments`)
      .then((data) => setComments(data.comments || []))
      .catch((error: Error) => setCommentsError(error?.message || 'This thread could not be loaded.'));
  }, [flawId]);

  useEffect(() => {
    setOpen(false);
    setComments(null);
    setCommentsError('');
    setDraft('');
  }, [flawId]);
  useEffect(() => { if (open && comments === null) load(); }, [open, comments, load]);

  const post = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const data = await apiPost(`/api/agora/flaws/${encodeURIComponent(flawId)}/comments`, { body });
      setComments((prev) => [...(prev || []), data.comment]);
      setDraft('');
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That intuition did not post.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flaw-thread">
      <Button
        size="sm"
        variant="ghost"
        icon={<MessageSquare size={14} />}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        style={{ justifySelf: 'start' }}
      >
        {open ? 'Hide intuition thread' : `Peer intuition${comments ? ` (${comments.length})` : ''}`}
      </Button>
      {open && (
        <>
          {comments === null && commentsError ? (
            <span className="row wrap" role="alert">
              <span className="composer-notice">{commentsError}</span>
              <Button size="sm" variant="secondary" onClick={load}>Retry</Button>
            </span>
          ) : comments === null ? (
            <p className="muted">Loading the thread…</p>
          ) : comments.length === 0 ? (
            <p className="muted">No intuitions yet — why does that line break? Be the first voice.</p>
          ) : (
            <ul className="agora-comments">
              {comments.map((comment) => (
                <li key={comment.id}>
                  <b>{comment.authorName}</b> <Badge badge={comment.masteryBadge} />
                  <p>{comment.body}</p>
                </li>
              ))}
            </ul>
          )}
          <form className="row" onSubmit={(event) => { event.preventDefault(); void post(); }}>
            <input
              className="input grow"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Share the intuition that spots it…"
              aria-label="Your intuition on this flaw card"
              maxLength={2000}
            />
            <Button type="submit" disabled={busy || draft.trim().length < 2}>{busy ? 'Posting…' : 'Post'}</Button>
          </form>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ component */

export function BugAutopsy({ goal }: { goal: string }) {
  const { guest, topics, refresh, openChat, openSignIn, companionName } = useApp();
  const { toast } = useToast();

  const [flaws, setFlaws] = useState<Flaw[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeId, setActiveId] = useState('');
  const [selectedLines, setSelectedLines] = useState<Record<string, number>>({});
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const loadSeqRef = useRef(0);

  // Live mini-fix state (one editor at a time, reset on case change).
  const [fixOpen, setFixOpen] = useState(false);
  const [fixFiles, setFixFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState('');
  const [fixRunning, setFixRunning] = useState(false);
  const [fixResult, setFixResult] = useState<SandboxResult | null>(null);
  const [fixError, setFixError] = useState('');
  const [editorFocused, setEditorFocused] = useState(false);
  type FocusCodeEditorHandleLike = import('../craft/build/FocusCodeEditor').FocusCodeEditorHandle;
  const editorRef = useRef<FocusCodeEditorHandleLike | null>(null);
  const [editorApi, setEditorApi] = useState<{ FocusCodeEditor: typeof import('../craft/build/FocusCodeEditor').FocusCodeEditor; MobileSymbolBar: typeof import('../craft/build/MobileSymbolBar').MobileSymbolBar } | null>(null);

  // Publish composer (signed-in only).
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [codeText, setCodeText] = useState('');
  const [buggyLine, setBuggyLine] = useState(1);
  const [explanation, setExplanation] = useState('');
  const [topicId, setTopicId] = useState('');

  // CodeMirror and the symbol bar are heavy; load them only once a fix opens.
  useEffect(() => {
    if (!fixOpen || editorApi) return undefined;
    let alive = true;
    Promise.all([
      import('../craft/build/FocusCodeEditor'),
      import('../craft/build/MobileSymbolBar'),
    ])
      .then(([editorModule, barModule]) => {
        if (alive) setEditorApi({ FocusCodeEditor: editorModule.FocusCodeEditor, MobileSymbolBar: barModule.MobileSymbolBar });
      })
      .catch(() => { if (alive) setFixError('The code editor could not be loaded.'); });
    return () => { alive = false; };
  }, [editorApi, fixOpen]);

  const load = useCallback(() => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError('');
    apiGet(`/api/agora/flaws?goal=${encodeURIComponent(goal)}`)
      .then((data) => {
        if (seq !== loadSeqRef.current) return;
        const list: Flaw[] = data.flaws || [];
        setFlaws(list);
        const seeded: Record<string, Verdict> = {};
        for (const flaw of list) {
          if (flaw.attempted && typeof flaw.buggyLine === 'number') {
            seeded[flaw.id] = {
              correct: Boolean(flaw.correct),
              buggyLine: flaw.buggyLine,
              explanation: flaw.explanation || '',
              pickedLine: flaw.pickedLine || flaw.buggyLine,
              diagnosisCorrect: flaw.diagnosisCorrect ?? null,
              diagnosisReason: flaw.diagnosisReason ?? null,
              fixSpec: flaw.fixSpec,
              peersCaughtPct: flaw.peersCaughtPct,
            };
          }
        }
        setVerdicts(seeded);
        setActiveId((prev) => (
          prev && list.some((flaw) => flaw.id === prev)
            ? prev
            : (list.find((flaw) => !seeded[flaw.id])?.id || list[0]?.id || '')
        ));
      })
      .catch((error: Error) => { if (seq === loadSeqRef.current) setLoadError(error?.message || 'Bug Autopsy cases could not be loaded.'); })
      .finally(() => { if (seq === loadSeqRef.current) setLoading(false); });
  }, [goal]);

  useEffect(() => { load(); }, [load]);

  const active = useMemo(() => flaws.find((flaw) => flaw.id === activeId) || flaws[0] || null, [activeId, flaws]);
  const activeVerdict = active ? verdicts[active.id] : undefined;
  const selectedLine = active ? selectedLines[active.id] ?? null : null;
  const diagnoses = active?.diagnoses || [];

  // Reset per-case transient UI when the learner switches case.
  useEffect(() => {
    setSheetOpen(false);
    setSubmitting(false);
    setFixOpen(false);
    setFixFiles({});
    setActiveFile('');
    setFixResult(null);
    setFixError('');
    setEditorFocused(false);
  }, [activeId]);

  const submitAttempt = useCallback(async (flaw: Flaw, line: number, diagnosisId?: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const data: FlawQuestionResult = await apiPost(`/api/agora/flaws/${encodeURIComponent(flaw.id)}/attempt`, {
        line,
        ...(diagnosisId ? { diagnosisId } : {}),
        tzOffsetMinutes: tzOffsetMinutes(),
      });
      const verdict: Verdict = {
        correct: Boolean(data.correct),
        buggyLine: data.buggyLine,
        explanation: data.explanation || '',
        pickedLine: data.pickedLine ?? line,
        diagnosisCorrect: data.diagnosisCorrect ?? null,
        diagnosisReason: data.diagnosisReason ?? null,
        fixSpec: data.fixSpec,
        peersCaughtPct: data.peersCaughtPct ?? null,
      };
      setVerdicts((prev) => ({ ...prev, [flaw.id]: verdict }));
      setFlaws((prev) => prev.map((item) => (
        item.id === flaw.id
          ? { ...item, attempted: true, correct: verdict.correct, pickedLine: line }
          : item
      )));
      setSheetOpen(false);
      if (verdict.correct && verdict.diagnosisCorrect !== false) playPass();
      else playMiss();
      if (!guest) void refresh();
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That attempt could not be recorded.', tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  }, [guest, refresh, submitting, toast]);

  const inspect = () => {
    if (!active || activeVerdict || selectedLine === null) return;
    playSelect();
    if (diagnoses.length > 0) setSheetOpen(true);
    else void submitAttempt(active, selectedLine);
  };

  const openFix = () => {
    const spec = activeVerdict?.fixSpec;
    if (!spec) return;
    const files = editableFiles(spec);
    setFixFiles({ ...spec.files });
    setActiveFile(files[0] || Object.keys(spec.files)[0] || '');
    setFixResult(null);
    setFixError('');
    setFixOpen(true);
  };

  const resetFixFile = () => {
    const spec = activeVerdict?.fixSpec;
    if (!spec || !activeFile) return;
    const original = spec.files[activeFile] || '';
    setFixFiles((prev) => ({ ...prev, [activeFile]: original }));
    setFixResult(null);
    setFixError('');
    editorRef.current?.resetTo(original);
  };

  // Any edit invalidates the previous run — never show a stale green result.
  const editFixFile = (value: string) => {
    setFixFiles((prev) => ({ ...prev, [activeFile]: value }));
    setFixResult(null);
    if (fixError) setFixError('');
  };

  const runFix = async () => {
    const spec = activeVerdict?.fixSpec;
    if (!spec || !activeFile || fixRunning) return;
    playSelect();
    setFixRunning(true);
    setFixError('');
    try {
      const files = { ...fixFiles };
      const result = await runTests(spec.language, files[activeFile] || '', spec.testCode, { files, replaceFiles: true });
      setFixResult(result);
      const tests = result.tests || [];
      const allPassed = result.status === 'completed' && tests.length > 0 && tests.every((test) => test.passed);
      if (allPassed) playPass();
      else playMiss();
    } catch (error) {
      setFixError((error as Error)?.message || 'The sandbox could not run this check.');
    } finally {
      setFixRunning(false);
    }
  };

  const askCompanion = () => {
    if (!active || !activeVerdict) return;
    const picked = activeVerdict.pickedLine;
    const passage = [
      `Bug Autopsy · ${active.title}`,
      '',
      `Snippet:\n${active.lines.map((line, i) => `${i + 1}. ${line}`).join('\n')}`,
      '',
      `I picked line ${picked}. The bug is on line ${activeVerdict.buggyLine}.`,
      `Result: ${activeVerdict.correct ? 'Caught the line' : 'Missed the line'}`,
      activeVerdict.diagnosisCorrect !== undefined && activeVerdict.diagnosisCorrect !== null
        ? `Root-cause diagnosis: ${activeVerdict.diagnosisCorrect ? 'correct' : 'missed'}.`
        : '',
      `Why it breaks: ${activeVerdict.explanation}`,
      activeVerdict.diagnosisReason ? `Root cause: ${activeVerdict.diagnosisReason}` : '',
    ].filter(Boolean).join('\n');
    openChat({ topicId: active.topicId, passage: passage.slice(0, 3000) });
  };

  const submitFlaw = async () => {
    const lines = codeText.split('\n').map((line) => line.trimEnd()).filter((line) => line.trim());
    try {
      await apiPost('/api/agora/flaws', {
        goal, title: title.trim(), lines, buggyLine, explanation: explanation.trim(), topicId: topicId || undefined,
      });
      toast({ text: 'Flaw card published.', tone: 'success' });
      setShowComposer(false);
      setTitle('');
      setCodeText('');
      setExplanation('');
      setBuggyLine(1);
      load();
    } catch (error) {
      toast({ text: (error as Error)?.message || 'That card could not be published.', tone: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="ba-wrap" aria-busy="true">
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
          title="Bug Autopsy could not be loaded"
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
          title="No bug cases yet"
          text="New cases arrive daily. Try a Concept Check or the 3-Min Surge while you wait."
        />
      </Card>
    );
  }

  const spec = activeVerdict?.fixSpec;
  const fixSpec = spec;
  const fileOptions = fixSpec ? editableFiles(fixSpec) : [];
  const fixTests = fixResult?.tests || [];
  const fixAllPassed = Boolean(fixResult && fixResult.status === 'completed' && fixTests.length > 0 && fixTests.every((test) => test.passed));
  const FixEditor = editorApi?.FocusCodeEditor;
  const SymbolBar = editorApi?.MobileSymbolBar;

  return (
    <div className="ba-wrap">
      <div className="ba-case-rail" role="group" aria-label="Bug Autopsy cases">
        {flaws.map((flaw) => {
          const done = verdicts[flaw.id];
          return (
            <button
              key={flaw.id}
              type="button"
              className={cx('ba-case-chip', flaw.id === active.id && 'active')}
              aria-pressed={flaw.id === active.id}
              onClick={() => setActiveId(flaw.id)}
            >
              {done && <span className={cx('dot', !done.correct && 'miss')} aria-hidden />}
              {flaw.title}
            </button>
          );
        })}
      </div>

      <div className="ba-card">
        <div className="ba-head">
          <div>
            <h3>{active.title}</h3>
            <p className="ba-meta">
              by {active.authorName} · {active.kind === 'seed' ? 'Daily case' : 'Peer case'} · {active.lines.length} lines
              {!activeVerdict && active.attempts > 0 ? ` · ${active.attempts} learner${active.attempts === 1 ? '' : 's'} tried` : ''}
            </p>
          </div>
          <Badge badge={active.masteryBadge} />
        </div>

        <p className="ba-hint">
          {activeVerdict
            ? activeVerdict.correct
              ? 'Caught it. Read why the line breaks, then try the fix below.'
              : 'The broken line is marked. Read why it breaks, then try the fix below.'
            : 'Tap the exact broken line. Then name the failure mode.'}
        </p>

        <ol className="ba-lines">
          {active.lines.map((line, i) => {
            const n = i + 1;
            const isSelected = !activeVerdict && selectedLine === n;
            const isBuggy = Boolean(activeVerdict && n === activeVerdict.buggyLine);
            const isMiss = Boolean(activeVerdict && activeVerdict.pickedLine === n && n !== activeVerdict.buggyLine);
            return (
              <li key={i}>
                <button
                  type="button"
                  className={cx('ba-line', isSelected && 'selected', isBuggy && 'buggy', isMiss && 'miss')}
                  disabled={Boolean(activeVerdict) || submitting}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (activeVerdict || submitting) return;
                    setSelectedLines((prev) => ({ ...prev, [active.id]: n }));
                    playSelect();
                  }}
                >
                  <span className="ba-line-num">{n}</span>
                  <code>{line}</code>
                </button>
              </li>
            );
          })}
        </ol>

        {!activeVerdict && (
          <div className="ba-actions">
            <span className="ba-selected-label">
              {selectedLine !== null ? <>Selected: <b>L{selectedLine}</b></> : 'No line selected yet'}
            </span>
            <Button icon={<Wrench size={15} />} disabled={selectedLine === null || submitting} loading={submitting && diagnoses.length === 0} onClick={inspect}>
              {selectedLine !== null ? `Inspect L${selectedLine}` : 'Inspect line'}
            </Button>
          </div>
        )}

        {activeVerdict && (
          <div className={cx('ba-verdict', activeVerdict.correct ? 'ok' : 'bad')} role="status">
            <div className="ba-verdict-head">
              {activeVerdict.correct ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />}
              <span>
                {activeVerdict.correct ? 'Caught it' : 'Not that line'} — the bug is on L{activeVerdict.buggyLine}
              </span>
              {activeVerdict.correct && !guest && <span className="pill pill-success">+15 XP</span>}
            </div>
            <p>{activeVerdict.explanation}</p>
            {activeVerdict.diagnosisCorrect !== undefined && activeVerdict.diagnosisCorrect !== null && (
              <div className={cx('ba-diag-result', activeVerdict.diagnosisCorrect ? 'ok' : 'bad')}>
                <b>{activeVerdict.diagnosisCorrect ? 'Root cause spotted' : 'Root cause missed'}</b>
                <span>{activeVerdict.diagnosisReason || (activeVerdict.diagnosisCorrect ? 'You named the right failure mode.' : 'Re-read the explanation and name the mechanism.')}</span>
              </div>
            )}
            {activeVerdict.peersCaughtPct !== null && (
              <p className="muted" style={{ fontSize: 12.5 }}>{activeVerdict.peersCaughtPct}% of peers caught it.</p>
            )}
            <div className="row wrap" style={{ gap: 8 }}>
              {spec && !fixOpen && (
                <Button size="sm" variant="soft" icon={<Wrench size={14} />} onClick={openFix}>Try the fix</Button>
              )}
              <Button size="sm" variant="ghost" icon={<Sparkles size={14} />} onClick={askCompanion}>Ask {companionName}</Button>
            </div>

            {fixOpen && fixSpec && (
              <div className="ba-fix">
                <div className="ba-fix-head">
                  <div>
                    <strong>Live mini-fix</strong>
                    <p className="ba-meta" style={{ marginTop: 2 }}>Fix the code in the sandbox until every check passes.</p>
                  </div>
                  <div className="ba-fix-files" role="group" aria-label="Fix files">
                    {fileOptions.map((file) => (
                      <button
                        key={file}
                        type="button"
                        className={cx('ba-fix-file', file === activeFile && 'active')}
                        aria-pressed={file === activeFile}
                        onClick={() => { setActiveFile(file); setFixResult(null); setFixError(''); }}
                      >
                        {file}
                      </button>
                    ))}
                  </div>
                </div>

                {FixEditor && activeFile ? (
                  <>
                    <div className="ba-fix-editor">
                      <FixEditor
                        ref={editorRef}
                        value={fixFiles[activeFile] ?? ''}
                        onChange={editFixFile}
                        fileKey={`autopsy:${active.id}:${activeFile}`}
                        language={fixSpec.language}
                        onRun={() => void runFix()}
                        onFocusChange={setEditorFocused}
                        ariaLabel={`Fix ${activeFile}`}
                      />
                    </div>
                    {SymbolBar && (
                      <SymbolBar
                        language={fixSpec.language}
                        visible={editorFocused}
                        running={fixRunning}
                        onInsert={(token) => editorRef.current?.insert(token)}
                        onUndo={() => editorRef.current?.undo()}
                        onRedo={() => editorRef.current?.redo()}
                        onRun={() => void runFix()}
                      />
                    )}
                    <div className="row wrap" style={{ gap: 8 }}>
                      <Button icon={<Check size={15} />} loading={fixRunning} onClick={() => void runFix()}>
                        {fixRunning ? 'Running checks…' : 'Run checks'}
                      </Button>
                      <Button variant="ghost" size="sm" icon={<RotateCcw size={13} />} onClick={resetFixFile} disabled={fixRunning}>
                        Reset file
                      </Button>
                    </div>
                    <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                      First run starts red; edit the file and run again. Tests execute in your browser sandbox.
                    </p>
                  </>
                ) : (
                  <p className="muted">{fixError || 'Loading the editor…'}</p>
                )}

                {fixError && editorApi && <p role="alert" className="composer-notice">{fixError}</p>}

                {fixResult && (
                  <div className={cx('ba-fix-result', fixAllPassed ? 'ok' : 'bad')} role="status">
                    <strong>
                      {fixAllPassed
                        ? 'All checks pass — the fix holds.'
                        : fixResult.status === 'completed'
                          ? `${fixTests.filter((test) => test.passed).length} of ${fixTests.length} checks pass.`
                          : fixResult.status === 'timeout'
                            ? 'The check timed out.'
                            : 'The check could not finish.'}
                    </strong>
                    {fixTests.length > 0 && (
                      <ul>
                        {fixTests.map((test) => (
                          <li key={test.id}>
                            <span aria-hidden>{test.passed ? '✓' : '✗'}</span>
                            <span>
                              {test.name}
                              {!test.passed && test.error ? ` — ${test.error.split('\n')[0]}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {fixResult.status !== 'completed' && fixResult.error && (
                      <span>{fixResult.error.split('\n')[0]}</span>
                    )}
                    <span>{formatClock(Math.max(0, Math.round(fixResult.durationMs / 1000)))} sandbox run</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {guest ? (
          <div className="row wrap" style={{ gap: 8 }}>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>Peer intuition is open to signed-in learners.</p>
            <Button size="sm" variant="ghost" icon={<MessageSquare size={14} />} onClick={() => openSignIn(true)}>
              Sign in to see peer intuition
            </Button>
          </div>
        ) : (
          <div className="ba-thread">
            <FlawThread flawId={active.id} />
          </div>
        )}
      </div>

      {!guest && (
        <div>
          <Button variant="ghost" size="sm" icon={<Plus size={14} />} onClick={() => setShowComposer((value) => !value)}>
            {showComposer ? 'Close composer' : 'Publish a flaw card'}
          </Button>
          {showComposer && (
            <Card className="agora-composer" style={{ marginTop: 10 }}>
              <label className="field">
                <span className="field-label">Title</span>
                <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. The overflow in the middle" maxLength={160} />
              </label>
              <label className="field">
                <span className="field-label">Code / proof (one line per row)</span>
                <textarea
                  className="textarea code-input"
                  value={codeText}
                  onChange={(event) => { setCodeText(event.target.value); setBuggyLine(1); }}
                  rows={6}
                  spellCheck={false}
                  placeholder={'lo = 0\nhi = n - 1\nmid = (lo + hi) / 2'}
                  aria-label="Flaw card lines"
                />
              </label>
              <div className="agora-composer-row">
                <label className="field">
                  <span className="field-label">Broken line</span>
                  <select className="select" value={buggyLine} onChange={(event) => setBuggyLine(Number(event.target.value))}>
                    {codeText.split('\n').filter((line) => line.trim()).map((_, i) => (
                      <option key={i} value={i + 1}>Line {i + 1}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Place</span>
                  <select className="select" value={topicId} onChange={(event) => setTopicId(event.target.value)}>
                    <option value="">First place in this universe</option>
                    {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
                  </select>
                </label>
              </div>
              <label className="field">
                <span className="field-label">Why it breaks (the reveal)</span>
                <textarea className="textarea" value={explanation} onChange={(event) => setExplanation(event.target.value)} rows={3} maxLength={1000} placeholder="The invariant it violates…" />
              </label>
              <Button
                icon={<Sparkles size={15} />}
                disabled={!title.trim() || !codeText.trim() || !explanation.trim()}
                onClick={() => void submitFlaw()}
              >
                Publish card
              </Button>
            </Card>
          )}
        </div>
      )}

      <Sheet
        open={sheetOpen && Boolean(active) && diagnoses.length > 0}
        onClose={() => { if (!submitting) setSheetOpen(false); }}
        title="Diagnose the root cause"
        eyebrow={selectedLine !== null ? `Inspect L${selectedLine} · ${active.title}` : active.title}
      >
        {selectedLine !== null && (
          <p className="ba-sheet-context">L{selectedLine}: {active.lines[selectedLine - 1]}</p>
        )}
        <p className="ba-sheet-note">Pick the failure mode this line creates. No typing needed.</p>
        <div className="ba-sheet-options" role="group" aria-label="Root cause options">
          {diagnoses.map((diagnosis, i) => (
            <button
              key={diagnosis.id}
              type="button"
              className="ba-sheet-option"
              disabled={submitting || selectedLine === null}
              onClick={() => { if (selectedLine !== null) void submitAttempt(active, selectedLine, diagnosis.id); }}
            >
              <span className="cc-key" aria-hidden>{String.fromCharCode(65 + i)}</span>
              <span className="cc-option-text">{diagnosis.label}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
