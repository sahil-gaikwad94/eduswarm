/**
 * Agent Spaces (Phase 3): companion-generated interactive Spaces — widget
 * boards composed from the native lab catalog, or live simulators authored
 * as sandboxed {html, css, js} code. Distinct from Learning Spaces
 * (Part III missions containers): these are the pinnable artifacts a chat
 * turn produces and iterates v1 → v2 → v3.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';

export type AgentSpaceKind = 'widget_board' | 'live_simulator';

export interface AgentWidgetBlock {
  id: string;
  kind: string;
  title?: string;
  config?: Record<string, unknown>;
}

export interface AgentSimulatorCode {
  html: string;
  css: string;
  js: string;
  version: number;
}

export interface AgentSpace {
  id: string;
  ownerId: string;
  title: string;
  icon?: string;
  pinned: boolean;
  kind: AgentSpaceKind;
  widgetBlocks?: AgentWidgetBlock[];
  simulatorCode?: AgentSimulatorCode;
  sourceSessionId?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

const MAX_HTML = 60_000;
const MAX_CSS = 20_000;
const MAX_JS = 40_000;

function fail(res: Response, status: number, error: string, code = 'AGENT_SPACE_ERROR') {
  return res.status(status).json({ error, code, retryable: status >= 500 });
}

function cleanWidgetBlocks(raw: unknown): AgentWidgetBlock[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 24) return null;
  const out: AgentWidgetBlock[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null;
    const rec = entry as Record<string, unknown>;
    const kind = String(rec.kind || '');
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(kind)) return null;
    out.push({
      id: typeof rec.id === 'string' && rec.id ? rec.id.slice(0, 80) : randomUUID(),
      kind,
      ...(typeof rec.title === 'string' && rec.title ? { title: rec.title.slice(0, 120) } : {}),
      ...(rec.config && typeof rec.config === 'object' && !Array.isArray(rec.config) ? { config: rec.config as Record<string, unknown> } : {}),
    });
  }
  return out;
}

function cleanSimulatorCode(raw: unknown, previousVersion = 0): AgentSimulatorCode | null | 'invalid' {
  if (raw === undefined || raw === null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'invalid';
  const rec = raw as Record<string, unknown>;
  const html = String(rec.html || '');
  const css = String(rec.css || '');
  const js = String(rec.js || '');
  if (html.length > MAX_HTML || css.length > MAX_CSS || js.length > MAX_JS) return 'invalid';
  // External network references are refused at the door; the frame CSP is
  // the second line of defence.
  const combined = `${html}\n${css}\n${js}`;
  if (/https?:\/\//i.test(combined) || /<script[^>]+src\s*=/i.test(html) || /@import\s+url\s*\(/i.test(css)) return 'invalid';
  return { html, css, js, version: previousVersion + 1 };
}

export class MemoryAgentSpaces {
  private spaces = new Map<string, AgentSpace>();
  private db: any | null = null;

  constructor(db?: unknown) {
    this.db = db || null;
  }

  private col(): any | null {
    try { return this.db?.collection ? this.db.collection('agent_spaces') : null; } catch { return null; }
  }

  async list(ownerId: string): Promise<AgentSpace[]> {
    const col = this.col();
    if (col) {
      try {
        const rows = await col.find({ ownerId }, { projection: { _id: 0 } }).sort({ pinned: -1, updatedAt: -1 }).toArray();
        return rows as AgentSpace[];
      } catch { /* fall through to memory */ }
    }
    return [...this.spaces.values()]
      .filter((s) => s.ownerId === ownerId)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<AgentSpace | null> {
    const col = this.col();
    if (col) {
      try { return (await col.findOne({ id }, { projection: { _id: 0 } })) as AgentSpace | null; } catch { /* memory below */ }
    }
    return this.spaces.get(id) || null;
  }

  async create(space: AgentSpace): Promise<AgentSpace> {
    const col = this.col();
    if (col) {
      try { await col.insertOne({ ...space }); return space; } catch { /* memory below */ }
    }
    this.spaces.set(space.id, space);
    return space;
  }

  async update(id: string, patch: Partial<AgentSpace>): Promise<AgentSpace | null> {
    const col = this.col();
    if (col) {
      try {
        const current = (await col.findOne({ id }, { projection: { _id: 0 } })) as AgentSpace | null;
        if (!current) return null;
        const next = { ...current, ...patch, id: current.id, updatedAt: new Date().toISOString() };
        await col.updateOne({ id }, { $set: Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) });
        return next;
      } catch { /* memory below */ }
    }
    const current = this.spaces.get(id);
    if (!current) return null;
    const next = { ...current, ...patch, id: current.id, updatedAt: new Date().toISOString() };
    this.spaces.set(id, next);
    return next;
  }

  async remove(id: string): Promise<boolean> {
    const col = this.col();
    if (col) {
      try { const r = await col.deleteOne({ id }); return (r?.deletedCount || 0) > 0; } catch { /* memory below */ }
    }
    return this.spaces.delete(id);
  }
}

type SpaceRouteDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now: () => string;
  spaces?: MemoryAgentSpaces;
};

export function registerAgentSpaceRoutes(app: Express, deps: SpaceRouteDeps): MemoryAgentSpaces {
  const repo = deps.spaces || new MemoryAgentSpaces((deps.store as any).getDatabase?.() ?? undefined);
  const { requireUser, param, now } = deps;

  app.get('/api/agent/spaces', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    res.json({ items: await repo.list(user.id) });
  });

  app.post('/api/agent/spaces', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (req.body || {}) as Record<string, unknown>;
    const title = String(body.title || '').trim().slice(0, 160);
    if (title.length < 3) return fail(res, 400, 'Give the Space a title (at least 3 characters).', 'BAD_TITLE');
    const kind: AgentSpaceKind = body.kind === 'live_simulator' ? 'live_simulator' : 'widget_board';
    const widgetBlocks = cleanWidgetBlocks(body.widgetBlocks);
    if (widgetBlocks === null) return fail(res, 400, 'Widget blocks are invalid.', 'BAD_WIDGETS');
    const simulatorCode = cleanSimulatorCode(body.simulatorCode, 0);
    if (simulatorCode === 'invalid') return fail(res, 400, 'Simulator code is too large or references external resources.', 'BAD_SIMULATOR_CODE');
    const timestamp = now();
    const space: AgentSpace = {
      id: randomUUID(),
      ownerId: user.id,
      title,
      ...(typeof body.icon === 'string' && body.icon ? { icon: body.icon.slice(0, 40) } : {}),
      pinned: body.pinned === true,
      kind,
      ...(widgetBlocks.length ? { widgetBlocks } : {}),
      ...(simulatorCode ? { simulatorCode } : {}),
      ...(typeof body.sourceSessionId === 'string' && body.sourceSessionId ? { sourceSessionId: body.sourceSessionId.slice(0, 120) } : {}),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    res.status(201).json(await repo.create(space));
  });

  app.get('/api/agent/spaces/:spaceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const space = await repo.get(param(req.params.spaceId));
    if (!space || space.ownerId !== user.id) return fail(res, 404, 'Space not found.', 'NOT_FOUND');
    res.json(space);
  });

  app.patch('/api/agent/spaces/:spaceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const space = await repo.get(param(req.params.spaceId));
    if (!space || space.ownerId !== user.id) return fail(res, 404, 'Space not found.', 'NOT_FOUND');
    const body = (req.body || {}) as Record<string, unknown>;
    const patch: Partial<AgentSpace> = {};
    if (typeof body.title === 'string' && body.title.trim().length >= 3) patch.title = body.title.trim().slice(0, 160);
    if (typeof body.icon === 'string') patch.icon = body.icon.slice(0, 40);
    if (typeof body.pinned === 'boolean') patch.pinned = body.pinned;
    if (body.kind === 'widget_board' || body.kind === 'live_simulator') patch.kind = body.kind;
    if (body.widgetBlocks !== undefined) {
      const blocks = cleanWidgetBlocks(body.widgetBlocks);
      if (blocks === null) return fail(res, 400, 'Widget blocks are invalid.', 'BAD_WIDGETS');
      patch.widgetBlocks = blocks;
    }
    if (body.simulatorCode !== undefined) {
      const code = cleanSimulatorCode(body.simulatorCode, space.simulatorCode?.version || 0);
      if (code === 'invalid') return fail(res, 400, 'Simulator code is too large or references external resources.', 'BAD_SIMULATOR_CODE');
      patch.simulatorCode = code ?? undefined;
      patch.version = space.version + 1;
    }
    const updated = await repo.update(space.id, patch);
    res.json(updated);
  });

  app.delete('/api/agent/spaces/:spaceId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const space = await repo.get(param(req.params.spaceId));
    if (!space || space.ownerId !== user.id) return fail(res, 404, 'Space not found.', 'NOT_FOUND');
    await repo.remove(space.id);
    res.json({ ok: true });
  });

  return repo;
}
