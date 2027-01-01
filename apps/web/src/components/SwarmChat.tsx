/**
 * The companion conversation surface, shared by the full-screen Ask page and
 * the Ctrl+J slide-over. No mode knobs: intent is routed automatically
 * server-side, the header shows the learner's named companion in its live
 * state, and an Awareness Strip above the composer shows exactly what
 * context rides the next turn.
 *
 * Transport: POST /api/chat/sessions/:id/messages → SSE. The session is created
 * lazily on the first message and its id is remembered per surface, so closing
 * the drawer never loses the thread.
 */
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowUp, ArrowUpRight, BookOpen, Brain, BrainCircuit, Check, ChevronDown, GitBranch, Mic, Paperclip, RotateCcw, Sparkles, Square, Wrench, X } from 'lucide-react';
import { apiGet, apiPost } from '../lib/api';
import { postSse } from '../lib/sse';
import { useDictation } from '../lib/speech';
import { cx } from '../lib/format';
import { haptic } from '../lib/haptics';
import { useApp, type CraftChatContext } from '../app/store';
import { RichText } from './RichText';
import { ChatWidgetCard, VerificationProofChip, type ChatWidget, type VerificationProofData } from './ChatWidgets';
import { ChatDropOverlay, MessageAttachments, StagedFileChips, StagedTutorialChips } from './ChatAttachments';
import { TutorialPicker } from './TutorialPicker';
import { AgentBadge } from './AgentBadge';
import { AgentCompanion, type CompanionState } from './AgentCompanion';
import { MemoryInspectorSheet } from './MemoryInspectorSheet';
import { CopyButton } from './primitives';
import { SandboxDemoCard, type SandboxDemoData } from '../features/ask/InlineSandboxBlock';
import { verifyAndReport } from '../lib/codeActVerifier';
import { callWebMcpTool, hasWebMcpTool } from '../lib/webMcpRegistry';
import { loadLocalMemories, replaceLocalMemories, retrieveMemories, type AgentMemory } from '../lib/localMemory';
import type { CompanionShellId } from '../lib/companion';
import {
  ATTACH_ACCEPT, MAX_ATTACHMENTS_PER_MESSAGE, attachmentErrorMessage, classifyFile,
  dragCarriesFiles, fetchGitHubRepoText, filesFromDataTransfer, uploadAttachment, uploadTextAttachment,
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
  verifications?: VerificationProofData[];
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

export type AgentIdeaCard = {
  id: string;
  kind: string;
  title: string;
  detail: string;
  prompt?: string;
  topicId?: string;
  page?: string;
  score: number;
};

const DEFAULT_PROMPTS = [
  'Why does this fail on empty input?',
  'Give me the smallest counterexample',
  'Quiz me on the usual exam trap',
  'Explain this like I am meeting it for the first time',
];

/** Failure heading in the learner's language: configuration faults read as a
 * connection problem, not a mysterious empty reply. */
function errorHeading(message?: string): string {
  return /not connected|not paired|missing on the|does not match|no AI model|check LLM_API_KEY|LLM_STRONG_MODEL|RUNTIME_SECRET|AGENT_RUNTIME_SECRET|insufficient credit|refused access/i.test(message || '')
    ? 'Your companion isn’t connected yet'
    : 'No answer came back';
}

let localId = 0;
const nextId = () => `m-${Date.now()}-${(localId += 1)}`;

/** An answer can be text, an inert sandbox demo, or both. */
const hasAnswer = (message: DeanMessage) => Boolean(message.content) || Boolean(message.sandboxDemos?.length);

/**
 * The companion's reasoning trace, AI-app style: an expandable block above the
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
  craftContext, onClearCraft, workspaceContext, queuedPrompt,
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
  /** Phase 2: bounded build/workspace packet sanitized server-side. */
  workspaceContext?: Record<string, unknown>;
  /** Phase 2: workspace-queued prompt (IDE awareness trace offers). */
  queuedPrompt?: { text: string; tick: number } | null;
}) {
  const { topics, user, guest, companion, companionName, setCompanion, setCompanionNudge, navigate } = useApp();
  const [messages, setMessages] = useState<DeanMessage[]>([]);
  const [companionState, setCompanionState] = useState<CompanionState>('idle');
  const [ideas, setIdeas] = useState<AgentIdeaCard[]>([]);
  const [localMemories, setLocalMemories] = useState<AgentMemory[]>([]);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [namingOpen, setNamingOpen] = useState(false);
  const [namingDraft, setNamingDraft] = useState('');
  const [namingShell] = useState<CompanionShellId>('medallion');
  const [namingDismissed, setNamingDismissed] = useState(false);
  // Morphing composer (adapted from useLayouts Morphing Input): the leading
  // button cycles modes, the placeholder words flip while the field is empty.
  const MORPH_MODES = [
    { id: 'ask', label: 'Ask', starter: '', phrases: [`Message ${companionName}…`, 'Ask anything…', 'Paste a doubt…'] },
    { id: 'explain', label: 'Explain', starter: "Explain like I'm meeting it for the first time: ", phrases: ['Explain this like a friend…', 'Break it down step by step…'] },
    { id: 'quiz', label: 'Quiz me', starter: 'Quiz me — one question at a time, no hints first: ', phrases: ['Quiz me on my misses…', 'One question at a time…'] },
    { id: 'debug', label: 'Debug', starter: 'Debug this with me step by step: ', phrases: ['Debug this with me…', 'Why does this fail?…'] },
  ];
  const [morphMode, setMorphMode] = useState(0);
  const [morphIdx, setMorphIdx] = useState(0);
  const [detached, setDetached] = useState<Set<string>>(new Set());
  const [chipDetail, setChipDetail] = useState<string | null>(null);
  const [input, setInput] = useState('');
  useEffect(() => {
    if (input) return undefined;
    const timer = window.setInterval(() => setMorphIdx((i) => i + 1), 2600);
    return () => window.clearInterval(timer);
  }, [input]);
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
  const celebrateTimer = useRef<number | null>(null);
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
        // Whitelist persisted refs only — extractedText never enters state.
        setMessages((data.messages || []).map((message: any) => ({
          id: message.id,
          role: message.role,
          content: message.content || '',
          widgets: message.widgets || [],
          verifications: Array.isArray(message.verifications) ? message.verifications : [],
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

  // Phase 1: live workbench data — deterministic Ideas + memory mirror sync.
  useEffect(() => {
    if (guest) return undefined;
    let alive = true;
    loadLocalMemories().then((rows) => { if (alive && rows.length) setLocalMemories(rows); }).catch(() => undefined);
    apiGet('/api/agent/memories?limit=200')
      .then((data) => {
        if (!alive) return;
        const rows: AgentMemory[] = Array.isArray(data?.memories) ? data.memories : [];
        setLocalMemories(rows);
        void replaceLocalMemories(rows).catch(() => undefined);
      })
      .catch(() => undefined);
    apiGet('/api/agent/ideas')
      .then((data) => {
        if (!alive) return;
        const rows: AgentIdeaCard[] = Array.isArray(data?.ideas) ? data.ideas : [];
        setIdeas(rows);
        setCompanionNudge(rows.length > 0);
      })
      .catch(() => undefined);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, user?.id]);

  useEffect(() => () => {
    if (celebrateTimer.current !== null) window.clearTimeout(celebrateTimer.current);
  }, []);

  const celebrate = () => {
    setCompanionState('celebrating');
    haptic('success');
    if (celebrateTimer.current !== null) window.clearTimeout(celebrateTimer.current);
    celebrateTimer.current = window.setTimeout(() => setCompanionState('idle'), 900);
  };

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

  // Phase 3 detached swarm: unmounting (drawer close) only closes the local
  // reader — the in-flight turn keeps running server-side and its completion
  // surfaces as an AskOrb bubble via /api/agent/jobs.
  useEffect(() => () => {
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
    const created = await apiPost('/api/chat/sessions', { topicId });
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
          setCompanionState('reading');
          const strategy = String(data?.strategy || '').replace(/_/g, ' ');
          const misconception = String(data?.misconception || '').trim();
          const text = [strategy, misconception].filter(Boolean).join(' — ');
          if (text) patchAssistant((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'consultant', text }] }));
          break;
        }
        case 'thinking': {
          setCompanionState((prev) => (prev === 'verifying' ? prev : 'reading'));
          const text = String(data?.text || '').trim();
          if (text) patchAssistant((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'thought', text }] }));
          break;
        }
        case 'intent': {
          const intent = String(data?.intent || '');
          setCompanionState(intent === 'debug' || intent === 'workspace_action' ? 'coding' : intent === 'verify_math' ? 'verifying' : 'reading');
          break;
        }
        case 'tool_start': {
          setCompanionState('coding');
          const tool = String(data?.tool || 'a tool').replace(/_/g, ' ');
          patchAssistant((message) => ({ ...message, thoughts: [...(message.thoughts || []), { id: nextId(), kind: 'tool', text: `Using ${tool}…` }] }));
          break;
        }
        case 'tool_result': {
          setCompanionState('reading');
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
          if (data?.widget) {
            patchAssistant((message) => ({ ...message, widgets: [...(message.widgets || []), data.widget] }));
            if (data.widget.requiresConfirm) {
              setCompanionState('needs_approval');
              haptic('select');
            }
          }
          break;
        case 'client_tool_request': {
          setCompanionState('verifying');
          const callId = String(data?.callId || '');
          const tool = String(data?.tool || 'run_in_browser_sandbox');
          const args = (data?.args && typeof data.args === 'object') ? data.args : {};
          const targetSession = session.current;
          if (!callId || !targetSession) break;
          if (tool === 'run_in_browser_sandbox') {
            const language = (args.language === 'javascript' || args.language === 'sql' ? args.language : 'python') as 'python' | 'javascript' | 'sql';
            const code = String(args.code || '');
            if (code) {
              void verifyAndReport(targetSession, { callId, language, code })
                .then(() => setCompanionState('reading'))
                .catch(() => setCompanionState('reading'));
            }
            break;
          }
          // Workspace tools: dispatch ONLY to a tool the active surface
          // registered in the WebMCP registry — no arbitrary dispatch.
          // The structured result (or an honest unavailable error) is
          // relayed so the runtime observes real outcomes, fast.
          void (async () => {
            const report = (body: Record<string, unknown>) =>
              apiPost(`/api/chat/sessions/${encodeURIComponent(targetSession)}/tool-result`, body).catch(() => undefined);
            try {
              if (!hasWebMcpTool(tool)) throw new Error(`Tool "${tool}" is not available in this workspace.`);
              const result = await callWebMcpTool(tool, args);
              await report({ callId, tool, ok: true, data: result });
            } catch (caught) {
              await report({ callId, tool, ok: false, error: String((caught as Error)?.message || caught).slice(0, 500) });
            } finally {
              setCompanionState('reading');
            }
          })();
          break;
        }
        case 'verification': {
          const proof: VerificationProofData = {
            callId: String(data?.callId || ''),
            language: String(data?.language || 'python'),
            code: String(data?.code || ''),
            passed: data?.passed === true,
            stdout: String(data?.stdout || ''),
            stderr: String(data?.stderr || ''),
            durationMs: Number(data?.durationMs) || 0,
            checksPassed: data?.checksPassed,
            checksTotal: data?.checksTotal,
          };
          if (proof.callId && proof.code) {
            patchAssistant((message) => (
              (message.verifications || []).some((entry) => entry.callId === proof.callId)
                ? message
                : { ...message, verifications: [...(message.verifications || []), proof] }
            ));
            if (proof.passed) celebrate();
          }
          break;
        }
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
          setCompanionState('idle');
          state.errorEvent = true;
          const messageText = String(data?.message || `${companionName} could not answer right now.`);
          state.errorText = messageText;
          patchAssistant((message) => ({ ...message, error: !message.content, errorText: messageText }));
          break;
        }
        case 'done':
          patchAssistant((message) => ({ ...message, streaming: false, error: !hasAnswer(message) }));
          if (state.text || state.firstDelta) celebrate();
          else setCompanionState('idle');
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
    setCompanionState('reading');
    setAnnounce(`${companionName} is answering…`);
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
      const detachedMemoryIds = [...detached].filter((key) => key.startsWith('mem:')).map((key) => key.slice(4));
      await streamInto(
        assistantId,
        `/api/chat/sessions/${encodeURIComponent(id)}/messages`,
        {
          content,
          passage: detached.has('passage') ? undefined : passage || undefined,
          ...(workspaceContext ? { workspace_context: workspaceContext } : {}),
          ...(detachedMemoryIds.length ? { detachedMemoryIds } : {}),
          ...(ready.length ? { attachmentIds: ready.map((file) => file.attachmentId) } : {}),
          ...(tuts.length ? { tutorialIds: tuts.map((tutorial) => tutorial.topicId) } : {}),
          ...(craftContext && !detached.has('craft') ? { craftContext } : {}),
        },
        streamState, false, controller.signal,
      );
      patchById((message) => ({ ...message, streaming: false, error: !hasAnswer(message) }));
      setDetached(new Set());
      setChipDetail(null);
      setAnnounce(streamState.errorEvent && !streamState.text ? `${companionName}’s reply failed — Retry available` : 'Reply complete');
    } catch (caught: any) {
      if (caught?.name === 'AbortError') {
        patchById((message) => ({ ...message, streaming: false, stopped: true }));
        setAnnounce(`${companionName} stopped`);
        inputRef.current?.focus();
      } else if (!streamState.sawEvent) {
        // Nothing reached the model: restore the composer + staged context
        // and drop the local pair (re-sending must not duplicate the turn).
        updateStagedFiles(snapshotFiles);
        setStagedTutorials(snapshotTutorials);
        setInput(text);
        setMessages((prev) => prev.filter((message) => message.id !== userMessage.id && message.id !== assistantId));
        setError(String(caught?.message || `${companionName} is offline right now. Please retry.`));
        setAnnounce(`${companionName}’s reply failed — Retry available`);
      } else {
        const messageText = String(caught?.message || `${companionName} is offline right now. Please retry.`);
        patchById((message) => ({ ...message, streaming: false, error: !message.content, errorText: messageText }));
        setAnnounce(`${companionName}’s reply failed — Retry available`);
      }
    } finally {
      setBusy(false);
      setCompanionState((prev) => (prev === 'needs_approval' || prev === 'celebrating' ? prev : 'idle'));
      abort.current = null;
      if (activeAssistantRef.current === assistantId) activeAssistantRef.current = null;
      patchById((message) => ({ ...message, streaming: false }));
    }
  };

  // Phase 2: prompts queued by the Build workspace (e.g. IDE-awareness traces).
  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;
  const queuedTickRef = useRef(0);
  useEffect(() => {
    if (!queuedPrompt || queuedPrompt.tick === queuedTickRef.current) return;
    queuedTickRef.current = queuedPrompt.tick;
    void sendMessageRef.current({ text: queuedPrompt.text, includeStaged: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt?.tick]);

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
    setCompanionState('reading');
    setAnnounce(`${companionName} is answering…`);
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
        { regenerate: true, passage: passage || undefined, ...(workspaceContext ? { workspace_context: workspaceContext } : {}), ...(craftContext ? { craftContext } : {}) },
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
        setAnnounce(`${companionName}’s reply failed — Retry available`);
      } else {
        patchById((message) => ({ ...message, streaming: false, regenerating: false, error: !hasAnswer(message) }));
        setAnnounce(streamState.errorEvent && !streamState.text ? `${companionName}’s reply failed — Retry available` : 'Reply complete');
      }
    } catch (caught: any) {
      if (caught?.name === 'AbortError') {
        patchById((message) => ({ ...message, streaming: false, regenerating: false, stopped: true }));
        setAnnounce(`${companionName} stopped`);
        inputRef.current?.focus();
      } else {
        const messageText = String(caught?.message || `${companionName} is offline right now. Please retry.`);
        patchById((message) => ({ ...message, streaming: false, regenerating: false, error: !message.content ? true : message.error, errorText: messageText }));
        setAnnounce(`${companionName}’s reply failed — Retry available`);
      }
    } finally {
      setBusy(false);
      setCompanionState((prev) => (prev === 'needs_approval' || prev === 'celebrating' ? prev : 'idle'));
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
    setCompanionState('idle');
    setAnnounce(`${companionName} stopped`);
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
    setCompanionState('idle');
    setDetached(new Set());
    setChipDetail(null);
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

  const anyUploading = stagedFiles.some((file) => file.status === 'uploading');
  const readyFiles = stagedFiles.filter((file) => file.status === 'ready' && file.attachmentId);
  const canSend = !anyUploading && Boolean(input.trim() || readyFiles.length || stagedTutorials.length);
  const stagedNames = [
    ...stagedFiles.map((file) => file.name),
    ...stagedTutorials.map((tutorial) => tutorial.title),
  ];
  const firstName = String(user?.name || '').trim().split(/\s+/)[0] || '';
  const composerHint = anyUploading
    ? 'Attaching your files…'
    : stagedNames.length
      ? `Attached: ${stagedNames.join(', ')}. Ask about them, or press Send.`
      : `${companionName} reads the lesson you're on automatically — no modes to pick.`;
  const topicPrompts = topicTitle
    ? [`Explain ${topicTitle} with a worked example`, `What’s the usual exam trap in ${topicTitle}?`]
    : [];
  const lastAssistantIndex = messages.map((message) => message.role).lastIndexOf('assistant');
  const effectiveState: CompanionState = !busy && companionState === 'idle' && ideas.length > 0 ? 'nudging' : companionState;
  const showNamingCard = !guest && Boolean(user && !companion && !namingDismissed) || namingOpen;

  const stageGithubRepo = async () => {
    setAttachOpen(false);
    const url = window.prompt('Paste a public GitHub repo URL — its README and file tree ride along as context:');
    if (!url?.trim()) return;
    const clientId = nextId();
    updateStagedFiles((prev) => [...prev, {
      clientId, name: 'GitHub repo…', kind: 'text', mime: 'text/markdown', size: 0, status: 'uploading',
    }]);
    try {
      const repo = await fetchGitHubRepoText(url.trim());
      const uploaded = await uploadTextAttachment(repo.name, repo.text);
      updateStagedFiles((prev) => prev.map((chip) => (chip.clientId === clientId
        ? { ...chip, status: 'ready' as const, attachmentId: uploaded.id, name: uploaded.name, kind: uploaded.kind, mime: uploaded.mime, size: uploaded.size }
        : chip)));
    } catch (caught) {
      updateStagedFiles((prev) => prev.map((chip) => (chip.clientId === clientId
        ? { ...chip, status: 'error' as const, error: attachmentErrorMessage(caught) }
        : chip)));
    }
  };

  const saveCompanionName = async () => {
    const name = namingDraft.replace(/\s+/g, ' ').trim();
    if (!name) return;
    await setCompanion(name, namingShell);
    setNamingOpen(false);
    setNamingDismissed(true);
    haptic('success');
  };

  const scrollToPendingTicket = () => {
    if (effectiveState === 'needs_approval') {
      document.querySelector('.chat-widget-ticket')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const heads = document.querySelectorAll('.dean-thinking-head');
    heads[heads.length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Awareness Strip: exactly what rides the next turn, detachable per turn.
  type AwarenessChip = { key: string; label: string; detail: string };
  const memoryChips = retrieveMemories(localMemories, { query: input || topicTitle || '', topicId, limit: 2 })
    .filter((m) => !detached.has(`mem:${m.id}`));
  const awarenessChips: AwarenessChip[] = [
    ...(!detached.has('topic') && topicTitle ? [{ key: 'topic', label: topicTitle, detail: `Lesson context: ${topicTitle}` }] : []),
    ...(passage && !detached.has('passage') ? [{ key: 'passage', label: 'Selected passage', detail: passage }] : []),
    ...(craftContext && !detached.has('craft') ? [{
      key: 'craft',
      label: craftContext.title || 'Craft',
      detail: [craftContext.title, craftContext.summary].filter(Boolean).join(' — ') || 'Craft context',
    }] : []),
    ...stagedTutorials.map((tutorial) => ({
      key: `tut:${tutorial.topicId}`,
      label: tutorial.title,
      detail: `Tutorial attached: ${tutorial.title}`,
    })),
    ...memoryChips.map((memory) => ({
      key: `mem:${memory.id}`,
      label: memory.summary.length > 42 ? `${memory.summary.slice(0, 42)}…` : memory.summary,
      detail: memory.summary,
    })),
  ];
  const detachChip = (key: string) => {
    if (key.startsWith('tut:')) {
      const tutorialId = key.slice(4);
      syncTutorials(stagedTutorials.filter((tutorial) => tutorial.topicId !== tutorialId));
    } else {
      setDetached((prev) => new Set(prev).add(key));
    }
    setChipDetail(null);
    haptic('select');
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

      <header className="dean-head companion-head">
        <AgentCompanion
          state={effectiveState}
          name={companionName}
          shellId={companion?.shellId || 'medallion'}
          onClick={() => { setNamingDraft(companion?.name || ''); setNamingOpen((value) => !value); }}
          onStatusClick={scrollToPendingTicket}
        />
        <div className="companion-head-actions">
          <button
            type="button"
            className="icon-btn dean-reset"
            onClick={() => setMemoryOpen(true)}
            aria-label={`What ${companionName} remembers`}
            title={`What ${companionName} remembers`}
          >
            <Brain size={15} />
          </button>
          <button type="button" className="icon-btn dean-reset" onClick={reset} aria-label="Start a new chat" title="New chat">
            <RotateCcw size={15} />
          </button>
        </div>
      </header>

      {showNamingCard && (
        <div className="companion-naming-card" role="group" aria-label="Name your companion">
          <div className="companion-naming-copy">
            <b>{companion ? `Rename ${companionName}` : 'Name your companion'}</b>
            <small>Fifteen seconds: they will greet you by this name everywhere, and remember how you like to learn.</small>
          </div>
          <div className="companion-naming-controls">
            <input
              className="input companion-naming-input"
              value={namingDraft}
              onChange={(event) => setNamingDraft(event.target.value.slice(0, 40))}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void saveCompanionName(); } }}
              placeholder="e.g. Nova, Ada, Orbit…"
              aria-label="Companion name"
              maxLength={40}
            />
            <div className="companion-shell-row" aria-label="Your companion">
              <AgentBadge shellId="medallion" className="companion-shell-badge" />
              <span className="muted">One companion, one face — it learns how you learn.</span>
            </div>
            <div className="companion-naming-actions">
              <button type="button" className="btn btn-primary btn-sm" disabled={!namingDraft.trim()} onClick={() => void saveCompanionName()}>
                {companion ? 'Save name' : 'Meet your companion'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => { setNamingOpen(false); setNamingDismissed(true); }}
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="dean-stream" ref={scroller} aria-busy={busy}>
        {messages.length === 0 && (
          <div className="dean-empty companion-workbench">
            <div className="dean-empty-hero">
              {!showNamingCard && (
                <AgentBadge className="dean-empty-badge" shellId={companion?.shellId || 'medallion'} companionState={effectiveState} />
              )}
              <span className="dean-empty-kicker">{companionName} · your engineering companion</span>
              <span className="halftone-orb" aria-hidden />
              <p className="dean-empty-title">
                {firstName ? `What are we building, ${firstName}?` : 'Let’s pick up where you left off.'}
              </p>
              <p className="dean-empty-sub">
                Live from your reviews, mistakes and saved reading — or bring anything at all.
                {companionName} reads this lesson, your memories and the question bank automatically.
              </p>
            </div>
            {ideas.length > 0 ? (
              <div className="dean-prompt-grid companion-ideas">
                {ideas.slice(0, 4).map((idea, ideaIndex) => (
                  <button
                    key={idea.id}
                    type="button"
                    className="dean-prompt companion-idea"
                    onClick={() => {
                      if (idea.prompt) void sendMessage({ text: idea.prompt, includeStaged: false });
                      else if (idea.page) navigate(idea.page as never, idea.topicId);
                    }}
                  >
                    <span className="dean-prompt-index" aria-hidden>0{ideaIndex + 1}</span>
                    <span className="dean-prompt-text">
                      <b>{idea.title}</b>
                      <small>{idea.detail}</small>
                    </span>
                    <ArrowUpRight size={15} className="dean-prompt-go" aria-hidden />
                  </button>
                ))}
              </div>
            ) : (
              <div className="dean-prompt-grid">
                {[...topicPrompts, ...DEFAULT_PROMPTS].slice(0, 4).map((prompt, promptIndex) => (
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
            )}
          </div>
        )}

        {messages.map((message, index) => (
          <article
            key={message.id}
            className={cx('dean-msg', message.role, (message.error || message.errorText) && 'has-error')}
          >
            {message.role === 'assistant' && (
              <AgentBadge awake={Boolean(message.streaming)} shellId={companion?.shellId || 'medallion'} className="dean-avatar-badge" />
            )}
            <div className="dean-msg-main">
              {message.role === 'assistant' && (
                <div className="dean-msg-meta">
                  <b>{companionName}</b>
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
              {(message.verifications || []).map((proof) => (
                <VerificationProofChip key={`${message.id}-v-${proof.callId}`} proof={proof} />
              ))}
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

      {awarenessChips.length > 0 && (
        <div className="awareness-strip-wrap">
          <div className="awareness-strip" role="group" aria-label="Context attached to your next message">
            <span className="awareness-strip-label">{companionName} sees</span>
            {awarenessChips.map((chip) => {
              const active = chipDetail === chip.key;
              return (
                <span key={chip.key} className={cx('awareness-chip', active && 'active')}>
                  <button
                    type="button"
                    className="awareness-chip-main"
                    onClick={() => setChipDetail(active ? null : chip.key)}
                    aria-expanded={active}
                    title={chip.detail}
                  >
                    {chip.label}
                  </button>
                  <button
                    type="button"
                    className="awareness-chip-x"
                    onClick={() => detachChip(chip.key)}
                    aria-label={`Detach ${chip.label} for this message`}
                  >
                    <X size={11} aria-hidden />
                  </button>
                </span>
              );
            })}
          </div>
          {chipDetail && (() => {
            const chip = awarenessChips.find((entry) => entry.key === chipDetail);
            if (!chip) return null;
            return (
              <div className="awareness-detail" role="note">
                <span>{chip.detail}</span>
                <button type="button" className="awareness-chip-x" onClick={() => detachChip(chip.key)} aria-label={`Detach ${chip.label} for this message`}>
                  <X size={12} aria-hidden /> Detach
                </button>
              </div>
            );
          })()}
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
        <div className="morph-wrap">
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
          placeholder=""
          aria-label={`Message ${companionName}`}
        />
        {!input && (
          <span className="morph-ph" aria-hidden="true">
            {MORPH_MODES[morphMode].phrases[morphIdx % MORPH_MODES[morphMode].phrases.length].split(' ').map((word, i) => (
              <span key={`${morphIdx}-${morphMode}-${i}`} className="rw-word">
                <span className="mw-flip" style={{ animationDelay: `${i * 45}ms` }}>{word}</span>{' '}
              </span>
            ))}
          </span>
        )}
        </div>
        <div className="dean-compose-foot">
          <div className="dean-compose-left">
            <button
              type="button"
              className={cx('dean-tool dean-mode-btn', morphMode > 0 && 'is-on')}
              aria-pressed={morphMode > 0}
              aria-label={`Chat mode: ${MORPH_MODES[morphMode].label}. Tap to switch mode.`}
              title="Switch mode"
              onClick={() => {
                const next = (morphMode + 1) % MORPH_MODES.length;
                setMorphMode(next);
                setMorphIdx(0);
                const starter = MORPH_MODES[next].starter;
                if (starter && !input) setInput(starter);
                haptic('select');
              }}
            >
              <Sparkles size={17} /> <span>{MORPH_MODES[morphMode].label}</span>
            </button>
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
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void stageGithubRepo()}
                  >
                    <GitBranch size={14} /> Attach a GitHub repo…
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
      <MemoryInspectorSheet open={memoryOpen} onClose={() => setMemoryOpen(false)} companionName={companionName} />
    </div>
  );
}

/** Phase 1 name for the surface; `DeanChat` remains as a compatibility alias. */
export const CompanionChat = DeanChat;
