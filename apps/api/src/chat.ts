/**
 * Swarm Chat API: persistent Dean sessions + an SSE proxy to the agent runtime.
 *
 * The browser never talks to the runtime directly. Express owns:
 *  - authentication and owner-scoped sessions (`chat_sessions`);
 *  - the compact learner snapshot the Dean reasons over;
 *  - the answer-stripped PYQ pool (grading stays server-side);
 *  - the SSE relay, so a sleeping runtime degrades to a direct-model answer
 *    instead of a dead chat.
 *
 * Sprint 1 tools are read/draft only, so there is no action-confirmation
 * endpoint yet: write tools (`propose_flashcards`, `propose_plan_update`)
 * arrive in Sprint 2 with signed `pendingActionId` commits.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { getCatalog, getTopic } from './curriculum.js';
import { masteryForTopic } from './intelligence.js';
import { completeChat, streamChat } from './llm.js';
import { filterQuestions, stripAnswers } from './questionBank.js';
import type { Store, StoredChatSession, StoredUser } from './store.js';

const MODES = new Set(['coach', 'solve', 'quiz']);
const MAX_MESSAGE_CHARS = 4000;
const MAX_TITLE = 120;
const PYQ_POOL_SIZE = 12;
/** Sessions with a turn currently streaming; a second concurrent turn is a 409. */
const activeChatSessions = new Set<string>();

type ChatDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  runtime: string;
  now: () => string;
};

function modeOf(value: unknown, fallback = 'coach'): string {
  const mode = String(value || '');
  return MODES.has(mode) ? mode : fallback;
}

function publicSession(session: StoredChatSession, full = false) {
  const last = session.messages.at(-1);
  return {
    id: session.id,
    title: session.title,
    mode: session.mode,
    topicId: session.topicId || null,
    pinned: Boolean(session.pinned),
    messageCount: session.messages.length,
    preview: last ? String(last.content).replace(/\s+/g, ' ').slice(0, 140) : '',
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    ...(full ? { messages: session.messages } : {}),
  };
}

/**
 * ~300-token learner snapshot: weak upstream prerequisites, active
 * misconceptions, and memory telemetry. Deliberately compact: the Dean gets
 * signal, not the learner's entire history.
 */
async function compactLearner(store: Store, user: StoredUser, goal: string) {
  const [progress, mistakes, reviews, mocks] = await Promise.all([
    store.listProgress(user.id), store.listMistakes(user.id), store.listReviews(user.id), store.listMocks(user.id),
  ]);
  const topics = getCatalog(goal);
  const mastery = new Map(topics.map((topic) => [topic.id, masteryForTopic(progress.find((row: any) => row.topicId === topic.id))]));

  // Downstream failure traces upstream: a weak prerequisite is the root cause
  // a flat topic score hides.
  const weakPrerequisites: any[] = [];
  const seen = new Set<string>();
  for (const topic of topics) {
    const current = mastery.get(topic.id);
    if (!current || current.attempts < 4 || current.accuracy >= 45) continue;
    for (const prerequisiteId of topic.prerequisites) {
      const prerequisite = topics.find((item) => item.id === prerequisiteId);
      if (!prerequisite || seen.has(prerequisite.id)) continue;
      seen.add(prerequisite.id);
      weakPrerequisites.push({
        topicId: prerequisite.id, title: prerequisite.title,
        mastery: mastery.get(prerequisite.id)?.score ?? 0,
        blockedBy: topic.title, blockedAccuracy: current.accuracy,
      });
    }
  }

  const activeMisconceptions = mistakes.slice(0, 8).map((mistake: any) => ({
    id: mistake.id, topicId: mistake.topicId, concept: mistake.topic,
    misconception: String(mistake.misconception || mistake.explanation || '').slice(0, 180),
    occurrences: 1, status: 'active',
  }));

  const nowMs = Date.now();
  const dueToday = reviews.filter((review) => new Date(review.nextDueAt).getTime() <= nowMs).length;
  const avgRetrievability = reviews.length
    ? Math.round((reviews.reduce((sum, review) => {
        const elapsedDays = Math.max(0, nowMs - new Date(review.updatedAt || review.nextDueAt).getTime()) / 86_400_000;
        const stability = Math.max(0.5, Number(review.intervalDays || 1));
        return sum + Math.pow(1 + elapsedDays / (9 * stability), -1);
      }, 0) / reviews.length) * 100)
    : 100;
  const submitted = mocks.filter((mock: any) => mock.status === 'submitted');

  return {
    goal,
    skillLevel: user.skillLevel,
    dailyMinutes: user.dailyMinutes,
    targetExamDate: user.targetDate || null,
    weakPrerequisites: weakPrerequisites.slice(0, 5),
    activeMisconceptions,
    fsrsSummary: {
      dueToday,
      averageRetrievability: avgRetrievability,
      projectedExamRetention: Math.max(0, Math.min(100, Math.round(avgRetrievability * 0.9 + Math.min(10, reviews.length)))),
    },
    mockSummary: {
      submitted: submitted.length,
      bestPct: submitted.reduce((best: number, mock: any) => Math.max(best, Number(mock.result?.pct || 0)), 0),
    },
  };
}

/** Parse an SSE byte stream into (event, data) callbacks. */
async function pumpSse(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: any) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut = buffer.indexOf('\n\n');
    while (cut >= 0) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      let event = 'message';
      const dataLines: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
      }
      if (dataLines.length) {
        try { onEvent(event, JSON.parse(dataLines.join('\n'))); } catch { /* keep-alive or malformed frame */ }
      }
      cut = buffer.indexOf('\n\n');
    }
  }
}

function fallbackSystem(mode: string, goal: string, topicTitle: string | undefined, learner: any, lessonContext: string): string {
  const contract = mode === 'solve'
    ? 'Be a direct senior engineer: crisp derivation, complexity proof, or minimal debug patch. No Socratic questions.'
    : mode === 'quiz'
      ? 'Act as an examiner: ask one question at a time, never reveal the answer in the same message, grade strictly when the learner responds.'
      : 'Coach Socratically: diagnose the misconception, give one hint at a time, never dump the final answer unless asked for L4.';
  return [
    'You are the Dean, EduSwarm\'s unified study co-pilot.',
    contract,
    `Universe: ${goal}. Topic: ${topicTitle || 'general'}.`,
    `Learner snapshot: ${JSON.stringify(learner).slice(0, 1800)}`,
    lessonContext ? `Open lesson context:\n${lessonContext.slice(0, 2500)}` : '',
    'Ground factual claims in the lesson context; if it is missing, say what you are unsure about instead of inventing a citation.',
    'Answer the learner\'s last message directly, in Markdown, under 350 words.',
  ].filter(Boolean).join('\n');
}

export function registerChatRoutes(app: Express, deps: ChatDeps) {
  const { store, requireUser, param, runtime, now } = deps;

  app.post('/api/chat/sessions', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const topicId = req.body?.topicId ? param(req.body.topicId) : '';
    if (topicId && !getTopic(topicId)) return res.status(400).json({ error: 'Unknown topic' });
    const session: StoredChatSession = {
      id: randomUUID(), ownerId: user.id,
      title: String(req.body?.title || 'New chat').slice(0, MAX_TITLE),
      mode: modeOf(req.body?.mode),
      topicId: topicId || null,
      pinned: false, messages: [], createdAt: now(), updatedAt: now(),
    };
    await store.saveChatSession(session);
    res.status(201).json(publicSession(session, true));
  });

  app.get('/api/chat/sessions', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const limit = Math.max(1, Math.min(50, Number(req.query.limit || 30)));
    const sessions = await store.listChatSessions(user.id, limit);
    res.json({ sessions: sessions.map((session) => publicSession(session)) });
  });

  app.get('/api/chat/sessions/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const session = await store.getChatSession(user.id, param(req.params.id));
    if (!session) return res.status(404).json({ error: 'Chat not found' });
    res.json(publicSession(session, true));
  });

  app.patch('/api/chat/sessions/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const session = await store.getChatSession(user.id, param(req.params.id));
    if (!session) return res.status(404).json({ error: 'Chat not found' });
    const next: StoredChatSession = {
      ...session,
      title: typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim().slice(0, MAX_TITLE) : session.title,
      pinned: typeof req.body?.pinned === 'boolean' ? req.body.pinned : session.pinned,
      mode: req.body?.mode ? modeOf(req.body.mode, session.mode) : session.mode,
      updatedAt: now(),
    };
    await store.saveChatSession(next);
    res.json(publicSession(next));
  });

  app.delete('/api/chat/sessions/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    await store.deleteChatSession(user.id, param(req.params.id));
    res.status(204).end();
  });

  /**
   * Stream one Dean turn. The user message is persisted first; the assistant
   * message is persisted when the stream ends, so a dropped connection never
   * loses the learner's question.
   */
  app.post('/api/chat/sessions/:id/messages', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const session = await store.getChatSession(user.id, param(req.params.id));
    if (!session) return res.status(404).json({ error: 'Chat not found' });
    const content = String(req.body?.content || '').trim();
    if (content.length < 1 || content.length > MAX_MESSAGE_CHARS) {
      return res.status(400).json({ error: `Ask something between 1 and ${MAX_MESSAGE_CHARS} characters.` });
    }
    const mode = modeOf(req.body?.mode, session.mode);
    const hintLevel = Math.max(1, Math.min(4, Number(req.body?.hintLevel || 1)));
    const passage = String(req.body?.passage || '').slice(0, 3000);

    // One streaming turn per session at a time: concurrent turns would race
    // the load-modify-save of the whole session document.
    if (activeChatSessions.has(session.id)) {
      return res.status(409).json({ error: 'The Dean is already answering in this chat — give it a moment.' });
    }
    activeChatSessions.add(session.id);
    res.on('close', () => activeChatSessions.delete(session.id));

    session.messages.push({ id: randomUUID(), role: 'user', content, mode, createdAt: now() });
    session.mode = mode;
    if (session.title === 'New chat') session.title = content.replace(/\s+/g, ' ').slice(0, 60);
    await store.saveChatSession({ ...session, updatedAt: now() });

    const goal = String(user.activeGoal || user.goals?.[0]?.type || 'gate-cs');
    const topic = session.topicId ? getTopic(session.topicId) : null;
    const [learner, saved] = await Promise.all([
      compactLearner(store, user, goal).catch(() => ({ goal, skillLevel: user.skillLevel })),
      session.topicId ? store.getContent(user.id, session.topicId).catch(() => null) : Promise.resolve(null),
    ]);
    const lessonContext = ((saved as any)?.package?.notes?.sections || [])
      .slice(0, 3).map((section: any) => `${section.heading}: ${String(section.body || '').slice(0, 500)}`).join('\n\n');
    const pyqPool = stripAnswers(filterQuestions({ course: goal })).slice(0, PYQ_POOL_SIZE);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    req.on('close', () => { closed = true; });
    const send = (event: string, data: unknown) => {
      if (!closed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    let answer = '';
    const widgets: any[] = [];
    const toolTrail: any[] = [];
    let runtimeAnswered = false;
    try {
      const response = await fetch(`${runtime}/v1/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode,
          messages: session.messages.slice(-10).map((message) => ({ role: message.role, content: message.content })),
          topic_id: session.topicId || null,
          topic_title: topic?.title || null,
          goal,
          lesson_context: lessonContext,
          passage,
          learner_context: learner,
          pyq_pool: pyqPool,
          hint_level: hintLevel,
        }),
        signal: AbortSignal.timeout(120_000),
      });
      if (response.ok && response.body) {
        runtimeAnswered = true;
        await pumpSse(response.body as ReadableStream<Uint8Array>, (event, data) => {
          if (event === 'text_delta' && data?.text) answer += String(data.text);
          if (event === 'ui_widget' && data?.widget) widgets.push(data.widget);
          if (event === 'tool_result') toolTrail.push({ tool: data.tool, ok: data.ok, summary: data.summary });
          if (event === 'error' && data?.message) send('error', data);
          if (event === 'text_delta' || event === 'done' || event === 'ui_widget' || event === 'tool_start' || event === 'tool_result' || event === 'consultant' || event === 'start') send(event, data);
        });
      }
    } catch { /* runtime asleep or unreachable: direct model below */ }

    if (!runtimeAnswered || !answer.trim()) {
      const fallbackMessages = [
        { role: 'system' as const, content: fallbackSystem(mode, goal, topic?.title, learner, lessonContext) },
        ...session.messages.slice(-8).map((message) => ({ role: message.role, content: message.content })),
      ];
      try {
        // Streamed direct-model path first (tokens reach the learner at TTFT,
        // not after the whole completion); non-streaming only as last resort.
        let streamedModel = '';
        for await (const chunk of streamChat(fallbackMessages, { tier: 'strong' })) {
          if (chunk.type === 'delta') {
            answer += chunk.text;
            send('text_delta', { type: 'text_delta', text: chunk.text });
          } else {
            streamedModel = chunk.model;
          }
        }
        send('done', { type: 'done', model: streamedModel, mode, fallback: true });
      } catch (streamError: any) {
        if (answer.trim()) {
          // Partial answer already painted: keep it, report the interruption.
          send('error', { type: 'error', message: String(streamError?.message || 'The reply was interrupted.').slice(0, 400) });
          send('done', { type: 'done', model: '', mode, fallback: true });
        } else {
          try {
            const result = await completeChat(fallbackMessages, { tier: 'strong' });
            answer = result.text;
            send('text_delta', { type: 'text_delta', text: answer });
            send('done', { type: 'done', model: result.model, mode, fallback: true });
          } catch (error: any) {
            send('error', { type: 'error', message: String(error?.message || 'The Dean is offline right now. Please retry in a minute.').slice(0, 400) });
            send('done', { type: 'done', model: '', mode, fallback: true });
          }
        }
      }
    }

    if (answer.trim()) {
      session.messages.push({
        id: randomUUID(), role: 'assistant', content: answer.trim(), mode,
        widgets: widgets.slice(0, 6), createdAt: now(),
      });
    }
    await store.saveChatSession({ ...session, mode, updatedAt: now() }).catch(() => null);
    res.end();
  });
}
