/**
 * Generative UI widgets rendered inside Swarm Chat.
 *
 * The runtime emits declarative widget objects ("sources", "mastery", "quiz",
 * "code", "mermaid", "spot-the-flaw") instead of raw HTML, so the client owns
 * presentation and nothing model-generated is trusted as markup.
 */
import { useMemo, useState } from 'react';
import { BookOpen, Brain, Check, ChevronDown, CircleHelp, Code2, GitBranch, X } from 'lucide-react';
import { apiPost } from '../lib/api';
import { cx } from '../lib/format';
import { CodeBlock, Mermaid, RichText } from './RichText';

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

type Graded = { correct: boolean; correctAnswer: string; explanation: string; whyItWorks?: string };

function QuizWidget({ widget, topicId }: { widget: ChatWidget; topicId?: string }) {
  const questions: DrillQuestion[] = widget.questions || [];
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [graded, setGraded] = useState<Record<string, Graded>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const submit = async (question: DrillQuestion) => {
    const selected = answers[question.id];
    if (selected === undefined || graded[question.id] || busy) return;
    setBusy(question.id);
    try {
      // Grading is server-side: the browser never receives the answer key.
      const result = await apiPost('/api/practice/attempts', {
        topicId: topicId || 'algo-complexity',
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
      explanation={widget.runnable ? 'Runnable code execution arrives with the Pyodide lab (Sprint 3).' : undefined}
    />
  );
}

/* ------------------------------------------------------------------ mermaid */

function MermaidWidget({ widget }: { widget: ChatWidget }) {
  const chartId = useMemo(() => `chat-mmd-${Math.random().toString(36).slice(2, 8)}`, []);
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
          {picked === buggy ? 'You found it.' : `Line ${buggy} was the flaw.`} A peer thread opens under this card once the Agora ships (Sprint 3).
        </p>
      )}
    </Frame>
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
    default:
      return (
        <Frame title={widget.title || widget.type} icon={<CircleHelp size={14} />}>
          <RichText text={String(widget.content || '')} />
        </Frame>
      );
  }
}
