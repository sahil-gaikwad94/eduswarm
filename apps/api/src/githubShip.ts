/**
 * Proof-of-work shipping to GitHub (Phase 3): replays the learner's real
 * `build_commits` chain via the Git Data API (blobs → trees → commits →
 * refs, parent-linked), with an auto-generated portfolio README. The OAuth
 * token is ephemeral — supplied per-request in the `x-github-token` header
 * and never persisted.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { StoredUser } from './store.js';

export interface ShipCommitLike {
  sha: string;
  message: string;
  filesSnapshot?: Record<string, string>;
  milestoneIndex?: number;
  createdAt?: string;
}

export interface ShipProjectLike {
  id: string;
  title: string;
  pitch?: string;
  runtime?: string;
  workingFiles?: Record<string, string>;
}

export function buildPortfolioReadme(project: ShipProjectLike, commits: ShipCommitLike[]): string {
  const lines = [
    `# ${project.title}`,
    '',
    project.pitch || 'Built milestone-by-milestone in EduSwarm Build Studio.',
    '',
    `- Runtime: ${project.runtime || 'typescript'}`,
    `- Verified commits: ${commits.length}`,
    '',
    '## Commit history',
    '',
    ...commits.map((c) => `- \`${c.sha}\` ${c.message}`),
    '',
    'Shipped from EduSwarm — every commit above is a real, test-gated milestone.',
    '',
  ];
  return lines.join('\n');
}

export interface CommitChainStep {
  message: string;
  files: Record<string, string>;
  parentSha: string | null;
}

export function buildCommitChain(project: ShipProjectLike, commits: ShipCommitLike[]): CommitChainStep[] {
  // Commits arrive oldest-first from the repository; sort defensively by
  // createdAt when stamps are present so the chain can never invert.
  const ordered = [...commits].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  return ordered.map((commit, index) => {
    const files = { ...(commit.filesSnapshot || {}) };
    if (index === ordered.length - 1) {
      // The final tree reflects the latest working files.
      Object.assign(files, project.workingFiles || {});
    }
    files['README.md'] = buildPortfolioReadme(project, ordered);
    return {
      message: commit.message,
      files,
      parentSha: index === 0 ? null : commits[index - 1].sha,
    };
  });
}

type FetchLike = (input: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export interface ShipResult {
  repoUrl: string;
  commitShas: string[];
  repoCreated: boolean;
}

export async function shipProjectToGithub(input: {
  token: string;
  fetchImpl?: FetchLike;
  project: ShipProjectLike;
  commits: ShipCommitLike[];
  repoName?: string;
}): Promise<ShipResult> {
  const fetchImpl = (input.fetchImpl || fetch) as FetchLike;
  const api = 'https://api.github.com';
  const headers = {
    authorization: `Bearer ${input.token}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'content-type': 'application/json',
  };
  const repoName = (input.repoName || input.project.title.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'eduswarm-build').slice(0, 100);
  const meRes = await fetchImpl(`${api}/user`, { headers });
  if (!meRes.ok) throw new Error('GitHub rejected the token — connect GitHub again and retry.');
  const me = (await meRes.json()) as { login?: string };
  const owner = String(me.login || '');
  if (!owner) throw new Error('GitHub user lookup failed.');

  let repoCreated = false;
  const createRes = await fetchImpl(`${api}/user/repos`, {
    method: 'POST', headers,
    body: JSON.stringify({ name: repoName, private: false, description: (input.project.pitch || '').slice(0, 350) || undefined }),
  });
  let fullName = `${owner}/${repoName}`;
  if (createRes.ok) {
    repoCreated = true;
    const repo = (await createRes.json()) as { full_name?: string };
    if (repo.full_name) fullName = repo.full_name;
  } else if (createRes.status === 422) {
    const repoRes = await fetchImpl(`${api}/repos/${fullName}`, { headers });
    if (!repoRes.ok) throw new Error(`Repository ${fullName} could not be opened.`);
  } else {
    throw new Error(`GitHub repository creation failed (${createRes.status}).`);
  }

  const chain = buildCommitChain(input.project, input.commits);
  const commitShas: string[] = [];
  let parentSha: string | null = null;
  let parentTreeSha: string | undefined;
  for (const step of chain) {
    const entries: Array<{ path: string; mode: string; type: string; sha: string }> = [];
    for (const [path, content] of Object.entries(step.files)) {
      const blobRes = await fetchImpl(`${api}/repos/${fullName}/git/blobs`, {
        method: 'POST', headers,
        body: JSON.stringify({ content, encoding: 'utf-8' }),
      });
      if (!blobRes.ok) throw new Error('GitHub blob creation failed.');
      const blob = (await blobRes.json()) as { sha: string };
      entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const treeRes = await fetchImpl(`${api}/repos/${fullName}/git/trees`, {
      method: 'POST', headers,
      body: JSON.stringify({ tree: entries, ...(parentTreeSha ? { base_tree: parentTreeSha } : {}) }),
    });
    if (!treeRes.ok) throw new Error('GitHub tree creation failed.');
    const tree = (await treeRes.json()) as { sha: string };
    const commitRes = await fetchImpl(`${api}/repos/${fullName}/git/commits`, {
      method: 'POST', headers,
      body: JSON.stringify({ message: step.message, tree: tree.sha, parents: parentSha ? [parentSha] : [] }),
    });
    if (!commitRes.ok) throw new Error('GitHub commit creation failed.');
    const commit = (await commitRes.json()) as { sha: string };
    commitShas.push(commit.sha);
    parentSha = commit.sha;
    parentTreeSha = tree.sha;
  }
  if (parentSha) {
    const refRes = await fetchImpl(`${api}/repos/${fullName}/git/refs`, {
      method: 'POST', headers,
      body: JSON.stringify({ ref: 'refs/heads/main', sha: parentSha }),
    });
    if (!refRes.ok) {
      const patchRes = await fetchImpl(`${api}/repos/${fullName}/git/refs/heads/main`, {
        method: 'PATCH', headers,
        body: JSON.stringify({ sha: parentSha, force: true }),
      });
      if (!patchRes.ok) throw new Error('GitHub ref creation failed.');
    }
  }
  return { repoUrl: `https://github.com/${fullName}`, commitShas, repoCreated };
}

type GithubShipDeps = {
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  getProject: (userId: string, projectId: string) => Promise<{ project: ShipProjectLike; commits: ShipCommitLike[] } | null>;
  fetchImpl?: FetchLike;
  githubClientId?: string;
  githubClientSecret?: string;
};

export function registerGithubShipRoutes(app: Express, deps: GithubShipDeps): void {
  const oauthStates = new Map<string, number>();

  app.post('/api/builds/projects/:id/ship/github', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    const token = String(req.headers['x-github-token'] || (req.body as any)?.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Connect GitHub first, then ship.', code: 'GITHUB_TOKEN_REQUIRED' });
    const found = await deps.getProject(user.id, deps.param(req.params.id));
    if (!found) return res.status(404).json({ error: 'Build not found.', code: 'NOT_FOUND' });
    try {
      const result = await shipProjectToGithub({
        token,
        fetchImpl: deps.fetchImpl,
        project: found.project,
        commits: found.commits,
        repoName: typeof (req.body as any)?.repoName === 'string' ? (req.body as any).repoName : undefined,
      });
      res.json({ ok: true, ...result });
    } catch (error) {
      res.status(502).json({ error: (error as Error)?.message || 'GitHub shipping failed.', code: 'GITHUB_SHIP_FAILED', retryable: true });
    }
  });

  app.get('/api/auth/github/start', async (req: Request, res: Response) => {
    const clientId = deps.githubClientId || process.env.GITHUB_CLIENT_ID || '';
    if (!clientId) return res.status(503).json({ error: 'GitHub sign-in is not configured.', code: 'GITHUB_NOT_CONFIGURED' });
    const state = randomUUID();
    oauthStates.set(state, Date.now());
    const url = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(clientId)}&scope=${encodeURIComponent('public_repo')}&state=${encodeURIComponent(state)}`;
    if (req.query.json === '1') return res.json({ url });
    res.redirect(url);
  });

  app.get('/api/auth/github/callback', async (req: Request, res: Response) => {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const created = oauthStates.get(state);
    oauthStates.delete(state);
    if (!code || !created || Date.now() - created > 10 * 60_000) {
      return res.status(400).json({ error: 'GitHub sign-in expired — start again.', code: 'GITHUB_STATE_INVALID' });
    }
    const secret = deps.githubClientSecret || process.env.GITHUB_CLIENT_SECRET || '';
    const clientId = deps.githubClientId || process.env.GITHUB_CLIENT_ID || '';
    if (!secret || !clientId) return res.status(503).json({ error: 'GitHub sign-in is not configured.', code: 'GITHUB_NOT_CONFIGURED' });
    const fetchImpl = (deps.fetchImpl || fetch) as FetchLike;
    try {
      const tokenRes = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, client_secret: secret, code }),
      });
      const payload = (await tokenRes.json()) as { access_token?: string; error?: string };
      if (!payload.access_token) return res.status(502).json({ error: 'GitHub did not return a token.', code: 'GITHUB_TOKEN_FAILED', retryable: true });
      // Ephemeral by design: returned once to the browser, never persisted.
      res.json({ token: payload.access_token });
    } catch {
      res.status(502).json({ error: 'GitHub token exchange failed.', code: 'GITHUB_TOKEN_FAILED', retryable: true });
    }
  });
}
