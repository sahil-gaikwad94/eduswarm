/**
 * Skill Library (Phase 3): proven multi-step sequences distilled from
 * successful sessions (deterministic floor; an LLM fast pass can refine when
 * configured), matched against future turns by trigger keywords.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';

export interface AgentSkill {
  id: string;
  ownerId: string;
  name: string;
  triggerPattern: string;
  stepsMarkdown: string;
  requiredTools: string[];
  verificationRule: string;
  useCount: number;
  public: boolean;
  createdAt: string;
  updatedAt: string;
}

const KNOWN_TOOLS = ['run_in_browser_sandbox', 'read_workspace_file', 'highlight_lines', 'propose_file_edit', 'run_workspace_tests', 'web_search', 'fetch_url'];

export class MemoryAgentSkills {
  private skills = new Map<string, AgentSkill>();
  private db: any | null = null;

  constructor(db?: unknown) {
    this.db = db || null;
  }

  private col(): any | null {
    try { return this.db?.collection ? this.db.collection('agent_skills') : null; } catch { return null; }
  }

  async listVisible(ownerId: string): Promise<AgentSkill[]> {
    const col = this.col();
    if (col) {
      try {
        const rows = await col.find({ $or: [{ ownerId }, { public: true }] }, { projection: { _id: 0 } }).sort({ useCount: -1, updatedAt: -1 }).toArray();
        return rows as AgentSkill[];
      } catch { /* memory below */ }
    }
    return [...this.skills.values()]
      .filter((s) => s.ownerId === ownerId || s.public)
      .sort((a, b) => b.useCount - a.useCount || b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<AgentSkill | null> {
    const col = this.col();
    if (col) {
      try { return (await col.findOne({ id }, { projection: { _id: 0 } })) as AgentSkill | null; } catch { /* memory below */ }
    }
    return this.skills.get(id) || null;
  }

  async create(skill: AgentSkill): Promise<AgentSkill> {
    const col = this.col();
    if (col) {
      try { await col.insertOne({ ...skill }); return skill; } catch { /* memory below */ }
    }
    this.skills.set(skill.id, skill);
    return skill;
  }

  async update(id: string, patch: Partial<AgentSkill>): Promise<AgentSkill | null> {
    const col = this.col();
    if (col) {
      try {
        const current = (await col.findOne({ id }, { projection: { _id: 0 } })) as AgentSkill | null;
        if (!current) return null;
        const next = { ...current, ...patch, id: current.id, updatedAt: new Date().toISOString() };
        await col.updateOne({ id }, { $set: Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) });
        return next;
      } catch { /* memory below */ }
    }
    const current = this.skills.get(id);
    if (!current) return null;
    const next = { ...current, ...patch, id: current.id, updatedAt: new Date().toISOString() };
    this.skills.set(id, next);
    return next;
  }

  async remove(id: string): Promise<boolean> {
    const col = this.col();
    if (col) {
      try { const r = await col.deleteOne({ id }); return (r?.deletedCount || 0) > 0; } catch { /* memory below */ }
    }
    return this.skills.delete(id);
  }
}

/** Keyword overlap matcher (shared with chat.ts for prompt injection). */
export function matchSkills(skills: AgentSkill[], message: string, limit = 3): AgentSkill[] {
  const text = String(message || '').toLowerCase();
  if (!text.trim()) return [];
  const scored = skills.map((skill) => {
    const haystack = `${skill.name} ${skill.triggerPattern}`.toLowerCase();
    const words = haystack.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    const hits = new Set(words.filter((w) => text.includes(w))).size;
    return { skill, hits };
  }).filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.skill.useCount - a.skill.useCount);
  return scored.slice(0, limit).map((entry) => entry.skill);
}

/** Deterministic skill extraction floor (no LLM): name, tools, triggers. */
export function distillSkillDeterministic(transcript: string): Omit<AgentSkill, 'id' | 'ownerId' | 'useCount' | 'createdAt' | 'updatedAt'> {
  const text = String(transcript || '').slice(0, 20_000);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const heading = lines.find((l) => l.startsWith('#'))?.replace(/^#+\s*/, '') || lines[0] || 'Untitled skill';
  const name = heading.slice(0, 120);
  const requiredTools = KNOWN_TOOLS.filter((tool) => text.includes(tool));
  const toolWords = requiredTools.map((t) => t.replace(/_/g, ' '));
  const triggerWords = [...new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 6))].slice(0, 12);
  const triggerPattern = [...toolWords, ...requiredTools, ...triggerWords].join(' ').slice(0, 300) || name.toLowerCase();
  const stepsMarkdown = lines.slice(0, 60).join('\n').slice(0, 6000);
  return {
    name,
    triggerPattern,
    stepsMarkdown,
    requiredTools,
    verificationRule: 'Verify the outcome in the browser sandbox (or run the workspace checks) before reporting success.',
    public: false,
  };
}

type SkillRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  skills?: MemoryAgentSkills;
};

function fail(res: Response, status: number, error: string, code = 'AGENT_SKILL_ERROR') {
  return res.status(status).json({ error, code, retryable: status >= 500 });
}

export function registerAgentSkillRoutes(app: Express, deps: SkillRouteDeps): MemoryAgentSkills {
  const repo = deps.skills || new MemoryAgentSkills((deps.store as any).getDatabase?.() ?? undefined);
  const { requireUser, param, now } = deps;
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const rateLimited = (key: string, perMinute: number): boolean => {
    const nowMs = Date.now();
    for (const [k, slot] of buckets) if (slot.resetAt <= nowMs) buckets.delete(k);
    const slot = buckets.get(key);
    if (!slot || slot.resetAt <= nowMs) { buckets.set(key, { count: 1, resetAt: nowMs + 60_000 }); return false; }
    slot.count += 1;
    return slot.count > perMinute;
  };

  app.get('/api/agent/skills', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const all = await repo.listVisible(user.id);
    const mineOnly = req.query.mine === '1';
    res.json({ items: mineOnly ? all.filter((s) => s.ownerId === user.id) : all });
  });

  app.post('/api/agent/skills', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    if (rateLimited(`skill-create:${user.id}`, 30)) return fail(res, 429, 'Too many skills — please slow down.', 'RATE_LIMITED');
    const body = (req.body || {}) as Record<string, unknown>;
    const name = String(body.name || '').trim().slice(0, 120);
    if (name.length < 3) return fail(res, 400, 'Give the skill a name (at least 3 characters).', 'BAD_NAME');
    const timestamp = now();
    const skill: AgentSkill = {
      id: randomUUID(),
      ownerId: user.id,
      name,
      triggerPattern: String(body.triggerPattern || '').slice(0, 300),
      stepsMarkdown: String(body.stepsMarkdown || '').slice(0, 6000),
      requiredTools: Array.isArray(body.requiredTools) ? body.requiredTools.map((t) => String(t).slice(0, 60)).slice(0, 12) : [],
      verificationRule: String(body.verificationRule || '').slice(0, 400),
      useCount: 0,
      public: body.public === true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    res.status(201).json(await repo.create(skill));
  });

  app.post('/api/agent/skills/distill', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    if (rateLimited(`skill-distill:${user.id}`, 10)) return fail(res, 429, 'Too many distillations — please slow down.', 'RATE_LIMITED');
    const transcript = String(req.body?.transcript || '');
    if (transcript.trim().length < 20) return fail(res, 400, 'Paste a fuller session transcript to distill a skill.', 'TRANSCRIPT_TOO_SHORT');
    const draft = distillSkillDeterministic(transcript);
    const timestamp = now();
    const skill: AgentSkill = {
      id: randomUUID(),
      ownerId: user.id,
      ...draft,
      useCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    res.status(201).json(await repo.create(skill));
  });

  app.patch('/api/agent/skills/:skillId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const skill = await repo.get(param(req.params.skillId));
    if (!skill || skill.ownerId !== user.id) return fail(res, 404, 'Skill not found.', 'NOT_FOUND');
    const body = (req.body || {}) as Record<string, unknown>;
    const patch: Partial<AgentSkill> = {};
    if (typeof body.name === 'string' && body.name.trim().length >= 3) patch.name = body.name.trim().slice(0, 120);
    if (typeof body.triggerPattern === 'string') patch.triggerPattern = body.triggerPattern.slice(0, 300);
    if (typeof body.stepsMarkdown === 'string') patch.stepsMarkdown = body.stepsMarkdown.slice(0, 6000);
    if (typeof body.verificationRule === 'string') patch.verificationRule = body.verificationRule.slice(0, 400);
    if (typeof body.public === 'boolean') patch.public = body.public;
    res.json(await repo.update(skill.id, patch));
  });

  app.post('/api/agent/skills/:skillId/use', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const skill = await repo.get(param(req.params.skillId));
    if (!skill || (skill.ownerId !== user.id && !skill.public)) return fail(res, 404, 'Skill not found.', 'NOT_FOUND');
    res.json(await repo.update(skill.id, { useCount: skill.useCount + 1 }));
  });

  app.delete('/api/agent/skills/:skillId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const skill = await repo.get(param(req.params.skillId));
    if (!skill || skill.ownerId !== user.id) return fail(res, 404, 'Skill not found.', 'NOT_FOUND');
    await repo.remove(skill.id);
    res.json({ ok: true });
  });

  return repo;
}
