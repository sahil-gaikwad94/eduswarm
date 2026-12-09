/**
 * YouTube import: videoId identity, Data API metadata when
 * YOUTUBE_API_KEY is configured (via the shared provider_usage daily
 * budget, mirroring Part I), and transcripts ONLY from user-pasted text.
 * No transcript scraping. Without a key the source is id-only + warning.
 */
import { sanitizeText } from '../../discovery/schemas.js';
import { SourceImportError } from '../policy.js';
import { sanitizeExtractedText, type SectionDraft } from '../schemas.js';
import { fetchTextViaGuarded, parseYoutubeVideoId, type ProviderDraft, type ProviderFetchCtx } from './web.js';

export type YoutubeImportResult = ProviderDraft & { videoId: string; hasTranscript: boolean };

function parseTimestamp(ts: string): number | null {
  const parts = ts.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 1) return parts[0];
  return null;
}

export function parsePastedTranscript(raw: string): { startSec?: number; text: string }[] {
  const segments: { startSec?: number; text: string }[] = [];
  for (const line of String(raw || '').split(/\r?\n/)) {
    const m = /^\s*[\[\(]\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[\]\)]\s*(.*)$/.exec(line)
      || /^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[:\-]\s+(.*)$/.exec(line);
    if (m) {
      const sec = parseTimestamp(m[1]);
      const text = sanitizeExtractedText(m[2]);
      if (text) segments.push({ startSec: sec ?? undefined, text });
    } else if (line.trim()) {
      const prev = segments[segments.length - 1];
      if (prev) prev.text = `${prev.text} ${sanitizeExtractedText(line)}`.trim();
      else segments.push({ text: sanitizeExtractedText(line) });
    }
  }
  return segments.filter((s) => s.text);
}

export function youtubeDailyCap(): number {
  const raw = process.env.YOUTUBE_DAILY_BUDGET;
  if (raw === undefined || raw === '') return 90;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 90;
}

export async function importYoutube(
  ctx: ProviderFetchCtx, rawUrl: string,
  opts: { transcript?: string; apiKey?: string; quota?: { getUsage: () => Promise<number>; increment: () => Promise<number> } } = {},
): Promise<YoutubeImportResult> {
  const videoId = parseYoutubeVideoId(rawUrl);
  if (!videoId) throw new SourceImportError('That is not a YouTube video URL.', 'invalid_url');
  const warnings: string[] = [];
  let title = `YouTube video ${videoId}`;
  let metadata: Record<string, unknown> = { videoId, embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}` };
  const apiKey = opts.apiKey ?? process.env.YOUTUBE_API_KEY ?? '';
  if (apiKey) {
    const cap = youtubeDailyCap();
    let exhausted = false;
    if (opts.quota) {
      const used = await opts.quota.getUsage().catch(() => 0);
      exhausted = used >= cap;
      if (!exhausted) await opts.quota.increment().catch(() => undefined);
    }
    if (exhausted) {
      warnings.push('YouTube daily API budget is exhausted; imported as video id only.');
    } else {
      try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`;
        const res = await fetchTextViaGuarded(ctx, url, 256 * 1024, { headers: { accept: 'application/json' } });
        const body = JSON.parse(res.text);
        const item = Array.isArray(body?.items) ? body.items[0] : null;
        if (item?.snippet) {
          title = sanitizeText(String(item.snippet.title || title), 240);
          metadata = {
            videoId, embedUrl: metadata.embedUrl as string,
            channelTitle: sanitizeText(String(item.snippet.channelTitle || ''), 160) || undefined,
            description: sanitizeText(String(item.snippet.description || ''), 1000) || undefined,
            publishedAt: item.snippet.publishedAt ? String(item.snippet.publishedAt) : undefined,
            thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || undefined,
          };
        } else {
          warnings.push('YouTube returned no metadata for this video; imported as video id only.');
        }
      } catch (error) {
        if (error instanceof SourceImportError && error.failureClass === 'paywall_or_login') {
          warnings.push('YouTube Data API quota or access was refused; imported as video id only.');
        } else {
          warnings.push('YouTube metadata could not be loaded; imported as video id only.');
        }
      }
    }
  } else {
    warnings.push('No YouTube Data API key is configured; imported as video id only (embed + your own transcript still work).');
  }
  const sections: SectionDraft[] = [];
  let hasTranscript = false;
  if (opts.transcript && opts.transcript.trim()) {
    const segments = parsePastedTranscript(opts.transcript.slice(0, 200_000));
    hasTranscript = segments.length > 0;
    // Group into ~5-minute buckets so sections stay navigable.
    const buckets = new Map<number, string[]>();
    for (const seg of segments) {
      const bucket = seg.startSec !== undefined ? Math.floor(seg.startSec / 300) : 0;
      const arr = buckets.get(bucket) || [];
      arr.push(seg.startSec !== undefined ? `[${fmtTs(seg.startSec)}] ${seg.text}` : seg.text);
      buckets.set(bucket, arr);
    }
    let i = 0;
    for (const [bucket, lines] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
      const startSec = bucket * 300;
      sections.push({
        title: `Transcript ${fmtTs(startSec)}`,
        text: lines.join('\n'),
        locator: { headingPath: ['Transcript'], paragraphIndex: i, startSec },
        kind: 'prose',
      });
      i += 1;
    }
    if (!hasTranscript) warnings.push('The pasted transcript contained no readable segments.');
  }
  return {
    title,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    mime: 'application/json',
    storageBody: Buffer.from(JSON.stringify({ videoId, title, metadata, hasTranscript, fetchedAt: new Date().toISOString() }), 'utf8'),
    sections,
    coverage: { sections: sections.length, hasTranscript },
    warnings,
    metadata: { ...metadata, hasTranscript },
    videoId,
    hasTranscript,
  };
}

function fmtTs(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
