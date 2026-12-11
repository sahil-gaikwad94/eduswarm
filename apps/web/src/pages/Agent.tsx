/**
 * Agent — the swarm, as a destination.
 *
 * A living orb at the top (it ripples while the agents work), the thread as
 * editorial prose with a real thought trace, and a floating composer. From the
 * dock the same conversation opens as a sheet, so this page is where you go to
 * think, not just to ask.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp, BookOpen, ChevronDown, History, Mic, Paperclip, Plus, RotateCcw, Square, Sparkles, Wrench, X, Check,
} from 'lucide-react';
import { useApp } from '../app/store';
import { cx } from '../lib/format';
import { SPRING } from '../motion/primitives';
import { useDictation } from '../lib/speech';
import { RichText } from '../components/RichText';
import { ChatWidgetCard, type ChatWidget } from '../components/ChatWidgets';
import { TutorialPicker } from '../components/TutorialPicker';
import {
  ATTACH_ACCEPT, MAX_ATTACHMENTS_PER_MESSAGE, attachmentErrorMessage, classifyFile, filesFromDataTransfer,
  uploadAttachment, type DeanTutorialRef,
} from '../lib/chatFiles';
import { apiGet, apiPost } from '../lib/api';
import { postSse } from '../lib/sse';
import { Orb } from '../components/noosphere';
import { Button, Chip, EmptyState, IconButton, Skeleton, useToast } from '../components/ui';

type Mode = 'coach' | 'solve' | 'quiz';
type Thought = { id: string; kind: string; text: string; done?: boolean };
type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  widgets?: ChatWidget[];
  thoughts?: Thought[];
  streaming?: boolean;
  error?: boolean;
  stopped?: boolean;
  attachments?: Array<{ id: string; name: string; kind: string }>;
  tutorials?: Array<{ topicId: string; title: string }>;
};
type Session = { id: string; title?: string; topicId?: string; updatedAt?: string; pinned?: boolean };

const MODES: Array<{ id: Mode; label: string; hint: string }> = [
  { id: 'coach', label: 'Coach', hint: 'Socratic — one step at a time' },
  { id: 'solve', label: 'Solve', hint: 'A direct derivation, proof or patch' },
  { id: 'quiz', label: 'Quiz', hint: 'Random recall from the canonical bank' },
];

const PROMPTS: Record<Mode, string[]> = {
  coach: ['Where should I start on this?', 'I keep mixing two rules up', 'Give me the smallest counterexample'],
  solve: ['Derive it fully', 'Debug this snippet', 'Show the invariant formally'],
  quiz: ['Quiz me on this chapter', 'Give me a hard PYQ', 'Test the usual exam trap'],
};

let seq = 0;
const nextId = () => `m-${Date.now()}-${(seq += 1)}`;

export function Agent() {
  const { chatContext, chatSessionId, setChatSession, topics, openChat, navigate } = useApp();
  const { toast } = useToast();
  const topic = topics.find((item) => item.id === chatContext?.topicId);
  const [mode, setMode] = useState<Mode>('coach');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState<string | null>(chatSessionId);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [staged, setStaged] = useState<DeanTutorialRef[]>([]);
  const [files, setFiles] = useState<Array<{ clientId: string; name: string; status: string; id?: string; error?: string }>>([]);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const loaded = useRef<string | null>(null);
  const { supported: micOk, listening, toggle: toggleMic } = useDictation((text) => setInput((prev) => `${prev}${prev ? ' ' : ''}${text}`.slice(0, 4000)));

  // Load an existing thread when the store points at one.
  useEffect(() => {
    if (!chatSessionId || loaded.current === chatSessionId) return;
    loaded.current = chatSessionId;
    setSession(chatSessionId);
    apiGet(`/api/chat/sessions/${encodeURIComponent(chatSessionId)}`)
      .then((data) => {
        setMode((data.mode as Mode) || 'coach');
        setMessages((data.messages || []).map((message: Record<string, unknown>) => ({
          id: String(message.id),
          role: message.role as 'user' | 'assistant',
          content: String(message.content || ''),
          widgets: (message.widgets as ChatWidget[]) || [],
          stopped: message.stopped === true,
          attachments: (message.attachments as Message['attachments']) || [],
          tutorials: (message.tutorials as Message['tutorials']) || [],
        })));
      })
      .catch(() => setError('That thread could not be loaded.'));
  }, [chatSessionId]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const nearBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 200;
    if (nearBottom || messages.length <= 2) node.scrollTop = node.scrollHeight;
  }, [messages]);

  useEffect(() => { if (!chatContext?.topicId) inputRef.current?.focus(); }, [chatContext?.topicId]);

  useEffect(() => () => abort.current?.abort(), []);

  const loadSessions = async () => {
    try {
      const data = await apiGet('/api/chat/sessions?limit=40');
      setSessions(data.sessions || data.items || []);
    } catch { setSessions([]); }
  };

  const openHistory = () => {
    setHistoryOpen(true);
    void loadSessions();
  };

  const stageFiles = async (list: File[]) => {
    for (const file of list) {
      const clientId = nextId();
      const verdict = classifyFile(file.name, file.type, file.size);
      if (!verdict.ok) {
        setFiles((prev) => [...prev, { clientId, name: file.name, status: 'error', error: verdict.error }]);
        continue;
      }
      setFiles((prev) => [...prev, { clientId, name: file.name, status: 'uploading' }]);
      try {
        const uploaded = await uploadAttachment(file);
        setFiles((prev) => prev.map((row) => (row.clientId === clientId ? { ...row, status: 'ready', id: uploaded.id, name: uploaded.name } : row)));
      } catch (caught) {
        setFiles((prev) => prev.map((row) => (row.clientId === clientId ? { ...row, status: 'error', error: attachmentErrorMessage(caught) } : row)));
      }
    }
  };

  const send = async (text: string) => {
    const content = text.trim();
    const ready = files.filter((file) => file.status === 'ready' && file.id);
    if ((!content && !ready.length && !staged.length) || busy) return;
    setError('');
    setInput('');
    setBusy(true);
    const userId = nextId();
    const assistantId = nextId();
    setMessages((prev) => [
      ...prev,
      { id: userId, role: 'user', content, attachments: ready.map((file) => ({ id: file.id as string, name: file.name, kind: 'file' })), tutorials: staged.map((item) => ({ topicId: item.topicId, title: item.title })) },
      { id: assistantId, role: 'assistant', content: '', streaming: true, widgets: [] },
    ]);
    const controller = new AbortController();
    abort.current = controller;
    const patch = (fn: (message: Message) => Message) => setMessages((prev) => prev.map((message) => (message.id === assistantId ? fn(message) : message)));
    try {
      let id: string | null = session;
      if (!id) {
        const created = await apiPost('/api/chat/sessions', { topicId: chatContext?.topicId, mode });
        id = created.id as string;
        setSession(id);
        setChatSession(id);
        loaded.current = id;
      }
      const sentFiles = ready.map((file) => file.id as string);
      const sentTutorials = staged.map((item) => item.topicId);
      setFiles([]);
      setStaged([]);
      let buffer = '';
      await postSse(
        `/api/chat/sessions/${encodeURIComponent(id as string)}/messages`,
        {
          content, mode,
          passage: chatContext?.passage || undefined,
          ...(sentFiles.length ? { attachmentIds: sentFiles } : {}),
          ...(sentTutorials.length ? { tutorialIds: sentTutorials } : {}),
        },
        ({ event, data }) => {
          if (event === 'text_delta' && data?.text) {
            buffer += String(data.text);
            patch((message) => ({ ...message, content: buffer }));
          } else if (event === 'thinking' && data?.text) {
            patch((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'thought', text: String(data.text) }] }));
          } else if (event === 'consultant') {
            const text = [String(data?.strategy || '').replace(/_/g, ' '), data?.misconception].filter(Boolean).join(' — ');
            if (text) patch((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'consultant', text }] }));
          } else if (event === 'tool_start') {
            patch((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'tool', text: `Using ${String(data?.tool || 'a tool').replace(/_/g, ' ')}…` }] }));
          } else if (event === 'tool_result') {
            patch((message) => {
              const thoughts = [...(message.thoughts || [])];
              for (let i = thoughts.length - 1; i >= 0; i -= 1) {
                if (thoughts[i].kind === 'tool' && !thoughts[i].done) { thoughts[i] = { ...thoughts[i], done: true, text: String(data?.summary || 'Done') }; break; }
              }
              return { ...message, thoughts };
            });
          } else if (event === 'ui_widget' && data?.widget) {
            patch((message) => ({ ...message, widgets: [...(message.widgets || []), data.widget] }));
          } else if (event === 'error') {
            setError(String(data?.message || 'The swarm could not answer.'));
          }
        },
        controller.signal,
      );
      patch((message) => ({ ...message, streaming: false, error: !message.content }));
    } catch (caught) {
      if ((caught as Error)?.name === 'AbortError') patch((message) => ({ ...message, streaming: false, stopped: true }));
      else setError(String((caught as Error)?.message || 'The swarm is offline. Try again in a moment.'));
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  const newThread = () => {
    abort.current?.abort();
    setMessages([]);
    setSession(null);
    setChatSession('');
    setError('');
    setStaged([]);
    setFiles([]);
    inputRef.current?.focus();
  };

  const openSession = (id: string) => {
    setHistoryOpen(false);
    setMessages([]);
    loaded.current = null;
    setSession(id);
    setChatSession(id);
    loaded.current = id;
    apiGet(`/api/chat/sessions/${encodeURIComponent(id)}`)
      .then((data) => {
        setMode((data.mode as Mode) || 'coach');
        setMessages((data.messages || []).map((message: Record<string, unknown>) => ({
          id: String(message.id), role: message.role as 'user' | 'assistant', content: String(message.content || ''),
          widgets: (message.widgets as ChatWidget[]) || [],
          attachments: (message.attachments as Message['attachments']) || [],
          tutorials: (message.tutorials as Message['tutorials']) || [],
        })));
      })
      .catch(() => toast({ text: 'That thread could not open.', tone: 'error' }));
  };

  const modeInfo = MODES.find((item) => item.id === mode) || MODES[0];
  const prompts = useMemo(() => [
    ...(topic ? [`Explain ${topic.title} with a worked example`, `What is the usual exam trap in ${topic.title}?`] : []),
    ...PROMPTS[mode],
  ].slice(0, 4), [topic, mode]);

  return (
    <div className="agent">
      <header className="agent-head">
        <div className="agent-head-top">
          <div className="agent-title">
            <Orb size={44} state={busy ? 'thinking' : messages.length ? 'idle' : 'idle'} />
            <div>
              <p className="mono">The swarm</p>
              <h1>Think out loud</h1>
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <Button size="sm" variant="ghost" icon={<History size={14} />} onClick={openHistory}>Threads</Button>
            <Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={newThread}>New</Button>
          </div>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="seg" role="radiogroup" aria-label="How the swarm should answer">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={mode === item.id}
                className={cx('seg-item', mode === item.id && 'active')}
                onClick={() => setMode(item.id)}
                title={item.hint}
              >
                <span className="seg-label">{item.label}</span>
              </button>
            ))}
          </div>
          {topic && (
            <Chip tone="outline"><BookOpen size={11} /> {topic.title.slice(0, 34)}{topic.title.length > 34 ? '…' : ''}</Chip>
          )}
          {chatContext?.passage && (
            <Chip tone="accent">passage attached <button type="button" onClick={() => openChat({})} aria-label="Remove passage" style={{ display: 'inline-flex' }}><X size={10} /></button></Chip>
          )}
        </div>
      </header>

      <div className="agent-thread" ref={scroller} aria-busy={busy}>
        {messages.length === 0 && (
          <div className="agent-empty">
            <Orb size={92} state="idle" />
            <h2>What are we pulling into orbit tonight?</h2>
            <p className="dim" style={{ maxWidth: '46ch' }}>
              {topic ? `You are reading ${topic.title}. Ask for a nudge, a full derivation, or a quiz.` : 'Ask about any chapter, paste a question, or drop a screenshot of your notes.'}
            </p>
            <div className="agent-prompts">
              {prompts.map((prompt) => (
                <button key={prompt} type="button" className="agent-prompt" onClick={() => void send(prompt)}>
                  <Sparkles size={12} /> {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <article key={message.id} className={cx('turn', message.role, message.error && 'errored')}>
            {message.role === 'assistant' && (
              <span className="turn-mark" aria-hidden><Orb size={22} state={message.streaming ? 'thinking' : 'idle'} /></span>
            )}
            <div className="turn-body">
              {message.role === 'assistant' && message.thoughts?.length ? <Trace thoughts={message.thoughts} streaming={message.streaming} /> : null}
              {message.attachments?.length || message.tutorials?.length ? (
                <div className="turn-attach">
                  {message.attachments?.map((file) => <Chip key={file.id} tone="outline"><Paperclip size={10} /> {file.name}</Chip>)}
                  {message.tutorials?.map((item) => <Chip key={item.topicId} tone="outline"><BookOpen size={10} /> {item.title}</Chip>)}
                </div>
              ) : null}
              <div className={cx('turn-text', message.role === 'user' && 'is-user')}>
                {message.content
                  ? (message.role === 'assistant' ? <RichText text={message.content} /> : <p>{message.content}</p>)
                  : message.streaming
                    ? <span className="typing" aria-label="Writing"><i /><i /><i /></span>
                    : message.error ? <p className="dim">No answer came back. Retry below.</p> : null}
                {(message.widgets || []).map((widget, widgetIndex) => (
                  <ChatWidgetCard key={`${message.id}-w-${widgetIndex}`} widget={widget} topicId={chatContext?.topicId} />
                ))}
              </div>
              <div className="turn-foot">
                {message.stopped && <span className="dim" style={{ fontSize: 11 }}>stopped</span>}
                {message.role === 'assistant' && index === messages.length - 1 && !busy && (
                  <button type="button" className="turn-action" onClick={() => void send(messages[index - 1]?.content || '')}>
                    <RotateCcw size={11} /> {message.error || message.stopped ? 'Retry' : 'Again'}
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {error && <div className="agent-error" role="alert">{error}</div>}

      <form
        className="agent-composer"
        onSubmit={(event) => { event.preventDefault(); void send(input); }}
        onDragOver={(event) => { if (filesFromDataTransfer(event.dataTransfer).length) event.preventDefault(); }}
        onDrop={(event) => { const list = filesFromDataTransfer(event.dataTransfer); if (list.length) { event.preventDefault(); void stageFiles(list); } }}
      >
        {(files.length > 0 || staged.length > 0) && (
          <div className="composer-staged">
            {files.map((file) => (
              <span key={file.clientId} className={cx('chip', file.status === 'error' && 'chip-signal')}>
                <Paperclip size={10} /> {file.status === 'uploading' ? `${file.name}…` : file.name}
                {file.error && <span className="sr-only">{file.error}</span>}
                <button type="button" onClick={() => setFiles((prev) => prev.filter((row) => row.clientId !== file.clientId))} aria-label={`Remove ${file.name}`}><X size={10} /></button>
              </span>
            ))}
            {staged.map((item) => (
              <span key={item.topicId} className="chip">
                <BookOpen size={10} /> {item.title}
                <button type="button" onClick={() => setStaged((prev) => prev.filter((row) => row.topicId !== item.topicId))} aria-label={`Remove ${item.title}`}><X size={10} /></button>
              </span>
            ))}
          </div>
        )}
        <div className="composer-row">
          <textarea
            ref={inputRef}
            className="composer-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              const fine = window.matchMedia('(pointer: fine)').matches;
              if (fine && event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(input); }
            }}
            rows={1}
            maxLength={4000}
            placeholder={`Message the swarm · ${modeInfo.label.toLowerCase()} — ${modeInfo.hint}`}
            aria-label="Message the swarm"
          />
          <div className="composer-tools">
            <IconButton label="Attach a file" onClick={() => fileRef.current?.click()}><Paperclip size={17} /></IconButton>
            <IconButton label="Attach a chapter" onClick={() => setPickerOpen(true)}><BookOpen size={17} /></IconButton>
            {micOk && <IconButton label={listening ? 'Stop dictation' : 'Dictate'} onClick={toggleMic}><Mic size={17} className={listening ? 'mic-live' : undefined} /></IconButton>}
            {busy
              ? <button type="button" className="composer-send stop" onClick={() => abort.current?.abort()} aria-label="Stop"><Square size={14} /></button>
              : <button type="submit" className="composer-send" disabled={!input.trim() && !files.length && !staged.length} aria-label="Send"><ArrowUp size={17} /></button>}
          </div>
        </div>
        <input ref={fileRef} type="file" multiple accept={ATTACH_ACCEPT} className="sr-only" aria-hidden tabIndex={-1} onChange={(event) => { void stageFiles(event.target.files ? [...event.target.files] : []); event.target.value = ''; }} />
      </form>

      <TutorialPicker open={pickerOpen} onClose={() => setPickerOpen(false)} initialSelected={staged} onConfirm={(tutorials) => { setStaged(tutorials.slice(0, 3)); }} />

      {/* history */}
      <AnimatePresence>
        {historyOpen && (
          <>
            <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setHistoryOpen(false)} />
            <motion.aside
              className="agent-history"
              role="dialog"
              aria-label="Your threads"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={SPRING.gentle}
            >
              <header className="sheet-head">
                <div className="grow"><p className="mono">Swarm</p><h2>Threads</h2></div>
                <IconButton label="Close" onClick={() => setHistoryOpen(false)}><X size={17} /></IconButton>
              </header>
              <div className="agent-history-body">
                {sessions.length ? sessions.map((item) => (
                  <button key={item.id} type="button" className={cx('thread-row', item.id === session && 'active')} onClick={() => openSession(item.id)}>
                    <Sparkles size={14} className="dim" />
                    <span className="grow" style={{ textAlign: 'left' }}>
                      <b>{item.title || 'Untitled thread'}</b>
                      <small className="dim">{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : ''}</small>
                    </span>
                  </button>
                )) : <p className="dim" style={{ fontSize: 13, padding: 16 }}>No threads yet — this one will be saved once you send.</p>}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function Trace({ thoughts, streaming }: { thoughts: Thought[]; streaming?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (streaming) setOpen(true); }, [streaming]);
  const done = thoughts.filter((thought) => thought.done).length;
  return (
    <div className={cx('trace', streaming && 'live')}>
      <button type="button" className="trace-head" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <Sparkles size={12} />
        <span>{streaming ? 'Thinking' : done === thoughts.length ? 'How it got there' : 'Reasoning'}</span>
        <ChevronDown size={12} className={cx('rot', open && 'open')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol className="trace-list" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {thoughts.map((thought) => (
              <li key={thought.id}>
                <span className={cx('trace-dot', thought.kind)} aria-hidden>{thought.done ? <Check size={9} /> : thought.kind === 'tool' ? <Wrench size={9} /> : null}</span>
                <span>{thought.text}</span>
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}


