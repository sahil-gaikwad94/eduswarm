/** Small pure helpers shared by every screen. */

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** http(s)-only href for API-supplied URLs; anything else renders unlinked. */
export function safeExternalHref(value: unknown): string | undefined {
  try {
    const url = new URL(String(value ?? ''));
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function greeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(name?: string | null): string {
  return (name || 'Learner').trim().split(/\s+/)[0] || 'Learner';
}

export function initials(name?: string | null): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'S';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const numberFormat = new Intl.NumberFormat('en-US');
export function formatNumber(value: number): string {
  return numberFormat.format(Math.round(value || 0));
}

export function formatCompact(value: number): string {
  if (Math.abs(value) < 1000) return String(Math.round(value));
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function longDate(date = new Date()): string {
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/**
 * The one human date (callers previously duplicated near-identical local
 * copies in Discover, FeedCard and sources/types). Default matches the
 * sources/FeedCard majority format; pass { weekday: true, year: false } for
 * the Discover edition-head format.
 */
export function humanDate(iso?: string | null, opts?: { weekday?: boolean; year?: boolean }): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', {
    ...(opts?.weekday ? { weekday: 'short' as const } : {}),
    month: 'short',
    day: 'numeric',
    ...(opts?.year === false ? {} : { year: 'numeric' as const }),
  });
}

/** Platform-aware shortcut label: ⌘ on Apple platforms, Ctrl+ elsewhere. */
export function isApplePlatform(platform?: string): boolean {
  const value = platform ?? (typeof navigator !== 'undefined' ? navigator.platform || '' : '');
  return /mac|iphone|ipad|ipod/i.test(value);
}

export function formatShortcut(key: string, platform?: string): string {
  const clean = String(key || '').trim();
  if (!clean) return '';
  return isApplePlatform(platform) ? `⌘${clean}` : `Ctrl+${clean}`;
}

/** Clipboard write with a boolean outcome (false = blocked; text stays selectable). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** One idempotency-key minter for every mutation (prefix + uuid, API ID pattern-safe). */
export function newIdempotencyKey(prefix = 'web'): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function shortWeekday(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' });
}

export function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Stable hue from an id — used for discussion avatars. */
export function hueFromId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash;
}

export function masteryBand(score: number): 'nascent' | 'developing' | 'strong' | 'mastered' {
  if (score >= 80) return 'mastered';
  if (score >= 55) return 'strong';
  if (score >= 25) return 'developing';
  return 'nascent';
}

export const BAND_LABEL: Record<string, string> = {
  nascent: 'Unexplored',
  developing: 'Scouted',
  strong: 'Familiar',
  mastered: 'Mastered',
};
