/**
 * The Dean conversation surface, shared by the full-screen Swarm Chat page and
 * the Ctrl+J slide-over drawer.
 *
 * Transport: POST /api/chat/sessions/:id/messages → SSE. The session is created
 * lazily on the first message and its id is remembered per surface, so closing
 * the drawer never loses the thread.
 */
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowUp, ArrowUpRight, BookOpen, Brain, BrainCircuit, Check, ChevronDown, GraduationCap, Hammer, Mic, Paperclip, RotateCcw, Square, Wrench, X, Zap } from 'lucide-react';
import { apiGet, apiPost } from '../lib/api';
import { postSse } from '../lib/sse';
import { useDictation } from '../lib/speech';
import { cx } from '../lib/format';
import { useApp, type CraftChatContext } from '../app/store';
import { RichText } from './RichText';
import { ChatWidgetCard, type ChatWidget } from './ChatWidgets';
import { ChatDropOverlay, MessageAttachments, StagedFileChips, StagedTutorialChips } from './ChatAttachments';
import { TutorialPicker } from './TutorialPicker';
import { AgentBadge } from './AgentBadge';
import { CopyButton } from './primitives';
import { SandboxDemoCard, type SandboxDemoData } from '../features/ask/InlineSandboxBlock';
import {
  ATTACH_ACCEPT, MAX_ATTACHMENTS_PER_MESSAGE, attachmentErrorMessage, classifyFile,
  dragCarriesFiles, filesFromDataTransfer, uploadAttachment,
  type DeanAttachmentRef, type DeanTutorialRef, type StagedFile,
} from '../lib/chatFiles';

export type ChatMode = 'coach' | 'solve' | 'quiz';
export type DeanThought = {
  id: string;
  text: string;
  kind: 'consultant' | 'thought' | 'tool' | 'system';
  done?: boolean;
};

export type DeanMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  widgets?: ChatWidget[];
  thoughts?: DeanThought[];
  streaming?: boolean;
  error?: boolean;
  errorText?: string;
  stopped?: boolean;
  regenerating?: boolean;
  attachments?: DeanAttachmentRef[];
  tutorials?: DeanTutorialRef[];
  sandboxDemos?: SandboxDemoData[];
};

const MODES: Array<{ id: ChatMode; label: string; hint: string; icon: React.ReactNode }> = [
  { id: 'coach', label: 'Coach', hint: 'Socratic hints, one step at a time', icon: <GraduationCap size={14} /> },
  { id: 'solve', label: 'Solve', hint: 'Direct derivation, proof or debug patch', icon: <Zap size={14} /> },
  { id: 'quiz', label: 'Quiz Me', hint: 'Active recall from the canonical bank', icon: <Brain size={14} /> },
];

/** Empty-state copy per mode — the desk greets you for the job at hand. */
const EMPTY_HEADLINE: Record<ChatMode, string> = {
  coach: 'Let’s work through it, one step at a time.',
  solve: 'Bring the problem. Get the full working.',
  quiz: 'Let’s test what actually stuck.',
};

const EMPTY_SUB: Record<ChatMode, string> = {
  coach: 'Socratic hints that nudge without giving the answer away, grounded in your chapters, progress and question bank.',
  solve: 'A clear derivation, proof or debug patch, built from your authored lessons and the canonical question bank.',
  quiz: 'Exam-style questions from the canonical bank, with the usual traps called out as you go.',
};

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

/** Failure heading in the learner's language: configuration faults read as a
 * connection problem, not a mysterious empty reply. */
function errorHeading(message?: string): string {
  return /not connected|not paired|missing on the|does not match|no AI model|check LLM_API_KEY|LLM_STRONG_MODEL|RUNTIME_SECRET|AGENT_RUNTIME_SECRET|insufficient credit|refused access/i.test(message || '')
    ? 'The Dean isn’t connected yet'
    : 'No answer came back';
}

let localId = 0;
const nextId = () => `m-${Date.now()}-${(localId += 1)}`;

/** An answer can be text, an inert sandbox demo, or both. */
const hasAnswer = (message: DeanMessage) => Boolean(message.content) || Boolean(message.sandboxDemos?.length);

/**
 * The Dean's reasoning trace, AI-app style: an expandable block above the
 * answer. Open while streaming, auto-collapses when the answer lands (the
 * learner can re-open it any time). Tool steps flip to a check + summary.
 */
function ThinkingBlock({ thoughts, streaming }: { thoughts: DeanThought[]; streaming?: boolean }) {
  const [open, setOpen] = useState(Boolean(streaming));
  const wasStreaming = useRef(Boolean(streaming));
  useEffect(() => {
    if (wasStreaming.current && !streaming) setOpen(false);
    wasStreaming.current = Boolean(streaming);
  }, [streaming]);
  if (!thoughts.length) return null;
  const doneCount = thoughts.filter((thought) => thought.done).length;
  return (
    <div className={cx('dean-thinking', streaming && 'live')}>
      <button
        type="button"
        className="dean-thinking-head"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Hide agent thinking' : 'Show agent thinking'}
      >
        <span className="dean-thinking-label">
          <BrainCircuit size={14} />
          {streaming ? 'Thinking' : doneCount === thoughts.length ? 'Thought process' : 'Reasoning'}
        </span>
        {streaming && <span className="dean-thinking-eq" aria-hidden><i /><i /><i /></span>}
        <ChevronDown size={14} className={cx('rot', open && 'open')} />
      </button>
      {open && (
        <ol className="dean-thoughts">
          {thoughts.map((thought) => (
            <li key={thought.id} className={cx('dean-thought', thought.kind, thought.done && 'done')}>
              <span className="dean-thought-dot" aria-hidden>{thought.done ? <Check size={10} /> : thought.kind === 'tool' ? <Wrench size={10} /> : <span className="dean-thought-pulse" />}</span>
              <span className="dean-thought-text">{thought.text}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Raw-markdown copy, the lesson CodeBlock pattern (RichText.tsx:168-174). */
function CopyMessageButton({ text }: { text: string }) {
  if (!text) return null;
  return <CopyButton text={text} label="Copy" ariaLabel="Copy message" className="sky-copy-btn" />;
}

type StreamState = { sawEvent: boolean; firstDelta: boolean; errorEvent: boolean; errorText: string; text: string };

export function DeanChat({
  topicId, passage, sessionId, onSession, onClearPassage, className, autoFocus,
  topicTitle: topicTitleProp, initialTutorialIds, onClearContext, onTutorialsChange,
  craftContext, onClearCraft,
}: {
  topicId?: string;
  passage?: string;
  sessionId?: string | null;
  onSession?: (id: string) => void;
  onClearPassage?: () => void;
  className?: string;
  autoFocus?: boolean;
  topicTitle?: string;
  initialTutorialIds?: string[];
  onClearContext?: () => void;
  onTutorialsChange?: (ids: string[]) => void;
  craftContext?: CraftChatContext;
  onClearCraft?: () => void;
}) {
  const { topics } = useApp();
  const [messages, setMessages] = useState<DeanMessage[]>([]);
  const [mode, setMode] = useState<ChatMode>('coach');
  const [hintLevel, setHintLevel] = useState(1);
  const [input, setInput] = useState('');
  const { supported: micSupported, listening: micListening, toggle: toggleMic } = useDictation((transcript) => {
    setInput((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${transcript}`.slice(0, 4000));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [announce, setAnnounce] = useState('');
  const [stagedFiles, setStagedFilesState] = useState<StagedFile[]>([]);
  const [stagedTutorials, setStagedTutorials] = useState<DeanTutorialRef[]>([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const session = useRef<string | null>(sessionId || null);
  const loadedFor = useRef<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const prevCount = useRef(0);
  const forceScroll = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachButtonRef = useRef<HTMLButtonElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const stagedFilesRef = useRef<StagedFile[]>([]);
  const activeAssistantRef = useRef<string | null>(null);
  const dragCounter = useRef(0);
  const liveObjectUrls = useRef<Set<string>>(new Set());

  const topicTitle = topicTitleProp || topics.find((topic) => topic.id === topicId)?.title;

  const updateStagedFiles = (next: StagedFile[] | ((prev: StagedFile[]) => StagedFile[])) => {
    const value = typeof next === 'function' ? (next as (prev: StagedFile[]) => StagedFile[])(stagedFilesRef.current) : next;
    stagedFilesRef.current = value;
    setStagedFilesState(value);
  };

  const revokeIfOrphaned = () => {
    const stagedUrls = new Set(stagedFilesRef.current.map((file) => file.objectUrl).filter(Boolean));
    for (const url of [...liveObjectUrls.current]) {
      if (!stagedUrls.has(url)) { URL.revokeObjectURL(url); liveObjectUrls.current.delete(url); }
    }
  };

  useEffect(() => {
    // A session created by this very surface arrives via onSession while its
    // first turn is in flight — reloading it here would wipe the live thread.
    if (sessionId && loadedFor.current === sessionId) { session.current = sessionId; return; }
    session.current = sessionId || null;
    loadedFor.current = null;
    revokeIfOrphaned();
    setMessages([]);
    setError('');
    setAnnounce('');
    if (!sessionId) return;
    let alive = true;
    apiGet(`/api/chat/sessions/${encodeURIComponent(sessionId)}`)
      .then((data) => {
        if (!alive) return;
        loadedFor.current = sessionId;
        setMode((data.mode as ChatMode) || 'coach');
        // Whitelist persisted refs only — extractedText never enters state.
        setMessages((data.messages || []).map((message: any) => ({
          id: message.id,
          role: message.role,
          content: message.content || '',
          widgets: message.widgets || [],
          stopped: message.stopped === true,
          attachments: (message.attachments || []).map((attachment: any) => ({
            id: attachment.id, name: attachment.name, kind: attachment.kind, mime: attachment.mime,
            size: attachment.size, extractedChars: attachment.extractedChars,
            imageDataUrl: attachment.imageDataUrl, width: attachment.width, height: attachment.height,
          })),
          tutorials: (message.tutorials || []).map((tutorial: any) => ({
            topicId: tutorial.topicId, title: tutorial.title, module: tutorial.module,
          })),
          sandboxDemos: Array.isArray(message.sandboxDemos) ? message.sandboxDemos : [],
        })));
      })
      .catch((caught: any) => {
        if (!alive) return;
        // A remembered id from an older server/store is not an error the
        // learner should see: forget it and start a clean thread.
        if (caught?.status === 404 || caught?.status === 401) {
          session.current = null;
          loadedFor.current = null;
          setMessages([]);
          onSession?.('');
          return;
        }
        setError('That chat could not be loaded.');
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Item 16: composer autogrows to ~6 lines, then scrolls internally.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const lineHeight = Number.parseFloat(window.getComputedStyle(el).lineHeight) || 24;
    el.style.height = `${Math.min(el.scrollHeight, lineHeight * 6 + 8)}px`;
    el.style.overflowY = el.scrollHeight > lineHeight * 6 + 8 ? 'auto' : 'hidden';
  }, [input]);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const nearBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 160;
    const grew = messages.length > prevCount.current;
    const firstLoad = grew && prevCount.current === 0;
    prevCount.current = messages.length;
    // Follow the stream when the reader is already at the bottom; their own
    // send and the first load always land there.
    if (nearBottom || firstLoad || forceScroll.current) {
      node.scrollTop = node.scrollHeight;
      forceScroll.current = false;
    }
  }, [messages]);

  useEffect(() => () => {
    abort.current?.abort();
    for (const url of liveObjectUrls.current) URL.revokeObjectURL(url);
    liveObjectUrls.current.clear();
  }, []);

  // Tutorials handed in via the store context (Lesson share, drawer→page hop)
  // stage once per distinct id set; removals/sends sync back through the caller.
  const initialKey = (initialTutorialIds || []).join('|');
  useEffect(() => {
    if (!initialKey) return;
    const ids = initialKey.split('|');
    setStagedTutorials((prev) => {
      const merged = [...prev];
      for (const id of ids) {
        if (!id || merged.some((item) => item.topicId === id)) continue;
        if (merged.length >= 3) break;
        const found = topics.find((topic) => topic.id === id);
        merged.push({
          topicId: id,
          title: found?.title || (id === topicId ? topicTitle : undefined) || id,
          module: found?.module,
        });
      }
      return merged;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);

  // Close the attach menu on an outside press.
  useEffect(() => {
    if (!attachOpen) return undefined;
    const onDown = (event: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(event.target as Node)) setAttachOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [attachOpen]);

  const ensureSession = async (): Promise<string> => {
    if (session.current) return session.current;
    const created = await apiPost('/api/chat/sessions', { topicId, mode });
    session.current = created.id;
    loadedFor.current = created.id;
    onSession?.(created.id);
    return created.id;
  };

  const syncTutorials = (next: DeanTutorialRef[]) => {
    setStagedTutorials(next);
    onTutorialsChange?.(next.map((tutorial) => tutorial.topicId));
  };

  const stageFiles = async (files: File[]) => {
    if (!files.length) return;
    for (const file of files) {
      const clientId = nextId();
      const objectUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      if (objectUrl) liveObjectUrls.current.add(objectUrl);
      const verdict = classifyFile(file.name, file.type, file.size);
      if (!verdict.ok) {
        updateStagedFiles((prev) => [...prev, {
          clientId, name: file.name, kind: null, mime: file.type, size: file.size,
          status: 'error', objectUrl, error: verdict.error,
        }]);
        continue;
      }
      if (stagedFilesRef.current.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
        updateStagedFiles((prev) => [...prev, {
          clientId, name: file.name, kind: verdict.kind, mime: file.type, size: file.size,
          status: 'error', objectUrl,
          error: `Attach at most ${MAX_ATTACHMENTS_PER_MESSAGE} files to one message — remove one first.`,
        }]);
        continue;
      }
      updateStagedFiles((prev) => [...prev, {
        clientId, name: file.name, kind: verdict.kind, mime: file.type, size: file.size,
        status: 'uploading', objectUrl,
      }]);
      try {
        const uploaded = await uploadAttachment(file);
        updateStagedFiles((prev) => prev.map((chip) => (chip.clientId === clientId
          ? {
              ...chip, status: 'ready' as const, attachmentId: uploaded.id,
              name: uploaded.name, kind: uploaded.kind, mime: uploaded.mime, size: uploaded.size,
            }
          : chip)));
      } catch (caught) {
        updateStagedFiles((prev) => prev.map((chip) => (chip.clientId === clientId
          ? { ...chip, status: 'error' as const, error: attachmentErrorMessage(caught) }
          : chip)));
      }
    }
  };

  const removeStagedFile = (clientId: string) => {
    const chip = stagedFilesRef.current.find((file) => file.clientId === clientId);
    if (chip?.objectUrl) { URL.revokeObjectURL(chip.objectUrl); liveObjectUrls.current.delete(chip.objectUrl); }
    updateStagedFiles((prev) => prev.filter((file) => file.clientId !== clientId));
  };

  /** One SSE turn into `assistantId`; `ghost` swaps a kept answer on first delta. */
  const streamInto = async (
    assistantId: string,
    path: string,
    body: unknown,
    state: StreamState,
    ghost: boolean,
    signal: AbortSignal,
  ) => {
    const patchAssistant = (patch: (message: DeanMessage) => DeanMessage) => {
      setMessages((prev) => prev.map((message) => (message.id === assistantId ? patch(message) : message)));
    };
    // Item 19: coalesce streamed text deltas into at most one setState per
    // 100ms (ordering preserved: any non-delta event flushes first, and the
    // final flush runs when the stream ends).
    let pendingText = '';
    let flushTimer: number | null = null;
    const flushText = () => {
      if (flushTimer !== null) { window.clearTimeout(flushTimer); flushTimer = null; }
      if (!pendingText) return;
      const text = pendingText;
      pendingText = '';
      patchAssistant((message) => ({
        ...message,
        content: ghost ? state.text : message.content + text,
        streaming: true, regenerating: false, stopped: false, error: false, errorText: undefined,
      }));
    };
    const scheduleFlush = () => {
      if (flushTimer !== null) return;
      flushTimer = window.setTimeout(flushText, 100);
    };
    try {
    await postSse(path, body, ({ event, data }) => {
      if (event !== 'text_delta') flushText();
      state.sawEvent = true;
      switch (event) {
        case 'consultant': {
          const strategy = String(data?.strategy || '').replace(/_/g, ' ');
          const misconception = String(data?.misconception || '').trim();
          const text = [strategy, misconception].filter(Boolean).join(' — ');
          if (text) patchAssistant((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'consultant', text }] }));
          break;
        }
        case 'thinking': {
          const text = String(data?.text || '').trim();
          if (text) patchAssistant((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'thought', text }] }));
          break;
        }
        case 'tool_start': {
          const tool = String(data?.tool || 'a tool').replace(/_/g, ' ');
          patchAssistant((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'tool', text: `Using ${tool}…` }] }));
          break;
        }
        case 'tool_result': {
          const summary = String(data?.summary || 'Tool finished');
          patchAssistant((message) => {
            const thoughts = [...(message.thoughts || [])];
            for (let i = thoughts.length - 1; i >= 0; i -= 1) {
              if (thoughts[i].kind === 'tool' && !thoughts[i].done) { thoughts[i] = { ...thoughts[i], done: true, text: summary }; break; }
            }
            return { ...message, thoughts };
          });
          break;
        }
        case 'ui_widget':
          if (data?.widget) patchAssistant((message) => ({ ...message, widgets: [...(message.widgets || []), data.widget] }));
          break;
        case 'sandbox_demo': {
          const demo = data?.demo as SandboxDemoData | undefined;
          if (!demo?.id) break;
          patchAssistant((message) => (
            (message.sandboxDemos || []).some((entry) => entry.id === demo.id)
              ? message
              : { ...message, sandboxDemos: [...(message.sandboxDemos || []), demo].slice(0, 4) }
          ));
          break;
        }
        case 'text_delta':
          if (data?.text) {
            state.firstDelta = true;
            state.text += String(data.text);
            if (ghost) {
              // Ghost (regenerate) repaints from accumulated text on flush.
              pendingText += String(data.text);
            } else {
              pendingText += String(data.text);
            }
            scheduleFlush();
          }
          break;
        case 'error': {
          state.errorEvent = true;
          const messageText = String(data?.message || 'The Dean could not answer right now.');
          state.errorText = messageText;
          patchAssistant((message) => ({ ...message, error: !message.content, errorText: messageText }));
          break;
        }
        case 'done':
          patchAssistant((message) => ({ ...message, streaming: false, error: !hasAnswer(message) }));
          break;
        default:
          break;
      }
    }, signal);
    } finally {
      flushText();
    }
  };

  const sendMessage = async ({ text, includeStaged = true }: { text: string; includeStaged?: boolean }) => {
    if (busy) return;
    const content = text.trim();
    const snapshotFiles = stagedFilesRef.current;
    const ready = includeStaged ? snapshotFiles.filter((file) => file.status === 'ready' && file.attachmentId) : [];
    const tuts = includeStaged ? stagedTutorials : [];
    if (includeStaged && snapshotFiles.some((file) => file.status === 'uploading')) return;
    if (!content && !ready.length && !tuts.length) return;
    const snapshotTutorials = stagedTutorials;

    setInput('');
    setError('');
    setBusy(true);
    setAnnounce('Dean is answering…');
    const userMessage: DeanMessage = {
      id: nextId(), role: 'user', content,
      attachments: ready.map((file) => ({
        id: file.attachmentId as string, name: file.name, kind: file.kind || 'text',
        mime: file.mime, size: file.size, objectUrl: file.objectUrl,
      })),
      tutorials: tuts,
    };
    const assistantId = nextId();
    activeAssistantRef.current = assistantId;
    forceScroll.current = true;
    setMessages((prev) => [...prev, userMessage, { id: assistantId, role: 'assistant', content: '', streaming: true, widgets: [] }]);
    const controller = new AbortController();
    abort.current = controller;
    const streamState: StreamState = { sawEvent: false, firstDelta: false, errorEvent: false, errorText: '', text: '' };
    const patchById = (patch: (message: DeanMessage) => DeanMessage) => {
      setMessages((prev) => prev.map((message) => (message.id === assistantId ? patch(message) : message)));
    };

    try {
      const id = await ensureSession();
      // Dispatch point: sent files/tutorials leave the staged row (error
      // chips stay so their reason can be read and removed).
      if (includeStaged) {
        updateStagedFiles((prev) => prev.filter((file) => file.status === 'error'));
        setStagedTutorials([]);
        if (onClearContext) onClearContext();
        else { onClearPassage?.(); onTutorialsChange?.([]); onClearCraft?.(); }
      }
      await streamInto(
        assistantId,
        `/api/chat/sessions/${encodeURIComponent(id)}/messages`,
        {
          content, mode, hintLevel, passage: passage || undefined,
          ...(ready.length ? { attachmentIds: ready.map((file) => file.attachmentId) } : {}),
          ...(tuts.length ? { tutorialIds: tuts.map((tutorial) => tutorial.topicId) } : {}),
          ...(craftContext ? { craftContext } : {}),
        },
        streamState, false, controller.signal,
      );
      patchById((message) => ({ ...message, streaming: false, error: !hasAnswer(message) }));
      setAnnounce(streamState.errorEvent && !streamState.text ? 'Dean’s reply failed — Retry available' : 'Reply complete');
    } catch (caught: any) {
      if (caught?.name === 'AbortError') {
        patchById((message) => ({ ...message, streaming: false, stopped: true }));
        setAnnounce('Dean stopped');
        inputRef.current?.focus();
      } else if (!streamState.sawEvent) {
        // Nothing reached the model: restore the composer + staged context
        // and drop the local pair (re-sending must not duplicate the turn).
        updateStagedFiles(snapshotFiles);
        setStagedTutorials(snapshotTutorials);
        setInput(text);
        setMessages((prev) => prev.filter((message) => message.id !== userMessage.id && message.id !== assistantId));
        setError(String(caught?.message || 'The Dean is offline right now. Please retry.'));
        setAnnounce('Dean’s reply failed — Retry available');
      } else {
        const messageText = String(caught?.message || 'The Dean is offline right now. Please retry.');
        patchById((message) => ({ ...message, streaming: false, error: !message.content, errorText: messageText }));
        setAnnounce('Dean’s reply failed — Retry available');
      }
    } finally {
      setBusy(false);
      abort.current = null;
      if (activeAssistantRef.current === assistantId) activeAssistantRef.current = null;
      patchById((message) => ({ ...message, streaming: false }));
    }
  };

  const regenerate = async () => {
    if (busy) return;
    const lastUserIndex = messages.map((message) => message.role).lastIndexOf('user');
    if (lastUserIndex < 0) return;
    const lastUser = messages[lastUserIndex];
    const ghost = lastUserIndex + 1 < messages.length && messages[lastUserIndex + 1].role === 'assistant'
      ? messages[lastUserIndex + 1]
      : null;

    if (!session.current) {
      // No session was ever created (its creation failed): resend the last
      // learner message fresh instead of replaying a turn the server lacks.
      const pairIds = new Set([lastUser.id, ...(ghost ? [ghost.id] : [])]);
      setMessages((prev) => prev.filter((message) => !pairIds.has(message.id)));
      await sendMessage({ text: lastUser.content, includeStaged: true });
      return;
    }

    const assistantId = ghost?.id || nextId();
    activeAssistantRef.current = assistantId;
    forceScroll.current = true;
    setError('');
    setBusy(true);
    setAnnounce('Dean is answering…');
    if (ghost) {
      setMessages((prev) => prev.map((message) => (message.id === ghost.id
        ? { ...message, regenerating: true, streaming: true, stopped: false, error: false, errorText: undefined, sandboxDemos: [] }
        : message)));
    } else {
      setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', content: '', streaming: true, widgets: [] }]);
    }
    const controller = new AbortController();
    abort.current = controller;
    const streamState: StreamState = { sawEvent: false, firstDelta: false, errorEvent: false, errorText: '', text: '' };
    const patchById = (patch: (message: DeanMessage) => DeanMessage) => {
      setMessages((prev) => prev.map((message) => (message.id === assistantId ? patch(message) : message)));
    };

    try {
      await streamInto(
        assistantId,
        `/api/chat/sessions/${encodeURIComponent(session.current)}/messages`,
        { regenerate: true, mode, hintLevel, passage: passage || undefined, ...(craftContext ? { craftContext } : {}) },
        streamState, Boolean(ghost), controller.signal,
      );
      if (ghost && !streamState.firstDelta) {
        // Hard failure after the server popped the old answer: the ghost is
        // display-only locally, Retry stays available with the actual error.
        patchById((message) => ({
          ...message,
          streaming: false,
          regenerating: false,
          error: !message.content,
          errorText: streamState.errorText || 'Regenerating didn’t come back — try Retry again.',
        }));
        setAnnounce('Dean’s reply failed — Retry available');
      } else {
        patchById((message) => ({ ...message, streaming: false, regenerating: false, error: !hasAnswer(message) }));
        setAnnounce(streamState.errorEvent && !streamState.text ? 'Dean’s reply failed — Retry available' : 'Reply complete');
      }
    } catch (caught: any) {
      if (caught?.name === 'AbortError') {
        patchById((message) => ({ ...message, streaming: false, regenerating: false, stopped: true }));
        setAnnounce('Dean stopped');
        inputRef.current?.focus();
      } else {
        const messageText = String(caught?.message || 'The Dean is offline right now. Please retry.');
        patchById((message) => ({ ...message, streaming: false, regenerating: false, error: !message.content ? true : message.error, errorText: messageText }));
        setAnnounce('Dean’s reply failed — Retry available');
      }
    } finally {
      setBusy(false);
      abort.current = null;
      if (activeAssistantRef.current === assistantId) activeAssistantRef.current = null;
      patchById((message) => ({ ...message, streaming: false }));
    }
  };

  const stop = () => {
    const id = activeAssistantRef.current;
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setAnnounce('Dean stopped');
    if (id) {
      setMessages((prev) => prev.map((message) => (message.id === id
        ? { ...message, streaming: false, regenerating: false, stopped: true }
        : message)));
    }
    inputRef.current?.focus();
  };

  const reset = () => {
    abort.current?.abort();
    session.current = null;
    loadedFor.current = null;
    onSession?.('');
    setMessages([]);
    setError('');
    setAnnounce('');
    for (const file of stagedFilesRef.current) {
      if (file.objectUrl && liveObjectUrls.current.has(file.objectUrl)) {
        URL.revokeObjectURL(file.objectUrl);
        liveObjectUrls.current.delete(file.objectUrl);
      }
    }
    updateStagedFiles([]);
    setStagedTutorials([]);
    if (onClearContext) onClearContext();
    else onClearPassage?.();
  };

  const modeInfo = MODES.find((item) => item.id === mode) || MODES[0];
  const anyUploading = stagedFiles.some((file) => file.status === 'uploading');
  const readyFiles = stagedFiles.filter((file) => file.status === 'ready' && file.attachmentId);
  const canSend = !anyUploading && Boolean(input.trim() || readyFiles.length || stagedTutorials.length);
  const stagedNames = [
    ...stagedFiles.map((file) => file.name),
    ...stagedTutorials.map((tutorial) => tutorial.title),
  ];
  const composerHint = anyUploading
    ? 'Attaching your files…'
    : stagedNames.length
      ? `Attached: ${stagedNames.join(', ')}. Ask about them, or press Send.`
      : modeInfo.hint;
  const topicPrompts = topicTitle
    ? [`Explain ${topicTitle} with a worked example`, `What’s the usual exam trap in ${topicTitle}?`]
    : [];
  const lastAssistantIndex = messages.map((message) => message.role).lastIndexOf('assistant');

  // Item 13: dean modes are a radiogroup (value switch, no tabpanels) —
  // arrows move + select, same contract as Segmented.
  const onModeKeyDown = (event: React.KeyboardEvent) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-mode]');
    const current = MODES.findIndex((item) => item.id === (target?.dataset.mode || mode));
    if (current < 0) return;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % MODES.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + MODES.length) % MODES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = MODES.length - 1;
    if (next === null) return;
    event.preventDefault();
    setMode(MODES[next].id);
    event.currentTarget.querySelector<HTMLElement>(`[data-mode="${MODES[next].id}"]`)?.focus();
  };

  const closeAttachMenu = () => {
    setAttachOpen(false);
    attachButtonRef.current?.focus();
  };

  return (
    <div
      className={cx('dean-chat', className)}
      onDragEnter={(event) => {
        if (!dragCarriesFiles(event)) return;
        event.preventDefault();
        dragCounter.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => { if (dragCarriesFiles(event)) event.preventDefault(); }}
      onDragLeave={(event) => {
        if (!dragCarriesFiles(event)) return;
        dragCounter.current -= 1;
        if (dragCounter.current <= 0) { dragCounter.current = 0; setDragging(false); }
      }}
      onDrop={(event) => {
        dragCounter.current = 0;
        setDragging(false);
        const files = filesFromDataTransfer(event.dataTransfer);
        if (!files.length) return;
        event.preventDefault();
        void stageFiles(files);
      }}
    >
      <div className="sr-only" role="status">{announce}</div>

      <header className="dean-head">
        <div className="dean-modes" role="radiogroup" aria-label="How the Dean should answer" onKeyDown={onModeKeyDown}>
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={mode === item.id}
              tabIndex={mode === item.id ? 0 : -1}
              data-mode={item.id}
              className={cx('dean-mode', mode === item.id && 'active')}
              onClick={() => setMode(item.id)}
              title={item.hint}
            >
              {item.icon}
              <span className="dean-mode-label">{item.label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn dean-reset" onClick={reset} aria-label="Start a new chat" title="New chat">
          <RotateCcw size={15} />
        </button>
      </header>

      {mode === 'coach' && (
        <div className="dean-hints-row">
          <span className="dean-hints-label">Hint level</span>
          <div className="dean-hints" role="group" aria-label="Hint level">
            {HINTS.map((hint) => (
              <button
                key={hint.level}
                type="button"
                className={cx('chip chip-sm', hintLevel === hint.level && 'active')}
                aria-pressed={hintLevel === hint.level}
                onClick={() => setHintLevel(hint.level)}
              >
                L{hint.level} {hint.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {craftContext && (
        <div className="dean-passage dean-craft-context">
          <span className="dean-passage-tag"><Hammer size={12} aria-hidden /> Craft</span>
          <span className="dean-passage-text">
            <b>{craftContext.title || 'Craft card'}</b>
            {craftContext.kind ? ` · ${craftContext.kind.replace(/_/g, ' ')}` : ''}
          </span>
          {onClearCraft && (
            <button type="button" className="icon-btn dean-passage-clear" onClick={onClearCraft} aria-label="Remove Craft context">
              <X size={13} />
            </button>
          )}
        </div>
      )}

      {passage && (
        <div className="dean-passage">
          <span className="dean-passage-tag"><Paperclip size={12} aria-hidden /> Passage</span>
          <span className="dean-passage-text">{passage.length > 180 ? `${passage.slice(0, 180)}…` : passage}</span>
          {onClearPassage && (
            <button type="button" className="icon-btn dean-passage-clear" onClick={onClearPassage} aria-label="Remove attached passage">
              <X size={13} />
            </button>
          )}
        </div>
      )}

      <div className="dean-stream" ref={scroller} aria-busy={busy}>
        {messages.length === 0 && (
          <div className="dean-empty">
            <div className="dean-empty-hero">
              <AgentBadge className="dean-empty-badge" />
              <span className="dean-empty-kicker">Ask the Dean · {modeInfo.label}</span>
              <p className="dean-empty-title">{EMPTY_HEADLINE[mode]}</p>
              <p className="dean-empty-sub">{EMPTY_SUB[mode]}</p>
            </div>
            <div className="dean-prompt-grid">
              {[...topicPrompts, ...PROMPTS[mode]].slice(0, 4).map((prompt, promptIndex) => (
                <button
                  key={prompt}
                  type="button"
                  className="dean-prompt"
                  onClick={() => void sendMessage({ text: prompt, includeStaged: false })}
                >
                  <span className="dean-prompt-index" aria-hidden>0{promptIndex + 1}</span>
                  <span className="dean-prompt-text">{prompt}</span>
                  <ArrowUpRight size={15} className="dean-prompt-go" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <article
            key={message.id}
            className={cx('dean-msg', message.role, (message.error || message.errorText) && 'has-error')}
          >
            {message.role === 'assistant' && (
              <AgentBadge awake={Boolean(message.streaming)} className="dean-avatar-badge" />
            )}
            <div className="dean-msg-main">
              {message.role === 'assistant' && (
                <div className="dean-msg-meta">
                  <b>Dean</b>
                  <span>
                    {message.streaming
                      ? (message.thoughts?.length ? 'Thinking it through…' : 'Writing…')
                      : message.error
                        ? 'Couldn’t finish'
                        : message.stopped
                          ? 'Stopped'
                          : 'Study co-pilot'}
                  </span>
                </div>
              )}
              {message.role === 'assistant' && message.thoughts?.length ? (
                <ThinkingBlock thoughts={message.thoughts} streaming={message.streaming} />
              ) : null}
              <div className={cx('dean-bubble', message.streaming && 'streaming')}>
                <MessageAttachments attachments={message.attachments} tutorials={message.tutorials} />
                {message.regenerating && <p className="dean-regen-note">Regenerating…</p>}
                {message.content ? (
                  <RichText text={message.content} />
                ) : message.streaming ? (
                  <div className="dean-typing-wrap" aria-label="Writing">
                    <span className="dean-typing" aria-hidden><i /><i /><i /></span>
                    <small>{message.thoughts?.length ? 'Working through your question…' : 'Reading your chapters…'}</small>
                  </div>
                ) : message.error ? (
                  <div className="dean-fail" role="alert">
                    <span className="dean-fail-icon" aria-hidden><AlertTriangle size={16} /></span>
                    <div className="dean-fail-copy">
                      <b>{errorHeading(message.errorText)}</b>
                      <p>{message.errorText || 'The Dean didn’t return a reply. Retry when you’re ready.'}</p>
                    </div>
                  </div>
                ) : message.stopped ? (
                  <p className="dean-stopped-copy">Stopped before an answer.</p>
                ) : null}
                {message.content && message.errorText && (
                  <p className="dean-inline-error" role="alert"><AlertTriangle size={13} aria-hidden /> {message.errorText}</p>
                )}
                {(message.widgets || []).map((widget, widgetIndex) => (
                  <ChatWidgetCard key={`${message.id}-w-${widgetIndex}`} widget={widget} topicId={topicId} />
                ))}
                {(message.sandboxDemos || []).map((demo) => (
                  <SandboxDemoCard key={`${message.id}-demo-${demo.id}`} demo={demo} />
                ))}
              </div>
              {(message.content || message.error || message.stopped || message.errorText) && (
                <div className="dean-msg-actions">
                  {message.stopped && <span className="dean-stopped">Stopped</span>}
                  <CopyMessageButton text={message.content} />
                  {message.role === 'assistant' && index === lastAssistantIndex && !busy && (
                    <button
                      type="button"
                      className={cx('btn btn-ghost btn-sm', (message.error || message.stopped) && 'dean-retry')}
                      onClick={() => void regenerate()}
                    >
                      <RotateCcw size={12} /> {message.error || message.stopped ? 'Retry' : 'Regenerate'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {error && (
        <div className="dean-error" role="alert">
          <AlertTriangle size={15} aria-hidden />
          <span>{error}</span>
          <button type="button" className="dean-error-dismiss" onClick={() => setError('')} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      <form
        className="dean-compose"
        onSubmit={(event) => { event.preventDefault(); void sendMessage({ text: input }); }}
      >
        {(stagedFiles.length > 0 || stagedTutorials.length > 0) && (
          <div className="dean-staged-row">
            <StagedFileChips files={stagedFiles} onRemove={removeStagedFile} />
            <StagedTutorialChips
              tutorials={stagedTutorials}
              onRemove={(id) => syncTutorials(stagedTutorials.filter((tutorial) => tutorial.topicId !== id))}
            />
          </div>
        )}
        <textarea
          ref={inputRef}
          className="textarea dean-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onPaste={(event) => {
            const files = filesFromDataTransfer(event.clipboardData);
            if (!files.length) return;
            event.preventDefault();
            void stageFiles(files);
          }}
          onKeyDown={(event) => {
            // Touch keyboards: Enter is a newline (Send button submits);
            // physical keyboards (pointer:fine) keep Enter-to-send.
            const finePointer = typeof window !== 'undefined' && window.matchMedia('(pointer:fine)').matches;
            if (finePointer && event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
              event.preventDefault();
              void sendMessage({ text: input });
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder={`Message the Dean · ${modeInfo.label}`}
          aria-label="Message the Dean"
        />
        <div className="dean-compose-foot">
          <div className="dean-compose-left">
            {micSupported && (
              <button
                type="button"
                className={cx('dean-tool', micListening && 'is-listening')}
                aria-pressed={micListening}
                aria-label={micListening ? 'Stop dictation' : 'Dictate your message'}
                title={micListening ? 'Listening… tap to stop' : 'Dictate'}
                onClick={toggleMic}
              >
                <Mic size={17} /> <span>{micListening ? 'Listening…' : 'Dictate'}</span>
              </button>
            )}
            <div className="dean-attach" ref={attachMenuRef}>
              <button
                ref={attachButtonRef}
                type="button"
                className={cx('dean-tool', attachOpen && 'is-active')}
                aria-label="Attach a file or tutorial"
                aria-haspopup="menu"
                aria-expanded={attachOpen}
                title="Attach"
                disabled={busy}
                onClick={() => setAttachOpen((open) => !open)}
              >
                <Paperclip size={17} /> <span>Attach</span>
              </button>
              {attachOpen && (
                <div
                  className="dean-attach-menu"
                  role="menu"
                  aria-label="Attach"
                  onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeAttachMenu(); } }}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setAttachOpen(false); fileInputRef.current?.click(); }}
                  >
                    <Paperclip size={14} /> Attach a file…
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setAttachOpen(false); attachButtonRef.current?.focus(); setPickerOpen(true); }}
                  >
                    <BookOpen size={14} /> Attach a tutorial…
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ATTACH_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  void stageFiles(event.target.files ? [...event.target.files] : []);
                  event.target.value = '';
                }}
              />
            </div>
            <small className="muted dean-compose-hint">{composerHint}</small>
          </div>
          {busy ? (
            <button type="button" className="dean-send dean-stop" onClick={stop} aria-label="Stop generating">
              <Square size={13} fill="currentColor" /> <span>Stop</span>
            </button>
          ) : (
            <button type="submit" className="dean-send" disabled={!canSend} aria-label="Send message">
              <ArrowUp size={18} strokeWidth={2.4} /> <span>Send</span>
            </button>
          )}
        </div>
        <TutorialPicker
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          initialSelected={stagedTutorials}
          onConfirm={(tutorials) => syncTutorials(tutorials)}
        />
      </form>

      <ChatDropOverlay visible={dragging} />
    </div>
  );
}
