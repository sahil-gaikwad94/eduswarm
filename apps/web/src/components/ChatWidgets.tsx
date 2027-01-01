/**
 * Generative UI widgets rendered inside Swarm Chat.
 *
 * The runtime emits declarative widget objects ("sources", "mastery", "quiz",
 * "code", "mermaid", "spot-the-flaw") instead of raw HTML, so the client owns
 * presentation and nothing model-generated is trusted as markup.
 */
import { useId, useState } from 'react';
import { BookOpen, Brain, CalendarRange, Check, ChevronDown, CircleHelp, Code2, GitBranch, Layers, X } from 'lucide-react';
import { apiPost } from '../lib/api';
import { useApp } from '../app/store';
import { topicForQuestion } from '../lib/catalog';
import { cx } from '../lib/format';
import { CodeBlock, Mermaid, RichText } from './RichText';
import { flashcardsOf, selectedFlashcards } from '../lib/flashcards';
import { diffLines, diffStats } from '../features/craft/build/diff';
import { callWebMcpTool, hasWebMcpTool } from '../lib/webMcpRegistry';
import { haptic } from '../lib/haptics';

export { flashcardsOf, selectedFlashcards } from '../lib/flashcards';
export type { FlashcardDraft } from '../lib/flashcards';

export type ChatWidget = {
  type: string;
  title?: string;
  [key: string]: any;
};

function Frame({ title, icon, children, tone }: { title?: string; icon: React.ReactNode; children: React.ReactNode; tone?: string }) {
  return (
    <section className={cx('chat-widget', tone && `chat-widget-${tone}`)}>
      {title && (
        <header className="chat-widget-head">
          <span className="chat-widget-icon" aria-hidden>{icon}</span>
          <b>{title}</b>
        </header>
      )}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ sources */

function SourcesWidget({ widget }: { widget: ChatWidget }) {
  const [open, setOpen] = useState(false);
  const items: Array<{ label: string; detail?: string }> = widget.items || [];
  if (!items.length) return null;
  return (
    <Frame title={widget.title || 'Grounded in your curriculum'} icon={<BookOpen size={14} />} tone="sources">
      <button type="button" className="chat-sources-toggle" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {items.length} cited passage{items.length === 1 ? '' : 's'}
        <ChevronDown size={14} className={cx('rot', open && 'open')} />
      </button>
      {open && (
        <ul className="chat-source-list">
          {items.map((item, index) => (
            <li key={index}>
              <b>{item.label}</b>
              {item.detail && <small>{item.detail}</small>}
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}

/* ------------------------------------------------------------------ mastery */

function MasteryWidget({ widget }: { widget: ChatWidget }) {
  const stats = [
    widget.dueToday !== undefined ? `${widget.dueToday} due today` : '',
    widget.averageRetrievability !== undefined ? `${widget.averageRetrievability}% recall` : '',
    widget.projectedExamRetention !== undefined ? `${widget.projectedExamRetention}% exam-day recall` : '',
    widget.level ? `level ${widget.level}` : '',
  ].filter(Boolean);
  return (
    <Frame title={widget.title || 'Your live telemetry'} icon={<Brain size={14} />} tone="mastery">
      <div className="chat-telemetry">
        {stats.map((stat) => <span className="pill" key={stat}>{stat}</span>)}
      </div>
      {(widget.weakPrerequisites || []).length > 0 && (
        <p className="chat-widget-note"><b>Rusty prerequisites:</b> {widget.weakPrerequisites.map((item: any) => item.title).join(' · ')}</p>
      )}
      {(widget.activeMisconceptions || []).length > 0 && (
        <ul className="chat-misconceptions">
          {widget.activeMisconceptions.map((item: any, index: number) => (
            <li key={index}><span className="dot-warn" aria-hidden />{item.misconception || item.concept}</li>
          ))}
        </ul>
      )}
    </Frame>
  );
}

/* --------------------------------------------------------------------- quiz */

type DrillQuestion = {
  id: string; question: string; options: string[]; subject?: string; topic?: string;
  difficulty?: string; marks?: number; year?: number;
};

type Graded = {
  correct: boolean; correctAnswer: string; explanation: string; whyItWorks?: string;
  proposedCard?: { cardKey: string; topicId: string; question: string; answer: string } | null;
};

function QuizWidget({ widget, topicId }: { widget: ChatWidget; topicId?: string }) {
  const { topics } = useApp();
  const questions: DrillQuestion[] = widget.questions || [];
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [graded, setGraded] = useState<Record<string, Graded>>({});
  const [minted, setMinted] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  const submit = async (question: DrillQuestion) => {
    const selected = answers[question.id];
    if (selected === undefined || graded[question.id] || busy) return;
    setBusy(question.id);
    try {
      // Grading is server-side: the browser never receives the answer key.
      const result = await apiPost('/api/practice/attempts', {
        topicId: topicForQuestion(question, topics, topicId) || 'algo-complexity',
        questionId: question.id,
        selectedAnswer: question.options[selected],
      });
      setGraded((prev) => ({
        ...prev,
        [question.id]: {
          correct: Boolean(result.attempt?.correct),
          correctAnswer: String(result.attempt?.correctAnswer || ''),
          explanation: String(result.attempt?.solution?.whyItWorks || result.attempt?.solution?.approach || ''),
          whyItWorks: result.attempt?.solution?.commonMistake,
          proposedCard: result.proposedCard || null,
        },
      }));
    } catch (error: any) {
      setGraded((prev) => ({ ...prev, [question.id]: { correct: false, correctAnswer: '', explanation: String(error?.message || 'Could not grade that right now.') } }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Frame title={widget.title || 'Drill it now'} icon={<CircleHelp size={14} />} tone="quiz">
      {questions.map((question) => {
        const result = graded[question.id];
        return (
          <div className="chat-quiz" key={question.id}>
            <p className="chat-quiz-q">{question.question}</p>
            <div className="chat-quiz-options" role="group" aria-label="Answer options">
              {question.options.map((option, index) => {
                const chosen = answers[question.id] === index;
                const isRight = Boolean(result) && option === result.correctAnswer;
                return (
                  <button
                    key={index}
                    type="button"
                    className={cx('chat-quiz-option', chosen && 'chosen', result && isRight && 'right', result && chosen && !result.correct && 'wrong')}
                    onClick={() => !result && setAnswers((prev) => ({ ...prev, [question.id]: index }))}
                    aria-pressed={chosen}
                    disabled={Boolean(result)}
                  >
                    <span className="chat-quiz-letter">{String.fromCharCode(65 + index)}</span>
                    <span>{option}</span>
                    {result && isRight && <Check size={14} />}
                    {result && chosen && !result.correct && <X size={14} />}
                  </button>
                );
              })}
            </div>
            {!result ? (
              <button type="button" className="btn btn-soft btn-sm" disabled={answers[question.id] === undefined || busy === question.id} onClick={() => void submit(question)}>
                {busy === question.id ? <><span className="spinner" /> Checking</> : 'Check answer'}
              </button>
            ) : (
              <div className={cx('chat-quiz-result', result.correct ? 'ok' : 'bad')} role="status">
                <b>{result.correct ? 'Correct.' : `Not quite${result.correctAnswer ? ` — the answer is ${result.correctAnswer}` : ''}.`}</b>
                {result.explanation && <p>{result.explanation}</p>}
                {result.whyItWorks && <p className="muted"><b>Trap:</b> {result.whyItWorks}</p>}
              </div>
            )}
          </div>
        );
      })}
    </Frame>
  );
}

/* --------------------------------------------------------------------- code */

function CodeWidget({ widget }: { widget: ChatWidget }) {
  return (
    <CodeBlock
      title={widget.title}
      language={widget.language || 'python'}
      code={String(widget.content || '')}
      explanation={widget.runnable ? 'Runs in the client-side sandbox (Pyodide / JS worker) — nothing executes on the server.' : undefined}
    />
  );
}

/* ------------------------------------------------------------------ mermaid */

function MermaidWidget({ widget }: { widget: ChatWidget }) {
  const chartId = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Frame title={widget.title || 'Diagram'} icon={<GitBranch size={14} />} tone="diagram">
      <Mermaid chart={String(widget.content || '')} chartId={chartId} title={widget.title} />
    </Frame>
  );
}

/* ----------------------------------------------------------- spot the flaw */

function SpotTheFlawWidget({ widget }: { widget: ChatWidget }) {
  const lines: string[] = widget.lines || String(widget.content || '').split('\n').filter((line: string) => line.trim());
  const [picked, setPicked] = useState<number | null>(null);
  const [published, setPublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const publish = async () => {
    if (publishing || published) return;
    setPublishing(true);
    try {
      await apiPost('/api/agora/flaws', {
        title: widget.title || 'Spot the flaw',
        lines,
        buggyLine: Number(widget.buggyLine || 1),
        explanation: String(widget.explanation || 'Community-submitted flaw card, drafted with your companion.'),
        topicId: widget.topicId || undefined,
        goal: widget.goal || undefined,
      });
      setPublished(true);
    } catch { /* the draft stays on screen; retry remains possible */ }
    finally { setPublishing(false); }
  };
  const buggy = Number(widget.buggyLine || 1);
  return (
    <Frame title={widget.title || 'Spot the flaw'} icon={<Code2 size={14} />} tone="flaw">
      <p className="chat-widget-note">Tap the line you think is broken.</p>
      <ol className="chat-flaw-lines">
        {lines.map((line, index) => {
          const number = index + 1;
          const revealed = picked !== null;
          return (
            <li key={number}>
              <button
                type="button"
                className={cx('chat-flaw-line', revealed && number === buggy && 'buggy', revealed && picked === number && number !== buggy && 'miss')}
                onClick={() => picked === null && setPicked(number)}
                disabled={revealed}
              >
                <span className="chat-flaw-num">{number}</span>
                <code>{line}</code>
              </button>
            </li>
          );
        })}
      </ol>
      {picked !== null && (
        <p className={cx('chat-flaw-reveal', picked === buggy ? 'ok' : 'bad')} role="status">
          {picked === buggy ? 'You found it.' : `Line ${buggy} was the flaw.`}
        </p>
      )}
      {widget.published === false && (
        published ? (
          <p className="chat-widget-note" role="status"><Check size={13} /> Published to the Practice community feed.</p>
        ) : (
          <div className="chat-widget-actions">
            <button type="button" className="btn btn-secondary btn-sm" disabled={publishing} onClick={() => void publish()}>
              {publishing ? 'Publishing…' : 'Publish to Practice'}
            </button>
          </div>
        )
      )}
    </Frame>
  );
}

/* ------------------------------------------------- confirmable write tools */

type ConfirmState =
  | { status: 'idle' }
  | { status: 'busy' }
  | { status: 'done'; message: string }
  | { status: 'error'; message: string };

function usePendingAction(widget: ChatWidget) {
  const [state, setState] = useState<ConfirmState>({ status: 'idle' });
  const [result, setResult] = useState<any>(null);
  const pendingActionId = String(widget.pendingActionId || '');
  const expired = Boolean(widget.expiresAt && new Date(String(widget.expiresAt)).getTime() <= Date.now());
  const act = async (verb: 'confirm' | 'dismiss', body?: Record<string, unknown>) => {
    if (!pendingActionId || state.status === 'busy' || state.status === 'done') return null;
    setState({ status: 'busy' });
    try {
      const applied = await apiPost(`/api/chat/actions/${encodeURIComponent(pendingActionId)}/${verb}`, body || {});
      setResult(applied);
      if (verb === 'dismiss') {
        setState({ status: 'done', message: 'Dismissed — nothing was changed.' });
      } else if (applied?.kind === 'flashcards' || applied?.applied?.cardsAdded !== undefined) {
        const added = Number(applied?.applied?.cardsAdded || 0);
        const existing = Number(applied?.applied?.cardsExisting || 0);
        setState({ status: 'done', message: `Added ${added} card${added === 1 ? '' : 's'}${existing ? ` (${existing} already in your deck)` : ''}.` });
      } else {
        const blocks = Number(applied?.applied?.blocks || 0);
        setState({ status: 'done', message: `Today's plan rebalanced (${blocks} leg${blocks === 1 ? '' : 's'}).` });
      }
      return applied;
    } catch (error: any) {
      setState({ status: 'error', message: String(error?.message || 'That did not go through — it may have expired or already been used.') });
      return null;
    }
  };
  return { state, pendingActionId, expired, act, result };
}

function PlanUpdateWidget({ widget }: { widget: ChatWidget }) {
  const { state, pendingActionId, expired, act } = usePendingAction(widget);
  const before: any = widget.before || {};
  const after: any = widget.after || {};
  const blocks: Array<{ kind?: string; title: string; detail?: string; minutes?: number }> = after.blocks || [];
  if (!blocks.length) return null;
  const total = Number(widget.totalMinutes || after.dailyMinutes || blocks.reduce((n: number, b: any) => n + (Number(b.minutes) || 0), 0));
  return (
    <Frame title={widget.title || 'A rebalanced day'} icon={<CalendarRange size={14} />} tone="plan">
      <p className="chat-widget-note">
        {before.dailyMinutes ? `${before.dailyMinutes} min/day` : 'Your current pace'}
        {' → '}
        <b>{after.dailyMinutes || total} min today</b>
        {blocks.length ? ` · ${blocks.length} leg${blocks.length === 1 ? '' : 's'}` : ''}
      </p>
      <ol className="chat-plan-blocks">
        {blocks.map((block, index) => (
          <li key={index}>
            <span className="chat-plan-min num">{block.minutes || 15}m</span>
            <span><b>{block.title}</b>{block.detail && <small>{block.detail}</small>}</span>
          </li>
        ))}
      </ol>
      {state.status === 'done' ? (
        <p className="chat-widget-note" role="status"><Check size={13} /> {state.message}</p>
      ) : (
        <div className="chat-widget-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!pendingActionId || expired || state.status === 'busy'}
            onClick={() => void act('confirm')}
          >
            {state.status === 'busy' ? 'Applying…' : 'Apply plan'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!pendingActionId || state.status === 'busy'} onClick={() => void act('dismiss')}>
            Keep my day
          </button>
          {expired && <span className="chat-widget-note">This proposal expired — ask the Dean again.</span>}
          {!pendingActionId && !expired && <span className="chat-widget-note">{(widget as any).confirmUnavailable ? 'This proposal could not be prepared — ask again to retry.' : 'Confirmation unavailable for this older message.'}</span>}
        </div>
      )}
      {state.status === 'error' && <p className="chat-widget-note chat-widget-error" role="alert">{state.message}</p>}
    </Frame>
  );
}

/* ------------------------------------------------------- verification chip */

export type VerificationProofData = {
  callId: string;
  language: string;
  code: string;
  passed: boolean;
  stdout: string;
  stderr?: string;
  durationMs: number;
  checksPassed?: number;
  checksTotal?: number;
};

/** Compact emerald proof above a silently-verified answer; tap to unfold. */
export function VerificationProofChip({ proof }: { proof: VerificationProofData }) {
  const [open, setOpen] = useState(false);
  const total = Math.max(1, Number(proof.checksTotal ?? 1));
  const passedCount = proof.checksPassed !== undefined ? Number(proof.checksPassed) : (proof.passed ? total : 0);
  const millis = Math.max(0, Math.round(Number(proof.durationMs) || 0));
  const label = proof.passed
    ? `✓ Verified in ${millis}ms · ${passedCount}/${total} checks`
    : `Verification failed · ${passedCount}/${total} checks`;
  return (
    <section className={cx('chat-verification', proof.passed ? 'passed' : 'failed')}>
      <button
        type="button"
        className="chat-verification-chip"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <span className="chat-verification-label">{label}</span>
        <ChevronDown size={13} className={cx('rot', open && 'open')} aria-hidden />
      </button>
      {open && (
        <div className="chat-verification-detail">
          <CodeBlock title={`${proof.language} · browser sandbox`} language={proof.language} code={proof.code} />
          {(proof.stdout || proof.stderr) && (
            <pre className="chat-verification-output" aria-label="Verification output">
              {proof.stdout || proof.stderr}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------- flashcards ticket */

/** Signed paper/ink ticket: flip-preview each card, tick, then confirm. */
export function FlashcardsConfirmWidget({
  widget, preview = false, onPreviewConfirm,
}: {
  widget: ChatWidget;
  preview?: boolean;
  onPreviewConfirm?: () => void;
}) {
  const { state, pendingActionId, expired, act } = usePendingAction(widget);
  const cards = flashcardsOf(widget);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(cards.map((c) => c.cardKey)));
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  if (!cards.length) return null;

  const toggleCard = (cardKey: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(cardKey)) next.delete(cardKey); else next.add(cardKey);
      return next;
    });
  };
  const toggleFlip = (cardKey: string) => {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(cardKey)) next.delete(cardKey); else next.add(cardKey);
      return next;
    });
  };
  const chosen = selectedFlashcards(widget, selected);
  const confirm = async () => {
    if (preview) { onPreviewConfirm?.(); return; }
    await act('confirm', { cardKeys: chosen.map((c) => c.cardKey) });
  };

  return (
    <section className="chat-widget chat-widget-flashcards chat-widget-ticket" aria-label="Proposed flashcards">
      <header className="chat-widget-head">
        <span className="chat-widget-icon" aria-hidden><Layers size={14} /></span>
        <b>{widget.title || 'Cards worth keeping'}</b>
        <span className="chat-widget-ticket-stamp">awaiting you</span>
      </header>
      <p className="chat-widget-note">Tap a card to preview its answer. Only ticked cards join your deck.</p>
      <ol className="chat-flashcard-list">
        {cards.map((card) => {
          const isFlipped = flipped.has(card.cardKey);
          const isSelected = selected.has(card.cardKey);
          return (
            <li key={card.cardKey} className={cx('chat-flashcard-row', isSelected && 'selected')}>
              <label className="chat-flashcard-check">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleCard(card.cardKey)}
                  aria-label={`Include card: ${card.question.slice(0, 60)}`}
                />
                <span className="sr-only">Include this card</span>
              </label>
              <button
                type="button"
                className="chat-flashcard-preview"
                onClick={() => toggleFlip(card.cardKey)}
                aria-expanded={isFlipped}
              >
                <span className="chat-flashcard-q">{card.question}</span>
                {isFlipped && <span className="chat-flashcard-a">{card.answer}</span>}
                {!isFlipped && <span className="chat-flashcard-hint">tap to preview answer</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {state.status === 'done' ? (
        <p className="chat-widget-note chat-widget-receipt" role="status"><Check size={13} /> {state.message}</p>
      ) : (
        <div className="chat-widget-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!preview && (!pendingActionId || expired || state.status === 'busy' || !chosen.length)}
            onClick={() => void confirm()}
          >
            {state.status === 'busy' ? 'Adding…' : `Add ${chosen.length} Card${chosen.length === 1 ? '' : 's'}`}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!preview && (!pendingActionId || state.status === 'busy')}
            onClick={() => (preview ? undefined : void act('dismiss'))}
          >
            Dismiss
          </button>
          {expired && !preview && <span className="chat-widget-note">This proposal expired — ask your companion again.</span>}
          {!pendingActionId && !expired && !preview && (
            <span className="chat-widget-note">
              {(widget as any).confirmUnavailable ? 'This proposal could not be prepared — ask again to retry.' : 'Confirmation unavailable for this older message.'}
            </span>
          )}
        </div>
      )}
      {state.status === 'error' && <p className="chat-widget-note chat-widget-error" role="alert">{state.message}</p>}
    </section>
  );
}

/* ------------------------------------------------------------ file edit */

/**
 * Inline ghost-diff proposal. "Show in editor" registers the proposal with
 * the workspace, which presents it as a ghost diff; the edit is applied
 * ONLY when the learner accepts it in the editor. Nothing here writes.
 */
export function FileEditWidget({ widget }: { widget: ChatWidget }) {
  const [state, setState] = useState<'idle' | 'shown' | 'dismissed' | 'unavailable'>('idle');
  const path = String(widget.path || 'file');
  const before = String(widget.before || '');
  const after = String(widget.after || '');
  const lines = diffLines(before, after);
  const stats = diffStats(lines);
  const changed = lines.filter((l) => l.kind !== 'same').slice(0, 24);

  const showInEditor = async () => {
    const payload = { path, before, after, ...(widget.expectedHash ? { expectedHash: String(widget.expectedHash) } : {}) };
    if (!hasWebMcpTool('propose_file_edit')) {
      // No active workspace editor owns this file — say so instead of
      // dispatching an event nobody hears and claiming success.
      setState('unavailable');
      return;
    }
    try {
      const result = await callWebMcpTool('propose_file_edit', payload) as { status?: string } | null;
      // Only an actual ghost-diff presentation counts as shown — stale,
      // not-found, not-active and editor-unavailable are all failures here.
      if (result?.status !== 'proposed') { setState('unavailable'); return; }
      setState('shown');
      haptic('success');
    } catch {
      setState('unavailable');
    }
  };

  return (
    <section className="chat-widget chat-widget-fileedit chat-widget-ticket" aria-label={`Proposed edit to ${path}`}>
      <header className="chat-widget-head">
        <span className="chat-widget-icon" aria-hidden><Code2 size={14} /></span>
        <b>{widget.title || 'Suggested fix'}</b>
        <span className="chat-widget-ticket-stamp">{path}</span>
      </header>
      {widget.summary && <p className="chat-widget-note">{String(widget.summary)}</p>}
      <pre className="chat-fileedit-diff" aria-label="Proposed diff">
        {changed.length ? changed.map((line, i) => (
          <span key={i} className={`is-${line.kind}`}>{line.kind === 'add' ? '+' : '-'}{line.text}{'\n'}</span>
        )) : 'No textual change.'}
      </pre>
      {state === 'shown' ? (
        <p className="chat-widget-note chat-widget-receipt" role="status"><Check size={13} /> Diff shown in the editor for {path} — it applies only when you accept it there (+{stats.added} −{stats.removed} proposed). Nothing is saved yet.</p>
      ) : state === 'dismissed' ? (
        <p className="chat-widget-note" role="status">Suggestion dismissed — nothing changed.</p>
      ) : state === 'unavailable' ? (
        <p className="chat-widget-note chat-widget-error" role="alert">This diff could not be shown — the file may have changed since it was proposed, or no editor is listening here. Nothing was changed.</p>
      ) : (
        <div className="chat-widget-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void showInEditor()}>Show in editor</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState('dismissed')}>Reject</button>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ export */

export function ChatWidgetCard({ widget, topicId }: { widget: ChatWidget; topicId?: string }) {
  switch (widget.type) {
    case 'sources': return <SourcesWidget widget={widget} />;
    case 'mastery': return <MasteryWidget widget={widget} />;
    case 'quiz': return <QuizWidget widget={widget} topicId={topicId} />;
    case 'code': return <CodeWidget widget={widget} />;
    case 'mermaid': return <MermaidWidget widget={widget} />;
    case 'spot-the-flaw': return <SpotTheFlawWidget widget={widget} />;
    case 'plan-update': return <PlanUpdateWidget widget={widget} />;
    case 'flashcards': return <FlashcardsConfirmWidget widget={widget} />;
    case 'file-edit': return <FileEditWidget widget={widget} />;
    default:
      return (
        <Frame title={widget.title || widget.type} icon={<CircleHelp size={14} />}>
          <RichText text={String(widget.content || '')} />
        </Frame>
      );
  }
}
