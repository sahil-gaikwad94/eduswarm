/**
 * Craft Read model: one card shape over the three Read streams.
 *
 * The API speaks in feed items, job items and Field Notes; the editorial UI
 * wants one card. Classification is derived from the payload itself
 * (source kind, tags, title/summary language) rather than a hard-coded list of
 * companies or topics, so a new source or world flows through untouched.
 */
import type { Topic } from '../../../lib/api';

export type CraftKind = 'blog' | 'case_study' | 'release' | 'job' | 'field_note';

export type CraftCard = {
  id: string;
  kind: CraftKind;
  title: string;
  summary: string;
  insights: string[];
  content: string;
  tags: string[];
  sourceName?: string;
  sourceKind?: string;
  url?: string;
  domain?: string;
  author?: string;
  publishedAt?: string;
  fetchedAt?: string;
  saved: boolean;
  /** Canonical subject slug from the backend taxonomy (null = no link). */
  matchedSubject?: string;
  score?: number;
  rank?: number;
  /** Optional preview media the API may attach later (image/thumbnail fields). */
  previewMedia?: string[];
  // Jobs
  company?: string;
  location?: string;
  remote?: boolean;
  workplaceType?: string;
  employmentType?: string;
  seniority?: string;
  salary?: string;
  // Field Notes / user articles
  sections?: Array<{ heading: string; body: string }>;
  evidence?: Array<{ title: string; url: string }>;
  status?: string;
  error?: string;
  goal?: string;
  periodKey?: string;
  depth?: string;
  readingMinutes?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type CraftFilterId = 'all' | 'field_notes' | 'case_studies' | 'blogs' | 'jobs' | 'saved';

/** The chip rail. Labels are the only fixed taxonomy here: which card lands in
 *  each chip is decided per item by `classify`. */
export const CRAFT_FILTERS: Array<{ id: CraftFilterId; label: string; guestBlocked?: boolean }> = [
  { id: 'all', label: 'All' },
  { id: 'field_notes', label: 'Field Notes', guestBlocked: true },
  { id: 'case_studies', label: 'Case Studies' },
  { id: 'blogs', label: 'Blogs & Releases' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'saved', label: 'Saved', guestBlocked: true },
];

/* ------------------------------------------------------------ raw payloads */

export type RawFeedItem = {
  id: string; title: string; url?: string; canonicalUrl?: string; sourceId?: string; sourceName?: string;
  sourceKind?: string; summary?: string; insights?: string[]; content?: string; tags?: string[];
  domain?: string; publishedAt?: string; fetchedAt?: string; score?: number; saved?: boolean;
  rank?: number; author?: string; language?: string; matchedSubject?: string | null; readingMinutes?: number;
  image?: string; thumbnail?: string; ogImage?: string; previewMedia?: string[];
};

export type RawJobItem = {
  id: string; title: string; url?: string; canonicalUrl?: string; companyId?: string; company?: string;
  source?: string; sourceName?: string; location?: string; remote?: boolean; workplaceType?: string; employmentType?: string;
  seniority?: string; description?: string; tags?: string[]; publishedAt?: string; fetchedAt?: string;
  saved?: boolean; salary?: string;
};

export type RawArticle = {
  id: string; goal?: string; periodKey?: string; title: string; subtitle?: string; summary?: string;
  depth?: string; readingMinutes?: number; topics?: string[]; sections?: Array<{ heading: string; body: string }>;
  evidence?: Array<{ title: string; url: string }>; status?: string; error?: string; saved?: boolean;
  createdAt?: string; updatedAt?: string;
};

export type RawSavedItem = (RawFeedItem | RawJobItem | RawArticle) & { kind?: string };

/* -------------------------------------------------------------- heuristics */

const CASE_STUDY_LANGUAGE = /\b(case study|post-?mortem|retrospective|incident|outage|war story|lessons learned|how we (built|scaled|migrated|cut|reduced)|scaling to|migration)\b/i;
const RELEASE_LANGUAGE = /\b(release|changelog|what'?s new|announc(ing|ement)|launch(ing|ed)?|now available|introducing|shipping|version \d|v\d+\.\d+)\b/i;
const CASE_STUDY_TAGS = new Set(['case-study', 'case_study', 'postmortem', 'post-mortem', 'incident', 'retrospective', 'systems-design']);
const RELEASE_TAGS = new Set(['release', 'releases', 'changelog', 'announcement', 'announcing', 'launch']);

function tagSet(tags?: string[]): Set<string> {
  return new Set((tags || []).map((tag) => String(tag).toLowerCase().trim()).filter(Boolean));
}

function articleKind(sourceKind: string | undefined, tags: string[], text: string): CraftKind {
  const lowerTags = tagSet(tags);
  if ([...lowerTags].some((tag) => CASE_STUDY_TAGS.has(tag)) || CASE_STUDY_LANGUAGE.test(text)) return 'case_study';
  // Repositories and paper feeds are source material, not announcements:
  // a repo description that says "announcing" is still a repo.
  if (sourceKind === 'github' || sourceKind === 'arxiv' || sourceKind === 'hf') return 'blog';
  if ([...lowerTags].some((tag) => RELEASE_TAGS.has(tag)) || RELEASE_LANGUAGE.test(text)) return 'release';
  return 'blog';
}

export function feedCard(item: RawFeedItem): CraftCard {
  const text = `${item.title || ''} ${item.summary || ''}`;
  const previewMedia = [item.image, item.thumbnail, item.ogImage, ...(Array.isArray(item.previewMedia) ? item.previewMedia : [])]
    .filter((src): src is string => typeof src === 'string' && /^https?:\/\//i.test(src))
    .slice(0, 6);
  return {
    id: item.id,
    kind: articleKind(item.sourceKind, item.tags || [], text),
    title: item.title || 'Untitled',
    summary: item.summary || '',
    insights: Array.isArray(item.insights) ? item.insights : [],
    content: item.content || '',
    tags: Array.isArray(item.tags) ? item.tags : [],
    sourceName: item.sourceName,
    sourceKind: item.sourceKind,
    url: item.url || item.canonicalUrl,
    domain: item.domain,
    author: item.author,
    matchedSubject: item.matchedSubject || undefined,
    readingMinutes: typeof item.readingMinutes === 'number' ? item.readingMinutes : undefined,
    publishedAt: item.publishedAt,
    fetchedAt: item.fetchedAt,
    saved: Boolean(item.saved),
    score: item.score,
    rank: item.rank,
    ...(previewMedia.length ? { previewMedia } : {}),
  };
}

export function jobCard(item: RawJobItem): CraftCard {
  return {
    id: item.id,
    kind: 'job',
    title: item.title || 'Open role',
    summary: item.description || '',
    insights: [],
    content: item.description || '',
    tags: Array.isArray(item.tags) ? item.tags : [],
    sourceName: item.sourceName || item.company || item.source,
    sourceKind: 'job',
    url: item.url || item.canonicalUrl,
    domain: undefined,
    publishedAt: item.publishedAt,
    fetchedAt: item.fetchedAt,
    saved: Boolean(item.saved),
    company: item.company,
    location: item.location,
    remote: Boolean(item.remote),
    workplaceType: item.workplaceType,
    employmentType: item.employmentType,
    seniority: item.seniority,
    salary: item.salary,
  };
}

export function articleCard(item: RawArticle): CraftCard {
  return {
    id: item.id,
    kind: 'field_note',
    title: item.title || 'Field Note',
    summary: item.summary || '',
    insights: [],
    content: '',
    tags: Array.isArray(item.topics) ? item.topics : [],
    sourceName: 'Field Notes',
    sourceKind: 'field_note',
    sections: Array.isArray(item.sections) ? item.sections : [],
    evidence: Array.isArray(item.evidence) ? item.evidence : [],
    status: item.status,
    error: item.error,
    goal: item.goal,
    periodKey: item.periodKey,
    depth: item.depth,
    readingMinutes: item.readingMinutes,
    publishedAt: item.createdAt,
    fetchedAt: item.updatedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    saved: Boolean(item.saved),
  };
}

/** `/saved` rows carry their own `kind`; fall back to shape sniffing. */
export function savedCard(item: RawSavedItem): CraftCard {
  if (item.kind === 'job') return { ...jobCard(item as RawJobItem), saved: true };
  if (item.kind === 'field_note') return { ...articleCard(item as RawArticle), saved: true };
  return { ...feedCard(item as RawFeedItem), saved: true };
}

export function kindLabel(kind: CraftKind): string {
  switch (kind) {
    case 'case_study': return 'Case study';
    case 'release': return 'Release';
    case 'job': return 'Job';
    case 'field_note': return 'Field Note';
    default: return 'Reading';
  }
}

/* --------------------------------------------------------------- editorial */

/** One honest "why this is here" line. Only claims what the payload shows. */
export function whyForYou(card: CraftCard, ctx: { universeTitle: string; topics: Topic[] }): string | undefined {
  if (card.saved) return 'Saved for later';
  if (card.kind === 'job') {
    if (card.remote) return 'Remote role';
    if (card.location) return card.location;
    return card.company ? `${card.company} is hiring` : undefined;
  }
  if (card.kind === 'field_note') return `Written for your ${ctx.universeTitle} path`;
  const haystack = `${card.title} ${card.summary} ${card.tags.join(' ')}`.toLowerCase();
  const words = new Set<string>();
  for (const topic of ctx.topics) {
    for (const part of `${topic.title} ${topic.module}`.toLowerCase().split(/[^a-z0-9+#.]+/)) {
      if (part.length >= 4) words.add(part);
    }
    if (words.size > 160) break;
  }
  let best: { label: string; hits: number } | null = null;
  for (const topic of ctx.topics) {
    const topicWords = `${topic.title} ${topic.module}`.toLowerCase().split(/[^a-z0-9+#.]+/).filter((word) => word.length >= 4);
    const hits = topicWords.filter((word) => haystack.includes(word)).length;
    const label = topic.module || topic.title;
    if (hits >= 2 && (!best || hits > best.hits)) best = { label, hits };
  }
  if (best) return `Matches ${best.label}`;
  if (card.publishedAt && Date.now() - Date.parse(card.publishedAt) < 86_400_000) return 'Fresh today';
  return undefined;
}

/** How buildable a piece of reading looks, 0..1. A heuristic, clearly labelled:
 *  the Build studio opens only for cards that clear the bar. */
export function buildableScore(card: CraftCard): number {
  if (card.kind === 'job') return 0;
  const tags = tagSet(card.tags);
  const text = `${card.title} ${card.summary} ${card.tags.join(' ')}`.toLowerCase();
  let score = card.kind === 'field_note' ? 0.6 : 0.3;
  if (['tutorial', 'guide', 'howto', 'how-to', 'github', 'open-source', 'project', 'implementation', 'walkthrough'].some((tag) => tags.has(tag))) score += 0.2;
  else if (/\b(tutorial|guide|implement|from scratch|build|walkthrough|source code)\b/.test(text)) score += 0.15;
  if (['systems', 'backend', 'database', 'compiler', 'distributed', 'algorithms', 'architecture', 'networking'].some((tag) => tags.has(tag))) score += 0.15;
  if (card.kind === 'case_study') score += 0.1;
  if (card.insights.length >= 3) score += 0.1;
  if (card.content.length > 900) score += 0.1;
  if (card.sections && card.sections.length >= 2) score += 0.15;
  return Math.min(1, Math.round(score * 100) / 100);
}

export const BUILDABLE_THRESHOLD = 0.7;

/** Buckets keep a long edition readable without a date picker. */
export type CraftBucket = 'Today' | 'Yesterday' | 'This week' | 'Earlier';
const BUCKET_ORDER: CraftBucket[] = ['Today', 'Yesterday', 'This week', 'Earlier'];

export function bucketFor(iso: string | undefined, now = new Date()): CraftBucket {
  if (!iso) return 'Earlier';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ms = date.getTime();
  if (ms >= startOfToday) return 'Today';
  if (ms >= startOfToday - 86_400_000) return 'Yesterday';
  if (ms >= startOfToday - 7 * 86_400_000) return 'This week';
  return 'Earlier';
}

export function groupByBucket(cards: CraftCard[], now = new Date()): Array<{ bucket: CraftBucket; items: CraftCard[] }> {
  const groups = new Map<CraftBucket, CraftCard[]>();
  for (const card of cards) {
    const key = bucketFor(card.publishedAt || card.fetchedAt || card.createdAt, now);
    const list = groups.get(key);
    if (list) list.push(card);
    else groups.set(key, [card]);
  }
  return BUCKET_ORDER.filter((bucket) => groups.has(bucket)).map((bucket) => ({ bucket, items: groups.get(bucket) || [] }));
}

export function sortCards(cards: CraftCard[]): CraftCard[] {
  const time = (card: CraftCard) => {
    const value = Date.parse(card.publishedAt || card.fetchedAt || card.createdAt || '');
    return Number.isFinite(value) ? value : 0;
  };
  return [...cards].sort((a, b) => time(b) - time(a));
}

export function matchesFilter(card: CraftCard, filter: CraftFilterId): boolean {
  switch (filter) {
    case 'field_notes': return card.kind === 'field_note';
    case 'case_studies': return card.kind === 'case_study';
    case 'blogs': return card.kind === 'blog' || card.kind === 'release';
    case 'jobs': return card.kind === 'job';
    case 'saved': return card.saved;
    default: return true;
  }
}

/** Fenced code the article itself carries, runnable in the Web Worker sandbox.
 *  Language comes from the fence info string; unknown fences are dropped. */
export function extractCodeBlocks(card: CraftCard): Array<{ language: string; code: string }> {
  const text = [card.content, ...(card.sections || []).map((section) => section.body)].join('\n\n');
  if (!text) return [];
  const out: Array<{ language: string; code: string }> = [];
  const fence = /```([A-Za-z0-9_+-]*)[ \t]*\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(text)) && out.length < 3) {
    const language = (match[1] || '').toLowerCase();
    const code = match[2].trim();
    if (!code || code.length > 4000) continue;
    if (!['python', 'py', 'javascript', 'js'].includes(language)) continue;
    out.push({ language: language === 'py' ? 'python' : language === 'js' ? 'javascript' : language, code });
  }
  return out;
}

/** Estimated minutes for a card: backend value first, then content length. */
export function readingMinutesOf(card: CraftCard): number | undefined {
  if (typeof card.readingMinutes === 'number' && card.readingMinutes > 0) return card.readingMinutes;
  const words = `${card.content || ''} ${card.summary || ''}`.trim().split(/\s+/).filter(Boolean).length;
  return words > 0 ? Math.max(1, Math.round(words / 220)) : undefined;
}

/** Human label for a taxonomy subject slug (`engineering-mathematics` -> `Engineering Mathematics`). */
export function subjectLabel(slug?: string): string | undefined {
  const clean = String(slug || '').trim();
  if (!clean) return undefined;
  return clean.split(/[-_]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
}

/**
 * The reader eyebrow already names the source; this meta row must not repeat
 * it. For jobs the company is the source, so only location/type/salary stay.
 */
export function cardMeta(card: CraftCard): string[] {
  const out: string[] = [];
  if (card.kind === 'job') {
    if (card.location && card.location !== 'Unspecified') out.push(card.location);
    else if (card.remote) out.push('Remote');
    if (card.workplaceType && card.workplaceType !== 'unknown' && !(card.remote && card.workplaceType === 'remote')) {
      out.push(card.workplaceType === 'onsite' ? 'On-site' : `${card.workplaceType[0].toUpperCase()}${card.workplaceType.slice(1)}`);
    }
    if (card.employmentType && card.employmentType.toLowerCase() !== 'unspecified') out.push(card.employmentType);
    if (card.salary) out.push(card.salary);
  } else if (card.kind === 'field_note') {
    if (card.readingMinutes) out.push(`${card.readingMinutes} min read`);
    if (card.depth) out.push(`${card.depth} depth`);
  } else {
    const minutes = readingMinutesOf(card);
    if (minutes) out.push(`${minutes} min read`);
  }
  return out;
}

/** A card with neither a real headline nor any body is dead air: never render it. */
export function isRenderableCard(card: CraftCard): boolean {
  const title = String(card.title || '').trim();
  const placeholder = !title || /^(untitled|open role|field note)$/i.test(title);
  const hasBody = Boolean(
    String(card.summary || '').trim()
    || String(card.content || '').trim()
    || (card.sections && card.sections.some((section) => String(section.body || '').trim()))
    || (card.insights && card.insights.length),
  );
  if (card.kind === 'job') return !placeholder;
  return !placeholder || hasBody;
}
