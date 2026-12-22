/**
 * Zero-cost job ingestion worker.
 *
 * Companies/boards are rows in `craft_companies` (seeded/overridden from
 * config.ts), never a hardcoded list. Supported ATS providers are generic
 * adapters over the vendors' public JSON APIs:
 *   greenhouse, ashby, lever (+ api.eu.lever.co fallback), workable,
 *   smartrecruiters, HN "Who is hiring", remotive, arbeitnow, custom JSON.
 */
import { randomUUID } from 'node:crypto';
import type { CraftRepository } from './repository.js';
import { syncCraftRegistry } from './config.js';
import { CRAFT_FETCH_MAX_BYTES, makeCraftFetch, type CraftFetch } from './http.js';
import {
  CRAFT_MAX_TEXT,
  JOB_TTL_DAYS,
  canonicalUrl,
  decodeHtmlEntities,
  jobExpiry,
  sanitizeTagList,
  sanitizeText,
  sanitizeUrl,
  sha256,
  stripHtml,
  type CraftAtsProvider,
  type JobWorkplaceType,
  type StoredCraftCompany,
  type StoredJobItem,
} from './schemas.js';

export type JobCandidate = {
  externalId?: string;
  title: string;
  url: string;
  company?: string;
  location?: string;
  remote?: boolean;
  workplaceType?: JobWorkplaceType;
  employmentType?: string;
  description?: string;
  tags?: string[];
  salary?: string;
  publishedAt?: string;
};

export type JobWorkerOptions = {
  fetch?: CraftFetch;
  now?: () => string;
  log?: (event: Record<string, unknown>) => void;
  maxItemsPerCompany?: number;
  syncRegistry?: boolean;
};

export type JobWorkerStats = {
  claimed: boolean;
  companies: number;
  okCompanies: number;
  failedCompanies: number;
  fetched: number;
  inserted: number;
  updated: number;
  expiredRemoved: number;
  failures: Array<{ companyId: string; error: string }>;
  durationMs: number;
};

// ------------------------------------------------------------------ helpers

function htmlToText(value: unknown, entityPasses = 1): string {
  const raw = String(value ?? '');
  if (!raw) return '';
  // Greenhouse (and others) double-encode HTML: decode first, then strip.
  return stripHtml(entityPasses > 1 ? decodeHtmlEntities(raw, entityPasses) : raw, 1);
}

function jsonSafe(text: string): any {
  try { return JSON.parse(text); } catch { return null; }
}

function asRows(json: any, key: string): any[] {
  if (Array.isArray(json)) return json;
  if (json && Array.isArray(json[key])) return json[key];
  if (json && Array.isArray(json.content)) return json.content;
  if (json && Array.isArray(json.data)) return json.data;
  return [];
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return String(record.name || record.label || record.text || record.value || '');
  }
  return String(value);
}

function joinLocation(parts: unknown): string {
  if (!parts) return '';
  if (typeof parts === 'string') return parts.trim();
  if (Array.isArray(parts)) return parts.map(joinLocation).filter(Boolean).join(', ');
  if (typeof parts === 'object') {
    const loc = parts as Record<string, unknown>;
    const bits = ['city', 'region', 'state', 'country', 'name']
      .map((key) => textOf(loc[key]).trim())
      .filter(Boolean);
    return [...new Set(bits)].join(', ');
  }
  return '';
}

/** ATS booleans arrive as true/1/"true"; treat only those as true. */
function isTrueFlag(value: unknown): boolean {
  return value === true || value === 1 || value === 'true' || value === '1';
}

function isRemoteText(...values: unknown[]): boolean {
  const joined = values.map((value) => String(value ?? '')).join(' ');
  return /\b(remote|anywhere|worldwide|distributed|work from home|wfh)\b/i.test(joined);
}

/** Canonical workplace type shared by every ATS provider. */
export function normalizeWorkplaceType(...values: unknown[]): JobWorkplaceType {
  for (const value of values) {
    const text = String(value ?? '').trim().toLowerCase();
    if (!text) continue;
    if (/\bhybrid\b/.test(text)) return 'hybrid';
    if (/^remote$/i.test(text) || /\b(fully remote|remote[- ]first|remote only|work from anywhere)\b/.test(text)) return 'remote';
    if (/\b(remote|anywhere|worldwide|distributed|work from home|wfh)\b/.test(text)) return 'remote';
    if (/\b(on[- ]?site|office|in[- ]person)\b/.test(text)) return 'onsite';
  }
  return 'unknown';
}

/** Ashby's `isRemote` is true for Hybrid too: only an exact Remote workplace counts. */
export function ashbyWorkplaceType(workplace: unknown, location: unknown): JobWorkplaceType {
  const raw = String(workplace ?? '').trim();
  if (raw) {
    if (/^remote$/i.test(raw)) return 'remote';
    if (/hybrid/i.test(raw)) return 'hybrid';
    if (/on[- ]?site|office/i.test(raw)) return 'onsite';
    return 'unknown';
  }
  return normalizeWorkplaceType(location);
}

// ------------------------------------------------------------ eligibility

const ENGINEERING_ROLE = /\b(software|backend|back-end|frontend|front-end|full[- ]?stack|systems|platform|infrastructure|sre|devops|ml|machine learning|ai engineer|data engineer|compiler|security engineer|developer|intern|engineer)\b/i;
const NON_ENGINEERING_ROLE = /\b(robotics technician|mechatronics|soldering|wire harness|mechanical|electrical|civil|account executive|sales|recruiter|talent|legal|counsel|finance|accountant|hr |human resources|facilities|warehouse|customer support|m\/f\/d)\b/i;
const INDIA_HUB = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|noida|gurgaon|gurugram|delhi|chennai|kolkata|ahmedabad)\b/i;
/** A region named on a remote role is a restriction unless it is global. */
const REGION_MENTION = /\b(us|u\.s\.|usa|united states|eu|europe|uk|united kingdom|canada|emea|latam)\b/i;
const GLOBAL_REMOTE = /\b(worldwide|anywhere|global|international|asia|apac|india)\b/i;
const REGION_HARD_LIMIT = /\b(only|residents?|citizens?|authorized|work permit|time ?zones?|based)\b/i;

/** Gate 1: software/systems/ML/data/web role, with hard rejects for unrelated work. */
export function isEngineeringRole(title: string, description = ''): boolean {
  const text = String(title || '').trim();
  if (!text) return false;
  if (NON_ENGINEERING_ROLE.test(text)) {
    // A mechanical-sounding word only passes when the role is explicitly software.
    return /\b(software|backend|frontend|full[- ]?stack|data|ml|machine learning|platform|devops|sre)\b/i.test(text)
      && !/\b(technician|mechanical|electrical|civil|sales|recruiter|accountant)\b/i.test(text);
  }
  if (ENGINEERING_ROLE.test(text)) return true;
  // Fall back to the description only for clear engineering phrases.
  return /\b(software engineer|backend engineer|frontend engineer|machine learning|data engineer|platform engineer)\b/i.test(String(description || '').slice(0, 2000));
}

/** Gate 2: India tech hub OR unrestricted remote (not US/EU/UK/Canada/EMEA-only). */
export function isEligibleLocation(location: string, workplaceType: JobWorkplaceType): boolean {
  const text = String(location || '');
  if (INDIA_HUB.test(text)) return true;
  if (workplaceType !== 'remote') return false;
  if (!REGION_MENTION.test(text)) return true;
  // "Remote - Worldwide/Asia" stays open; "Remote - US" or "US only" does not.
  if (GLOBAL_REMOTE.test(text) && !REGION_HARD_LIMIT.test(text)) return true;
  return false;
}

const DESCRIPTION_BOILERPLATE = /^(?:about (?:the|this) (?:role|position|job)|job description|who we are|about us|the role|role overview|what you(?:'|’)ll do)\s*[:.\-–—]?\s*/i;

/** Strip leading ATS boilerplate and collapse the display text. */
export function cleanJobDescription(raw: unknown): string {
  let text = stripHtml(String(raw ?? ''), 2).replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i += 1) {
    const next = text.replace(DESCRIPTION_BOILERPLATE, '').trim();
    if (next === text) break;
    text = next;
  }
  return text;
}

/**
 * One canonical job shape for every provider, then the two gates. Returns
 * null when the role is not engineering work or not reachable from India.
 */
export function normalizeJobCandidate(candidate: JobCandidate): (JobCandidate & { workplaceType: JobWorkplaceType }) | null {
  const title = String(candidate.title || '').trim();
  if (!title) return null;
  const location = String(candidate.location || '').trim();
  const workplaceType = candidate.workplaceType && candidate.workplaceType !== 'unknown'
    ? candidate.workplaceType
    : normalizeWorkplaceType(location, candidate.remote ? 'remote' : '');
  const description = cleanJobDescription(candidate.description || '');
  if (!isEngineeringRole(title, description)) return null;
  if (!isEligibleLocation(location, workplaceType)) return null;
  const employmentType = String(candidate.employmentType || '').trim();
  return {
    ...candidate,
    title,
    location,
    workplaceType,
    remote: workplaceType === 'remote',
    description,
    employmentType: employmentType && !/^unspecified$/i.test(employmentType) ? employmentType : '',
  };
}

function inferSeniority(title: string): string {
  const text = String(title || '').toLowerCase();
  if (/\b(intern|internship|graduate|new grad|entry[- ]level|junior|jr\.?)\b/.test(text)) return 'junior';
  if (/\b(staff|principal|distinguished|fellow|head|director|vp|chief|manager|lead|architect)\b/.test(text)) return 'lead';
  if (/\b(senior|sr\.?)\b/.test(text)) return 'senior';
  if (/\b(mid|intermediate|ii\b|iii\b)\b/.test(text)) return 'mid';
  return 'unspecified';
}

// ---------------------------------------------------------------- parsers

export function parseGreenhouse(json: any): JobCandidate[] {
  const jobs = asRows(json, 'jobs');
  const out: JobCandidate[] = [];
  for (const raw of jobs) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.isListed === false) continue;
    const title = String(raw.title || '').trim();
    const id = raw.id !== undefined ? String(raw.id) : '';
    const url = String(raw.absolute_url || raw.absoluteUrl || '').trim();
    if (!title || !url) continue;
    // Greenhouse with `content=true` returns HTML that is itself entity-encoded.
    const description = htmlToText(raw.content, 2).slice(0, CRAFT_MAX_TEXT);
    const location = joinLocation(raw.location) || textOf(raw.location);
    const workplaceType = normalizeWorkplaceType(raw.workplace_type, raw.workplaceType, isTrueFlag(raw.remote) ? 'remote' : '', location);
    out.push({
      externalId: id || undefined,
      title,
      url,
      location,
      workplaceType,
      remote: workplaceType === 'remote',
      employmentType: textOf(raw.metadata?.find?.((m: any) => /employment|type/i.test(String(m?.name || '')))?.value) || '',
      description,
      tags: Array.isArray(raw.departments) ? raw.departments.map((d: any) => textOf(d?.name || d)).filter(Boolean) : [],
      publishedAt: raw.first_published || raw.updated_at || raw.updatedAt || undefined,
    });
  }
  return out;
}

export function parseAshby(json: any): JobCandidate[] {
  const jobs = asRows(json, 'jobs');
  const out: JobCandidate[] = [];
  for (const raw of jobs) {
    if (!raw || typeof raw !== 'object') continue;
    // Ashby marks unlisted/draft jobs with isListed === false.
    if (raw.isListed === false) continue;
    const title = String(raw.title || '').trim();
    const id = raw.id !== undefined ? String(raw.id) : '';
    const url = String(raw.jobUrl || raw.applyUrl || '').trim();
    if (!title || !url) continue;
    const location = joinLocation(raw.location) || joinLocation(raw.secondaryLocations);
    const descriptionPlain = String(raw.descriptionPlain || '').trim();
    const descriptionHtml = htmlToText(raw.descriptionHtml, 1);
    const description = (descriptionPlain || descriptionHtml).slice(0, CRAFT_MAX_TEXT);
    const comp = raw.compensation && typeof raw.compensation === 'object' ? raw.compensation : {};
    let salary = String(comp.compensationTierSummary || comp.summary || '').trim();
    if (!salary && Array.isArray(comp.summaryComponents)) {
      salary = comp.summaryComponents.map((part: any) => textOf(part)).filter(Boolean).join(' · ').slice(0, 200);
    }
    const workplace = String(raw.workplaceType || raw.workplace_type || '');
    // Never trust raw.isRemote: Ashby marks Hybrid as remote too.
    const workplaceType = ashbyWorkplaceType(workplace, location);
    out.push({
      externalId: id || undefined,
      title,
      url,
      location,
      workplaceType,
      remote: workplaceType === 'remote',
      employmentType: String(raw.employmentType || raw.employment_type || ''),
      description,
      tags: [textOf(raw.department), textOf(raw.team), workplace].filter(Boolean),
      salary: salary || undefined,
      publishedAt: raw.publishedAt || raw.published_at || undefined,
    });
  }
  return out;
}

export function parseLever(json: any): JobCandidate[] {
  const rows = asRows(json, 'jobs');
  const out: JobCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.isListed === false) continue;
    const title = String(raw.text || raw.title || '').trim();
    const id = raw.id !== undefined ? String(raw.id) : '';
    const categories = raw.categories && typeof raw.categories === 'object' ? raw.categories : {};
    const url = String(raw.hostedUrl || raw.applyUrl || '').trim()
      || (id ? `https://jobs.lever.co/${id}` : '');
    if (!title || !url) continue;
    const location = joinLocation(categories.location) || joinLocation(categories.allLocations);
    const descriptionParts: string[] = [];
    if (raw.descriptionPlain) descriptionParts.push(String(raw.descriptionPlain));
    if (!descriptionParts.length && raw.description) descriptionParts.push(htmlToText(raw.description, 2));
    if (Array.isArray(raw.lists)) {
      for (const list of raw.lists) {
        if (!list || typeof list !== 'object') continue;
        const heading = String(list.text || '').trim();
        const content = htmlToText(list.content, 2);
        if (heading) descriptionParts.push(heading);
        if (content) descriptionParts.push(content);
      }
    }
    const description = descriptionParts.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, CRAFT_MAX_TEXT);
    const salaryRange = raw.salaryRange && typeof raw.salaryRange === 'object'
      ? [raw.salaryRange.min, raw.salaryRange.max, raw.salaryRange.currency, raw.salaryRange.interval]
        .filter((v) => v !== undefined && v !== null && v !== '').join(' ')
      : '';
    const workplaceType = normalizeWorkplaceType(raw.workplaceType, raw.workplace_type, location);
    out.push({
      externalId: id || undefined,
      title,
      url,
      location,
      workplaceType,
      remote: workplaceType === 'remote',
      employmentType: String(categories.commitment || ''),
      description,
      tags: [textOf(categories.team), textOf(categories.department)].filter(Boolean),
      salary: salaryRange || undefined,
      publishedAt: raw.createdAt ? new Date(Number(raw.createdAt) > 1e12 ? Number(raw.createdAt) : Number(raw.createdAt) * 1000).toISOString() : undefined,
    });
  }
  return out;
}

export function parseWorkable(json: any): JobCandidate[] {
  const jobs = asRows(json, 'jobs');
  const out: JobCandidate[] = [];
  for (const raw of jobs) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.isListed === false) continue;
    const title = String(raw.title || '').trim();
    const shortcode = String(raw.shortcode || raw.id || '');
    const url = String(raw.url || raw.shortlink || (shortcode ? `https://apply.workable.com/j/${shortcode}` : '')).trim();
    if (!title || !url) continue;
    const location = joinLocation(raw.location);
    const descriptionParts = [
      htmlToText(raw.description, 2),
      htmlToText(raw.requirements, 2),
      htmlToText(raw.benefits, 2),
    ].filter(Boolean);
    const description = descriptionParts.join('\n\n').trim().slice(0, CRAFT_MAX_TEXT);
    const workplaceType = normalizeWorkplaceType(raw.workplace, location, isTrueFlag(raw.remote) ? 'remote' : '');
    out.push({
      externalId: shortcode || undefined,
      title,
      url,
      location,
      workplaceType,
      remote: workplaceType === 'remote',
      employmentType: String(raw.employment_type || raw.employmentType || ''),
      description,
      tags: [String(raw.department || ''), String(raw.function || '')].filter(Boolean),
      salary: raw.salary ? textOf(raw.salary) : undefined,
      publishedAt: raw.published_on || raw.created_at || raw.createdAt || undefined,
    });
  }
  return out;
}

export function parseSmartRecruiters(json: any, token = ''): JobCandidate[] {
  const rows = asRows(json, 'content');
  const out: JobCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.isListed === false) continue;
    const title = String(raw.name || raw.title || '').trim();
    const id = String(raw.id || raw.uuid || '');
    const url = String(raw.ref || raw.url || (id && token ? `https://jobs.smartrecruiters.com/${token}/${id}` : '')).trim();
    if (!title || !url) continue;
    const location = joinLocation(raw.location);
    const descriptionParts = [
      htmlToText(raw.jobAd?.sections?.companyDescription?.text, 2),
      htmlToText(raw.jobAd?.sections?.jobDescription?.text, 2),
      htmlToText(raw.jobAd?.sections?.qualifications?.text, 2),
      htmlToText(raw.jobAd?.sections?.additionalInformation?.text, 2),
    ].filter(Boolean);
    const workplaceType = normalizeWorkplaceType(isTrueFlag(raw.location?.remote) ? 'remote' : '', location);
    out.push({
      externalId: id || undefined,
      title,
      url,
      location,
      workplaceType,
      remote: workplaceType === 'remote',
      employmentType: String(raw.typeOfEmployment?.label || raw.typeOfEmployment || ''),
      description: descriptionParts.join('\n\n').trim().slice(0, CRAFT_MAX_TEXT),
      tags: [textOf(raw.department), textOf(raw.function), textOf(raw.industry)].filter(Boolean),
      publishedAt: raw.releasedDate || raw.createdOn || undefined,
    });
  }
  return out;
}

/** Parse top-level comments from the latest HN "Who is hiring?" thread. */
export function parseHnHiringComments(json: any, storyId: string): JobCandidate[] {
  const hits = Array.isArray(json?.hits) ? json.hits : [];
  const out: JobCandidate[] = [];
  for (const raw of hits) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.parent_id !== undefined && String(raw.parent_id) !== String(storyId)) continue;
    const text = htmlToText(raw.comment_text, 2);
    if (!text || /^\s*(?:<[^>]+>)*\s*$/.test(text)) continue;
    const firstLine = text.split('\n').map((line) => line.trim()).find(Boolean) || text.slice(0, 160);
    const parts = firstLine.split('|').map((part) => part.trim()).filter(Boolean);
    const company = parts[0] ? parts[0].slice(0, 120) : 'HN hiring post';
    const role = parts[1] || parts[0] || 'Software role';
    const location = parts.slice(2).join(' | ').slice(0, 160);
    const title = parts.length > 1 ? `${role} — ${company}`.slice(0, 300) : firstLine.slice(0, 300);
    const workplaceType = normalizeWorkplaceType(location, isRemoteText(text.slice(0, 1000)) ? 'remote' : '');
    out.push({
      externalId: raw.objectID ? String(raw.objectID) : undefined,
      title,
      url: `https://news.ycombinator.com/item?id=${raw.objectID}`,
      company,
      location,
      workplaceType,
      remote: workplaceType === 'remote',
      description: text.slice(0, CRAFT_MAX_TEXT),
      tags: ['hn-whos-hiring'],
      publishedAt: raw.created_at ? String(raw.created_at) : undefined,
    });
  }
  return out;
}

export function parseRemotive(json: any): JobCandidate[] {
  const rows = asRows(json, 'jobs');
  const out: JobCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const title = String(raw.title || '').trim();
    const url = String(raw.url || '').trim();
    if (!title || !url) continue;
    const description = htmlToText(raw.description, 2).slice(0, CRAFT_MAX_TEXT);
    const location = String(raw.candidate_required_location || '').trim();
    out.push({
      externalId: raw.id !== undefined ? String(raw.id) : undefined,
      title,
      url,
      company: String(raw.company_name || raw.company || '').trim() || undefined,
      location,
      workplaceType: 'remote',
      remote: true,
      employmentType: String(raw.job_type || raw.jobType || ''),
      description,
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      salary: raw.salary ? String(raw.salary).slice(0, 200) : undefined,
      publishedAt: raw.publication_date || raw.published_at || raw.publishedAt || undefined,
    });
  }
  return out;
}

export function parseArbeitnow(json: any): JobCandidate[] {
  const rows = asRows(json, 'data');
  const out: JobCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const title = String(raw.title || '').trim();
    const url = String(raw.url || '').trim();
    if (!title || !url) continue;
    const location = String(raw.location || '').trim();
    const created = raw.created_at ? new Date(Number(raw.created_at) > 1e12 ? Number(raw.created_at) : Number(raw.created_at) * 1000) : null;
    out.push({
      externalId: raw.slug ? String(raw.slug) : undefined,
      title,
      url,
      company: String(raw.company_name || raw.company || '').trim() || undefined,
      location,
      workplaceType: normalizeWorkplaceType(raw.remote === true || raw.remote === 'true' || raw.remote === 1 ? 'remote' : '', location),
      remote: normalizeWorkplaceType(raw.remote === true || raw.remote === 'true' || raw.remote === 1 ? 'remote' : '', location) === 'remote',
      employmentType: Array.isArray(raw.job_types) ? raw.job_types.map(String).join(', ') : String(raw.job_types || ''),
      description: htmlToText(raw.description, 2).slice(0, CRAFT_MAX_TEXT),
      tags: Array.isArray(raw.tags) ? raw.tags.map((tag: unknown) => String(tag)) : [],
      salary: raw.salary ? String(raw.salary).slice(0, 200) : undefined,
      publishedAt: created && !Number.isNaN(created.getTime()) ? created.toISOString() : undefined,
    });
  }
  return out;
}

export function parseCustomJobs(json: any, company: Pick<StoredCraftCompany, 'name'>): JobCandidate[] {
  const rows = Array.isArray(json)
    ? json
    : Array.isArray(json?.jobs)
      ? json.jobs
      : Array.isArray(json?.items)
        ? json.items
        : Array.isArray(json?.data)
          ? json.data
          : [];
  const out: JobCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.isListed === false || raw.enabled === false) continue;
    const title = String(raw.title || raw.name || raw.role || '').trim();
    const url = String(raw.url || raw.applyUrl || raw.hostedUrl || raw.link || raw.absolute_url || '').trim();
    if (!title || !url) continue;
    const location = joinLocation(raw.location) || String(raw.location || '').trim();
    out.push({
      externalId: raw.id !== undefined ? String(raw.id) : raw.externalId ? String(raw.externalId) : undefined,
      title,
      url,
      company: String(raw.company || raw.companyName || company.name || '').trim() || undefined,
      location,
      workplaceType: normalizeWorkplaceType(raw.workplaceType, raw.workplace_type, isTrueFlag(raw.remote) || isTrueFlag(raw.isRemote) ? 'remote' : '', location),
      remote: normalizeWorkplaceType(raw.workplaceType, raw.workplace_type, isTrueFlag(raw.remote) || isTrueFlag(raw.isRemote) ? 'remote' : '', location) === 'remote',
      employmentType: String(raw.employmentType || raw.employment_type || raw.type || ''),
      description: htmlToText(raw.description || raw.descriptionPlain || raw.descriptionHtml || '', 2).slice(0, CRAFT_MAX_TEXT),
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      salary: raw.salary ? textOf(raw.salary).slice(0, 200) : undefined,
      publishedAt: raw.publishedAt || raw.published_at || raw.createdAt || raw.date || undefined,
    });
  }
  return out;
}

// -------------------------------------------------------------- endpoints

export function primaryJobEndpoint(company: StoredCraftCompany): string {
  const token = encodeURIComponent(company.token);
  switch (company.provider) {
    case 'greenhouse': return `https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`;
    case 'ashby': return `https://api.ashbyhq.com/posting-api/job-board/${token}?includeCompensation=true`;
    case 'lever': return `https://api.lever.co/v0/postings/${token}?mode=json`;
    case 'workable': return `https://apply.workable.com/api/v1/widget/accounts/${token}?details=true`;
    case 'smartrecruiters': return `https://api.smartrecruiters.com/v1/companies/${token}/postings?limit=100`;
    case 'remotive': return 'https://remotive.com/api/remote-jobs?limit=100';
    case 'arbeitnow': return 'https://www.arbeitnow.com/api/job-board-api';
    case 'custom': return company.fallbackUrl || '';
    case 'hn': return '';
    default: return '';
  }
}

/** Ordered endpoints for a company, including provider fallbacks. */
export function jobEndpointsFor(company: StoredCraftCompany): string[] {
  if (company.provider === 'hn') {
    return [
      'https://hn.algolia.com/api/v1/search_by_date?tags=story&query=Ask%20HN%3A%20Who%20is%20hiring%3F&hitsPerPage=8',
    ];
  }
  const urls: string[] = [];
  const primary = primaryJobEndpoint(company);
  if (primary) urls.push(primary);
  if (company.provider === 'lever') {
    const token = encodeURIComponent(company.token);
    if (company.fallbackUrl && !urls.includes(company.fallbackUrl)) urls.push(company.fallbackUrl);
    const eu = `https://api.eu.lever.co/v0/postings/${token}?mode=json`;
    if (!urls.includes(eu)) urls.push(eu);
  } else if (company.fallbackUrl && !urls.includes(company.fallbackUrl)) {
    urls.push(company.fallbackUrl);
  }
  return urls;
}

export function parseJobPayload(company: StoredCraftCompany, text: string): JobCandidate[] {
  const json = jsonSafe(text);
  switch (company.provider as CraftAtsProvider) {
    case 'greenhouse': return parseGreenhouse(json);
    case 'ashby': return parseAshby(json);
    case 'lever': return parseLever(json);
    case 'workable': return parseWorkable(json);
    case 'smartrecruiters': return parseSmartRecruiters(json, company.token);
    case 'remotive': return parseRemotive(json);
    case 'arbeitnow': return parseArbeitnow(json);
    case 'custom': return parseCustomJobs(json, company);
    default: return [];
  }
}

// ------------------------------------------------------------- normalization

function normalizeIso(raw: unknown, fallbackIso: string, nowMs: number): string {
  let ms = NaN;
  if (typeof raw === 'number' && Number.isFinite(raw)) ms = raw > 1e12 ? raw : raw * 1000;
  else if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw.trim());
    if (Number.isFinite(parsed)) ms = parsed;
  }
  if (!Number.isFinite(ms)) return fallbackIso;
  if (ms > nowMs + 86_400_000) ms = nowMs;
  return new Date(ms).toISOString();
}

export function buildJobItem(candidate: JobCandidate, company: StoredCraftCompany, opts: { nowIso: string; nowMs: number }): StoredJobItem | null {
  const url = candidate.url ? sanitizeUrl(candidate.url, { maxLength: 2000 }) : null;
  if (!url) return null;
  // One canonical shape, then Gate 1 (engineering role) and Gate 2 (India /
  // unrestricted remote) before anything reaches the job pool.
  const normalized = normalizeJobCandidate(candidate);
  if (!normalized) return null;
  const title = sanitizeText(normalized.title, 300);
  if (!title) return null;
  const canonical = canonicalUrl(url);
  const external = normalized.externalId || canonical;
  const dedupeKey = sha256(`${company.provider}:${company.id}:${external}`);
  const companyName = sanitizeText(normalized.company || company.name, 160) || sanitizeText(company.name, 160);
  const workplaceType = normalized.workplaceType;
  const location = sanitizeText(normalized.location || '', 200) || (workplaceType === 'remote' ? 'Remote' : 'Unspecified');
  const description = cleanJobDescription(normalized.description || '').slice(0, CRAFT_MAX_TEXT);
  const remote = workplaceType === 'remote';
  const employmentType = sanitizeText(normalized.employmentType || '', 80);
  const seniority = inferSeniority(title);
  const salary = normalized.salary ? sanitizeText(normalized.salary, 200) || undefined : undefined;
  const tags = sanitizeTagList([
    ...company.tags,
    ...(normalized.tags || []),
    seniority !== 'unspecified' ? seniority : '',
    remote ? 'remote' : '',
    workplaceType !== 'unknown' ? workplaceType : '',
    employmentType,
  ]);
  const publishedAt = normalizeIso(normalized.publishedAt, opts.nowIso, opts.nowMs);
  return {
    id: `job_${dedupeKey.slice(0, 32)}`,
    dedupeKey,
    companyId: company.id,
    company: companyName,
    source: company.provider,
    title,
    url,
    location,
    remote,
    workplaceType,
    employmentType,
    seniority,
    description,
    tags,
    salary,
    publishedAt,
    fetchedAt: opts.nowIso,
    createdAt: opts.nowIso,
    updatedAt: opts.nowIso,
    expiresAt: jobExpiry(opts.nowIso, JOB_TTL_DAYS),
  };
}

// ------------------------------------------------------------------ worker

async function fetchHiringComments(company: StoredCraftCompany, fetchFn: CraftFetch): Promise<{ text: string; storyId: string }> {
  const search = await fetchFn(jobEndpointsFor(company)[0], { headers: { accept: 'application/json' } });
  if (search.status < 200 || search.status >= 300) throw new Error(`HN search HTTP ${search.status}`);
  const parsed = jsonSafe(search.text);
  const hits = Array.isArray(parsed?.hits) ? parsed.hits : [];
  const story = hits.find((hit: any) => /who is hiring/i.test(String(hit?.title || '')) && !/wants to be hired/i.test(String(hit?.title || '')));
  if (!story?.objectID) return { text: JSON.stringify({ hits: [] }), storyId: '' };
  const storyId = String(story.objectID);
  const comments = await fetchFn(`https://hn.algolia.com/api/v1/search?tags=comment,story_${encodeURIComponent(storyId)}&hitsPerPage=100`, { headers: { accept: 'application/json' } });
  if (comments.status < 200 || comments.status >= 300) throw new Error(`HN comments HTTP ${comments.status}`);
  return { text: comments.text, storyId };
}

export async function runJobIngestion(repo: CraftRepository, options: JobWorkerOptions = {}): Promise<JobWorkerStats> {
  const nowFn = options.now || (() => new Date().toISOString());
  const nowIso = nowFn();
  const nowMs = Date.parse(nowIso);
  const fetchFn = options.fetch || makeCraftFetch();
  const log = options.log || ((event: Record<string, unknown>) => console.error(JSON.stringify({ craft: true, worker: 'jobs', ...event })));
  const startedAt = Date.now();
  const holder = `jobs:${process.pid}:${randomUUID()}`;
  const leaseUntil = new Date(nowMs + 15 * 60_000).toISOString();
  const stats: JobWorkerStats = {
    claimed: false, companies: 0, okCompanies: 0, failedCompanies: 0,
    fetched: 0, inserted: 0, updated: 0, expiredRemoved: 0, failures: [], durationMs: 0,
  };

  const run = await repo.claimCraftRun('jobs', holder, leaseUntil, nowIso);
  if (!run) {
    stats.durationMs = Date.now() - startedAt;
    log({ event: 'run_locked', kind: 'jobs', holder });
    return stats;
  }
  stats.claimed = true;

  try {
    let companies: StoredCraftCompany[];
    if (options.syncRegistry === false) companies = await repo.listCraftCompanies();
    else companies = (await syncCraftRegistry(repo, nowIso)).companies;
    const enabled = companies.filter((company) => company.enabled !== false);
    stats.companies = enabled.length;
    const maxItems = Math.max(1, Math.min(options.maxItemsPerCompany ?? 100, 300));

    for (const company of enabled) {
      try {
        let candidates: JobCandidate[] = [];
        if (company.provider === 'hn') {
          const { text, storyId } = await fetchHiringComments(company, fetchFn);
          candidates = storyId ? parseHnHiringComments(jsonSafe(text), storyId) : [];
        } else {
          const endpoints = jobEndpointsFor(company);
          if (!endpoints.length) throw new Error('no endpoint configured');
          let lastError = 'no endpoint answered';
          let ok = false;
          for (const url of endpoints) {
            try {
              // ATS boards ship every posting with its description; Stripe
              // (~5.8 MB) and OpenAI (~15 MB) exceed the default page cap.
              const response = await fetchFn(url, {
                headers: { accept: 'application/json' },
                maxBytes: CRAFT_FETCH_MAX_BYTES,
              });
              if (response.status < 200 || response.status >= 300) {
                lastError = `HTTP ${response.status}`;
                continue;
              }
              const parsed = parseJobPayload(company, response.text);
              // Lever's EU host fallback: only drop through when primary failed
              // or returned no postings (some boards are US-only / EU-only).
              if (parsed.length || url === endpoints[endpoints.length - 1]) {
                candidates = parsed;
                ok = true;
                break;
              }
              ok = true;
              candidates = parsed;
            } catch (error) {
              lastError = String((error as Error)?.message || error).slice(0, 200);
            }
          }
          if (!ok) throw new Error(lastError);
        }
        candidates = candidates.slice(0, maxItems);
        let sourceInserted = 0;
        let sourceUpdated = 0;
        for (const candidate of candidates) {
          stats.fetched += 1;
          const item = buildJobItem(candidate, company, { nowIso, nowMs });
          if (!item) continue;
          const result = await repo.upsertJobItem(item);
          if (result.created) { stats.inserted += 1; sourceInserted += 1; }
          else { stats.updated += 1; sourceUpdated += 1; }
        }
        stats.okCompanies += 1;
        log({ event: 'company_ok', companyId: company.id, provider: company.provider, fetched: candidates.length, inserted: sourceInserted, updated: sourceUpdated });
      } catch (error) {
        const detail = String((error as Error)?.message || error).slice(0, 240);
        stats.failedCompanies += 1;
        stats.failures.push({ companyId: company.id, error: detail });
        log({ event: 'company_failed', companyId: company.id, provider: company.provider, error: detail });
      }
    }

    const cutoff = new Date(nowMs - 60 * 86_400_000).toISOString();
    stats.expiredRemoved = await repo.deleteJobsBefore(cutoff).catch(() => 0);
    stats.durationMs = Date.now() - startedAt;
    const status = stats.companies > 0 && stats.okCompanies === 0 ? 'failed' : 'completed';
    await repo.finishCraftRun('jobs', holder, {
      status,
      finishedAt: nowFn(),
      stats: { ...stats, failures: stats.failures.slice(0, 20) },
      error: stats.failures.length ? `${stats.failedCompanies} company board(s) failed` : null,
    });
    log({ event: 'run_finished', status, ...stats, failures: stats.failures.slice(0, 8) });
    return stats;
  } catch (error) {
    const detail = String((error as Error)?.message || error).slice(0, 300);
    stats.durationMs = Date.now() - startedAt;
    await repo.finishCraftRun('jobs', holder, { status: 'failed', finishedAt: nowFn(), stats, error: detail }).catch(() => null);
    log({ event: 'run_failed', error: detail });
    throw error;
  }
}
