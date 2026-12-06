/**
 * The Dean conversation surface, shared by the full-screen Swarm Chat page and
 * the Ctrl+J slide-over drawer.
 *
 * Transport: POST /api/chat/sessions/:id/messages → SSE. The session is created
 * lazily on the first message and its id is remembered per surface, so closing
 * the drawer never loses the thread.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Brain, GraduationCap, Paperclip, RotateCcw, Sparkles, Square, Wrench, X, Zap } from 'lucide-react';
import { apiGet, apiPost } from '../lib/api';
import { postSse } from '../lib/sse';
import { cx } from '../lib/format';
import { RichText } from './RichText';
import { ChatWidgetCard, type ChatWidget } from './ChatWidgets';

export type ChatMode = 'coach' | 'solve' | 'quiz';
export type DeanMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  widgets?: ChatWidget[];
  streaming?: boolean;
  error?: boolean;
};

const MODES: Array<{ id: ChatMode; label: string; hint: string; icon: React.ReactNode }> = [
  { id: 'coach', label: 'Coach', hint: 'Socratic hints, one step at a time', icon: <GraduationCap size={14} /> },
  { id: 'solve', label: 'Solve', hint: 'Direct derivation, proof or debug patch', icon: <Zap size={14} /> },
  { id: 'quiz', label: 'Quiz Me', hint: 'Active recall from the canonical bank', icon: <Brain size={14} /> },
];

const HINTS = [
  { level: 1, label: 'Nudge' },
  { level: 2, label: 'Hint' },
  { level: 3, label: 'Sub-example' },
  { level: 4, label: 'Full derivation' },
];

const PROMPTS: Record<ChatMode, string[]> = {
  coach: ['Why does this fail on empty input?', 'I keep mixing these two rules up', 'Give me the smallest counterexample'],
  solve: ['Derive the time complexity', 'Debug this snippet', 'Show the invariant formally'],
  quiz: ['Quiz me on this topic', 'Give me a hard PYQ', 'Test the usual exam trap'],
};

let localId = 0;
const nextId = () => `m-${Date.now()}-${(localId += 1)}`;

export function DeanChat({
  topicId, passage, sessionId, onSession, onClearPassage, className, autoFocus,
}: {
  topicId?: string;
  passage?: string;
  sessionId?: string | null;
  onSession?: (id: string) => void;
  onClearPassage?: () => void;
  className?: string;
  autoFocus?: boolean;
}) {
  const [messages, setMessages] = useState<DeanMessage[]>([]);
  const [mode, setMode] = useState<ChatMode>('coach');
  const [hintLevel, setHintLevel] = useState(1);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [activity, setActivity] = useState<string[]>([]);
  const [consultant, setConsultant] = useState<{ strategy?: string; misconception?: string } | null>(null);
  const [error, setError] = useState('');
  const session = useRef<string | null>(sessionId || null);
  const loadedFor = useRef<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // A session created by this very surface arrives via onSession while its
    // first turn is in flight — reloading it here would wipe the live thread.
    if (sessionId && loadedFor.current === sessionId) { session.current = sessionId; return; }
    session.current = sessionId || null;
    loadedFor.current = null;
    setMessages([]);
    setError('');
    setActivity([]);
    setConsultant(null);
    if (!sessionId) return;
    let alive = true;
    apiGet(`/api/chat/sessions/${encodeURIComponent(sessionId)}`)
      .then((data) => {
        if (!alive) return;
        loadedFor.current = sessionId;
        setMode((data.mode as ChatMode) || 'coach');
        setMessages((data.messages || []).map((message: any) => ({ id: message.id, role: message.role, content: message.content, widgets: message.widgets || [] })));
      })
      .catch(() => { if (alive) setError('That chat could not be loaded.'); });
    return () => { alive = false; };
  }, [sessionId]);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, activity]);

  useEffect(() => () => { abort.current?.abort(); }, []);

  const ensureSession = useCallback(async (): Promise<string> => {
    if (session.current) return session.current;
    const created = await apiPost('/api/chat/sessions', { topicId, mode });
    session.current = created.id;
    loadedFor.current = created.id;
    onSession?.(created.id);
    return created.id;
  }, [mode, onSession, topicId]);

  const send = useCallback(async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    setInput('');
    setError('');
    setActivity([]);
    setConsultant(null);
    setBusy(true);
    const userMessage: DeanMessage = { id: nextId(), role: 'user', content };
    const assistantId = nextId();
    setMessages((prev) => [...prev, userMessage, { id: assistantId, role: 'assistant', content: '', streaming: true }]);
    const controller = new AbortController();
    abort.current = controller;

    const patchAssistant = (patch: (message: DeanMessage) => DeanMessage) => {
      setMessages((prev) => prev.map((message) => (message.id === assistantId ? patch(message) : message)));
    };

    try {
      const id = await ensureSession();
      await postSse(
        `/api/chat/sessions/${encodeURIComponent(id)}/messages`,
        { content, mode, hintLevel, passage: passage || undefined },
        ({ event, data }) => {
          switch (event) {
            case 'consultant':
              setConsultant({ strategy: data?.strategy, misconception: data?.misconception });
              break;
            case 'tool_start':
              setActivity((prev) => [...prev, `Using ${String(data?.tool || 'a tool').replace(/_/g, ' ')}…`]);
              break;
            case 'tool_result':
              setActivity((prev) => [...prev.slice(0, -1), data?.summary || 'Tool finished']);
              break;
            case 'ui_widget':
              if (data?.widget) patchAssistant((message) => ({ ...message, widgets: [...(message.widgets || []), data.widget] }));
              break;
            case 'text_delta':
              if (data?.text) patchAssistant((message) => ({ ...message, content: message.content + data.text }));
              break;
            case 'error':
              setError(String(data?.message || 'The Dean could not answer right now.'));
              break;
            case 'done':
              patchAssistant((message) => ({ ...message, streaming: false, error: !message.content }));
              break;
            default:
              break;
          }
        },
        controller.signal,
      );
    } catch (caught: any) {
      if (caught?.name !== 'AbortError') setError(String(caught?.message || 'The Dean is offline right now. Please retry.'));
      patchAssistant((message) => ({ ...message, streaming: false, error: !message.content }));
    } finally {
      setBusy(false);
      setActivity([]);
      abort.current = null;
      patchAssistant((message) => ({ ...message, streaming: false }));
    }
  }, [busy, ensureSession, hintLevel, mode, passage]);

  const stop = () => { abort.current?.abort(); abort.current = null; setBusy(false); };

  const reset = () => {
    abort.current?.abort();
    session.current = null;
    loadedFor.current = null;
    onSession?.('');
    setMessages([]);
    setError('');
    setActivity([]);
    setConsultant(null);
  };

  const modeInfo = MODES.find((item) => item.id === mode) || MODES[0];

  return (
    <div className={cx('dean-chat', className)}>
      <header className="dean-head">
        <div className="dean-modes" role="tablist" aria-label="How the Dean should answer">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              className={cx('dean-mode', mode === item.id && 'active')}
              onClick={() => setMode(item.id)}
              title={item.hint}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn" onClick={reset} aria-label="Start a new chat" title="New chat">
          <RotateCcw size={15} />
        </button>
      </header>

      {mode === 'coach' && (
        <div className="dean-hints" role="group" aria-label="Hint level">
          {HINTS.map((hint) => (
            <button key={hint.level} type="button" className={cx('chip chip-sm', hintLevel === hint.level && 'active')} aria-pressed={hintLevel === hint.level} onClick={() => setHintLevel(hint.level)}>
              L{hint.level} {hint.label}
            </button>
          ))}
        </div>
      )}

      {passage && (
        <div className="dean-passage">
          <Paperclip size={13} />
          <span>{passage.length > 180 ? `${passage.slice(0, 180)}…` : passage}</span>
          {onClearPassage && <button type="button" className="icon-btn" onClick={onClearPassage} aria-label="Remove attached passage"><X size={13} /></button>}
        </div>
      )}

      {consultant && (consultant.strategy || consultant.misconception) && (
        <div className="dean-consultant" role="status">
          <Sparkles size={13} />
          <span>
            <b>{String(consultant.strategy || '').replace(/_/g, ' ')}</b>
            {consultant.misconception ? ` · ${consultant.misconception}` : ''}
          </span>
        </div>
      )}

      <div className="dean-stream" ref={scroller} aria-live="polite" aria-busy={busy}>
        {messages.length === 0 && (
          <div className="dean-empty">
            <span className="dean-orb" aria-hidden><GraduationCap size={22} /></span>
            <b>Ask the Dean anything.</b>
            <small>{modeInfo.hint}. It answers from your 259 authored chapters, your progress and the question bank.</small>
            <div className="chip-row">
              {PROMPTS[mode].map((prompt) => (
                <button key={prompt} type="button" className="chip chip-sm" onClick={() => void send(prompt)}>{prompt}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <article key={message.id} className={cx('dean-msg', message.role, message.error && 'error')}>
            {message.role === 'assistant' && <span className="dean-avatar" aria-hidden><GraduationCap size={14} /></span>}
            <div className="dean-bubble">
              {message.content ? <RichText text={message.content} /> : message.streaming ? <span className="dean-typing" aria-label="Writing"><i /><i /><i /></span> : message.error ? <p className="muted">No answer came back. Try again.</p> : null}
              {(message.widgets || []).map((widget, index) => (
                <ChatWidgetCard key={`${message.id}-w-${index}`} widget={widget} topicId={topicId} />
              ))}
            </div>
          </article>
        ))}

        {activity.length > 0 && (
          <div className="dean-activity" role="status">
            <Wrench size={12} />
            {activity[activity.length - 1]}
          </div>
        )}
      </div>

      {error && <p className="dean-error" role="alert">{error}</p>}

      <form
        className="dean-compose"
        onSubmit={(event) => { event.preventDefault(); void send(input); }}
      >
        <textarea
          ref={inputRef}
          className="textarea dean-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(input); }
          }}
          rows={2}
          maxLength={4000}
          placeholder={`Ask the Dean · ${modeInfo.label} mode`}
          aria-label="Message the Dean"
        />
        <div className="dean-compose-foot">
          <small className="muted">{modeInfo.hint}</small>
          {busy ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={stop}><Square size={13} /> Stop</button>
          ) : (
            <button type="submit" className="btn btn-primary btn-sm" disabled={!input.trim()} aria-label="Send">
              <ArrowUp size={15} /> Send
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
