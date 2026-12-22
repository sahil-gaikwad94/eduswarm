/**
 * Craft taxonomy: keyword -> canonical subject slug.
 *
 * Plain substring matching produces false positives ("Curl 2026 unwrapped
 * with graphs" is a CLI release, not vector calculus). Every rule therefore
 * uses strict word boundaries, optional co-occurrence (`requireAny`) and
 * negative-keyword (`excludeAny`) guards. Scores are only emitted once they
 * reach MATCH_THRESHOLD; below that we return null rather than inventing a
 * syllabus link.
 */

export type TermRule = {
  term: string;
  /** Canonical module/subject slug, e.g. `engineering-mathematics`. */
  subject: string;
  /** 1 = weak, 2 = strong, 3 = multi-word exact phrase. */
  weight: number;
  /** Co-occurrence guard: at least one of these must appear nearby. */
  requireAny?: string[];
  /** Negative-keyword kill switch. Stripped diacritics/lowercased. */
  excludeAny?: string[];
};

export const MATCH_THRESHOLD = 3;

export const TAXONOMY_RULES: TermRule[] = [
  // ---------------------------------------------------- engineering mathematics
  {
    term: 'curl',
    subject: 'engineering-mathematics',
    weight: 2,
    requireAny: ['vector', 'field', 'gradient', 'divergence', 'nabla', 'maxwell', 'stokes', 'calculus'],
    excludeAny: ['http', 'cli', 'libcurl', 'tls', 'request', 'header', 'api', 'release', 'unwrapped'],
  },
  {
    term: 'stokes theorem',
    subject: 'engineering-mathematics',
    weight: 3,
    requireAny: ['vector', 'surface', 'curl', 'field', 'flux'],
  },
  {
    term: 'divergence theorem',
    subject: 'engineering-mathematics',
    weight: 3,
    requireAny: ['vector', 'flux', 'surface', 'field'],
  },
  {
    term: 'laplace transform',
    subject: 'engineering-mathematics',
    weight: 3,
  },
  {
    term: 'eigenvalue',
    subject: 'engineering-mathematics',
    weight: 2,
    requireAny: ['matrix', 'linear algebra', 'determinant', 'eigenvector', 'characteristic'],
  },

  // ----------------------------------------------------- discrete mathematics
  {
    term: 'graph',
    subject: 'discrete-mathematics',
    weight: 2,
    requireAny: ['vertex', 'edge', 'bfs', 'dfs', 'dijkstra', 'dag', 'bipartite', 'shortest path', 'adjacency', 'spanning'],
    excludeAny: ['chart', 'plot', 'unwrapped', 'dashboard', 'svg', 'visualization', 'bar chart', 'line chart'],
  },
  {
    term: 'graph theory',
    subject: 'discrete-mathematics',
    weight: 3,
  },
  {
    term: 'bipartite matching',
    subject: 'discrete-mathematics',
    weight: 3,
  },
  {
    term: 'propositional logic',
    subject: 'discrete-mathematics',
    weight: 3,
  },
  {
    term: 'recurrence relation',
    subject: 'discrete-mathematics',
    weight: 3,
  },
  {
    term: 'combinatorics',
    subject: 'discrete-mathematics',
    weight: 2,
    requireAny: ['counting', 'permutation', 'combination', 'pigeonhole', 'generating function', 'probability'],
  },

  // --------------------------------------------------------- computer networks
  {
    term: 'tcp multiplexer',
    subject: 'computer-networks',
    weight: 3,
  },
  {
    term: 'congestion control',
    subject: 'computer-networks',
    weight: 3,
  },
  {
    term: 'congestion window',
    subject: 'computer-networks',
    weight: 3,
  },
  {
    term: 'three-way handshake',
    subject: 'computer-networks',
    weight: 3,
  },
  {
    term: 'subnetting',
    subject: 'computer-networks',
    weight: 2,
    requireAny: ['ipv4', 'ipv6', 'cidr', 'mask', 'routing', 'network'],
  },
  {
    term: 'bgp',
    subject: 'computer-networks',
    weight: 2,
    requireAny: ['routing', 'prefix', 'autonomous system', 'peer', 'internet'],
  },
  {
    term: 'dns resolution',
    subject: 'computer-networks',
    weight: 3,
  },

  // ------------------------------------------------------------- system design
  {
    term: 'rate limiter',
    subject: 'system-design',
    weight: 3,
  },
  {
    term: 'load balancer',
    subject: 'system-design',
    weight: 3,
  },
  {
    term: 'cache invalidation',
    subject: 'system-design',
    weight: 3,
  },
  {
    term: 'consistent hashing',
    subject: 'system-design',
    weight: 3,
  },
  {
    term: 'message queue',
    subject: 'system-design',
    weight: 3,
  },
  {
    term: 'backpressure',
    subject: 'system-design',
    weight: 2,
    requireAny: ['queue', 'stream', 'consumer', 'producer', 'throughput', 'design'],
  },
  {
    term: 'sql join',
    subject: 'databases',
    weight: 3,
  },
  {
    term: 'query plan',
    subject: 'databases',
    weight: 3,
  },
  {
    term: 'database index',
    subject: 'databases',
    weight: 3,
  },
  {
    term: 'mvcc',
    subject: 'databases',
    weight: 3,
  },
  {
    term: 'normalization',
    subject: 'databases',
    weight: 1,
    requireAny: ['database', 'table', 'schema', 'sql', 'foreign key', 'relational'],
  },

  // ---------------------------------------------------------- distributed systems
  {
    term: 'distributed consensus',
    subject: 'distributed-systems',
    weight: 3,
  },
  {
    term: 'raft consensus',
    subject: 'distributed-systems',
    weight: 3,
  },
  {
    term: 'paxos',
    subject: 'distributed-systems',
    weight: 3,
  },
  {
    term: 'vector clock',
    subject: 'distributed-systems',
    weight: 3,
  },
  {
    term: 'crdt',
    subject: 'distributed-systems',
    weight: 2,
    requireAny: ['replica', 'merge', 'conflict', 'distributed', 'convergence'],
  },

  // ------------------------------------------------------------- deep learning
  {
    term: 'attention mask',
    subject: 'deep-learning',
    weight: 3,
  },
  {
    term: 'self-attention',
    subject: 'deep-learning',
    weight: 3,
  },
  {
    term: 'backpropagation',
    subject: 'deep-learning',
    weight: 3,
  },
  {
    term: 'gradient descent',
    subject: 'deep-learning',
    weight: 3,
  },
  {
    term: 'transformer',
    subject: 'deep-learning',
    weight: 2,
    requireAny: ['attention', 'token', 'embedding', 'llm', 'language model', 'neural'],
    excludeAny: ['electrical', 'power grid', 'substation'],
  },
  {
    term: 'convolutional network',
    subject: 'deep-learning',
    weight: 3,
  },

  // -------------------------------------------------------------- algorithms
  {
    term: 'dynamic programming',
    subject: 'algorithms',
    weight: 3,
  },
  {
    term: 'dijkstra',
    subject: 'algorithms',
    weight: 2,
    requireAny: ['graph', 'shortest path', 'heap', 'edge', 'vertex', 'route'],
  },
  {
    term: 'red-black tree',
    subject: 'algorithms',
    weight: 3,
  },
  {
    term: 'binary search',
    subject: 'algorithms',
    weight: 3,
  },
  {
    term: 'amortized analysis',
    subject: 'algorithms',
    weight: 3,
  },

  // -------------------------------------------------------- operating systems
  {
    term: 'deadlock',
    subject: 'operating-systems',
    weight: 2,
    requireAny: ['process', 'thread', 'mutex', 'semaphore', 'lock', 'resource', 'scheduler'],
  },
  {
    term: 'virtual memory',
    subject: 'operating-systems',
    weight: 3,
  },
  {
    term: 'page table',
    subject: 'operating-systems',
    weight: 3,
  },
  {
    term: 'context switch',
    subject: 'operating-systems',
    weight: 3,
  },
  {
    term: 'file system',
    subject: 'operating-systems',
    weight: 2,
    requireAny: ['inode', 'journal', 'ext4', 'kernel', 'block', 'mount', 'disk'],
  },

  // ----------------------------------------------------- computer architecture
  {
    term: 'cache coherence',
    subject: 'computer-architecture',
    weight: 3,
  },
  {
    term: 'instruction pipeline',
    subject: 'computer-architecture',
    weight: 3,
  },
  {
    term: 'branch predictor',
    subject: 'computer-architecture',
    weight: 3,
  },
  {
    term: 'out-of-order execution',
    subject: 'computer-architecture',
    weight: 3,
  },

  // ------------------------------------------------------------ compilers
  {
    term: 'abstract syntax tree',
    subject: 'compiler-design',
    weight: 3,
  },
  {
    term: 'register allocation',
    subject: 'compiler-design',
    weight: 3,
  },
  {
    term: 'ssa form',
    subject: 'compiler-design',
    weight: 3,
  },
  {
    term: 'lexer',
    subject: 'compiler-design',
    weight: 2,
    requireAny: ['parser', 'token', 'grammar', 'compiler', 'ast'],
  },

  // ---------------------------------------------------------------- security
  {
    term: 'oauth',
    subject: 'security',
    weight: 2,
    requireAny: ['token', 'pkce', 'authorization', 'authentication', 'login', 'security'],
  },
  {
    term: 'prompt injection',
    subject: 'security',
    weight: 3,
  },
  {
    term: 'buffer overflow',
    subject: 'security',
    weight: 3,
  },
  {
    term: 'zero-day',
    subject: 'security',
    weight: 2,
    requireAny: ['vulnerability', 'exploit', 'cve', 'patch', 'security'],
  },

  // --------------------------------------------------------------- web / apps
  {
    term: 'service worker',
    subject: 'web-development',
    weight: 3,
  },
  {
    term: 'web components',
    subject: 'web-development',
    weight: 3,
  },
  {
    term: 'react hooks',
    subject: 'web-development',
    weight: 3,
  },
];

const NORMALIZE_RE = /[\u0300-\u036f]/g;
const TERM_PATTERN_CACHE = new Map<string, RegExp>();

function normalizeField(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(NORMALIZE_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Strict word-boundary pattern for a term; cached because rules run on every feed row. */
export function termPattern(term: string): RegExp {
  const normalized = normalizeField(term);
  let pattern = TERM_PATTERN_CACHE.get(normalized);
  if (!pattern) {
    pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(normalized)}(?=$|[^a-z0-9])`, 'i');
    TERM_PATTERN_CACHE.set(normalized, pattern);
  }
  return pattern;
}

function hasTerm(text: string, term: string): boolean {
  if (!text || !term) return false;
  const pattern = termPattern(term);
  pattern.lastIndex = 0;
  return pattern.test(text);
}

export type TaxonomyInput = {
  title?: string | null;
  tags?: string[] | null;
  summary?: string | null;
};

export type TaxonomyMatch = {
  subject: string;
  score: number;
};

type ScoredFields = {
  title: string;
  tags: string;
  summary: string;
  combined: string;
};

function prepare(input: TaxonomyInput): ScoredFields {
  const title = normalizeField(input.title);
  const tags = Array.isArray(input.tags) ? normalizeField(input.tags.join(' ')) : '';
  const summary = normalizeField(input.summary);
  return { title, tags, summary, combined: `${title} ${tags} ${summary}` };
}

/**
 * Score all taxonomy rules for one feed item. Field multipliers:
 * title x3, tags x2, summary x1; the highest matching rule per subject wins.
 */
export function scoreTaxonomy(input: TaxonomyInput): TaxonomyMatch | null {
  const fields = prepare(input);
  if (!fields.combined) return null;
  const scores = new Map<string, number>();
  for (const rule of TAXONOMY_RULES) {
    if (!hasTerm(fields.combined, rule.term)) continue;
    if (rule.requireAny?.length && !rule.requireAny.some((term) => hasTerm(fields.combined, term))) continue;
    if (rule.excludeAny?.length && rule.excludeAny.some((term) => hasTerm(fields.combined, term))) continue;
    let score = 0;
    if (hasTerm(fields.title, rule.term)) score += rule.weight * 3;
    if (hasTerm(fields.tags, rule.term)) score += rule.weight * 2;
    if (hasTerm(fields.summary, rule.term)) score += rule.weight * 1;
    if (score <= 0) score = rule.weight;
    const prev = scores.get(rule.subject) || 0;
    if (score > prev) scores.set(rule.subject, score);
  }
  let best: TaxonomyMatch | null = null;
  for (const [subject, score] of scores) {
    if (score < MATCH_THRESHOLD) continue;
    if (!best || score > best.score) best = { subject, score };
  }
  return best;
}

/** Canonical subject slug, or null when no rule clears the threshold. */
export function matchSubject(input: TaxonomyInput): string | null {
  return scoreTaxonomy(input)?.subject ?? null;
}
