/**
 * Reads — the reading room.
 *
 * Not an infinite feed: a finite, personalised edition built by the discovery
 * runners (RSS · GitHub · arXiv · YouTube · search), plus **swarm briefs** —
 * the agents write a cited brief for a chapter you are working on, streamed in
 * over the real chat SSE transport and kept in this browser's archive.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight, Bookmark, BookmarkCheck, Check, ChevronDown, Clock, Compass, EyeOff, FileText, GitBranch,
  Newspaper, Play, RefreshCw, Sparkles, Square, Volume2, X,
} from 'lucide-react';
import { useApp } from '../app/store';
import { apiDelete, apiGet, apiPost } from '../lib/api';
import { postSse } from '../lib/sse';
import { cx, formatMinutes, humanDate, newIdempotencyKey, safeExternalHref, timeAgo } from '../lib/format';
import { SPRING } from '../motion/primitives';
import { Button, Chip, EmptyState, Notice, Segmented, Sheet, Skeleton, Status, TabsLine, useToast } from '../components/ui';
import { ArtPlate, Orb } from '../components/noosphere';
import { ArticleReader } from '../components/Reader';
import { PlainText } from '../components/RichText';
import type { FeedCard as FeedCardData, FeedResponse, SavedItem } from '../components/discover/types';

type View = 'journal' | 'for-you' | 'briefs' | 'saved';

const LANE_COPY: Record<string, string> = {
  'worth-your-time': 'Worth your time',
  'watch-inspect': 'Watch & inspect',
  'research-radar': 'Research radar',
  'swarm-original': 'Written for you',
  'build-invitation': 'Things to build',
  curiosity: 'Curiosity',
};

type Brief = { id: string; title: string; topicId?: string; body: string; at: string; model?: string };
const BRIEF_KEY = 'eduswarm.briefs.v1';

function readBriefs(): Brief[] {
  try {
    const raw = localStorage.getItem(BRIEF_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
function writeBriefs(briefs: Brief[]): void {
  try { localStorage.setItem(BRIEF_KEY, JSON.stringify(briefs.slice(0, 20))); } catch { /* private mode */ }
}

type JournalEntry = {
  cardId: string; candidateId: string; title: string; publisher: string; author?: string;
  description: string; canonicalUrl: string; readingMinutes: number; publishedAt: string;
  topics: string[]; lane: string;
};

export function Reads() {
  const { topics, selected, guest, user, openSignIn, choose } = useApp();
  const { toast } = useToast();
  // The journal is first-party and always available, so it is the honest
  // default: aggregation can be down, moved, or behind a wall, and the learner
  // should still land on something they can read this second.
  const [view, setView] = useState<View>('journal');
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [journalLoading, setJournalLoading] = useState(true);

  // ---- feed
  const [cards, setCards] = useState<FeedCardData[]>([]);
  const [freshness, setFreshness] = useState<{ builtAt: string; stale: boolean } | null>(null);
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'building' | 'error'>('loading');
  const [feedError, setFeedError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [readerUrl, setReaderUrl] = useState<string | null>(null);
  const [readerCard, setReaderCard] = useState<FeedCardData | null>(null);

  // ---- briefs
  const [briefs, setBriefs] = useState<Brief[]>(() => readBriefs());
  const [briefTopic, setBriefTopic] = useState<string>(selected?.id || topics[0]?.id || '');
  const [briefing, setBriefing] = useState(false);
  const [briefDraft, setBriefDraft] = useState('');
  const [openBrief, setOpenBrief] = useState<Brief | null>(null);
  const abort = useRef<AbortController | null>(null);

  // ---- saved
  const [saved, setSaved] = useState<SavedItem[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);

  const owner = user?.id || 'guest';

  useEffect(() => { if (selected?.id) setBriefTopic(selected.id); }, [selected?.id]);

  const loadFeed = useCallback(async () => {
    setFeedState((prev) => (prev === 'ready' ? prev : 'loading'));
    try {
      const data = (await apiGet('/api/discover/feed?view=for-you')) as FeedResponse;
      if (data.status === 'building') { setFeedState('building'); return; }
      if (data.status === 'failed') { setFeedState('error'); setFeedError('The last build did not finish. Refresh to try again.'); return; }
      setCards(data.cards || []);
      setFreshness({ builtAt: data.freshness?.builtAt || '', stale: Boolean(data.freshness?.stale) });
      setFeedState('ready');
      setFeedError('');
    } catch (error) {
      setFeedState('error');
      setFeedError((error as Error).message || 'Your edition could not be loaded.');
    }
  }, []);

  const loadSavedIds = useCallback(async () => {
    if (guest) return;
    try {
      const data = (await apiGet('/api/discover/saved?fields=ids')) as { ids: string[] };
      setSavedIds(new Set(data.ids || []));
    } catch { /* reconcile on next load */ }
  }, [guest]);

  useEffect(() => { void loadFeed(); void loadSavedIds(); }, [loadFeed, loadSavedIds, owner]);

  useEffect(() => {
    let alive = true;
    apiGet('/api/journal')
      .then((data: { entries?: JournalEntry[] }) => { if (alive) setJournal(data.entries || []); })
      .catch(() => { if (alive) setJournal([]); })
      .finally(() => { if (alive) setJournalLoading(false); });
    return () => { alive = false; };
  }, []);

  // Building editions resolve by polling the run once, then reloading the feed.
  useEffect(() => {
    if (feedState !== 'building') return undefined;
    const timer = window.setTimeout(() => { void loadFeed(); }, 4000);
    return () => window.clearTimeout(timer);
  }, [feedState, loadFeed]);

  const loadSaved = useCallback(async () => {
    setSavedLoading(true);
    try {
      const data = (await apiGet('/api/discover/saved?limit=50')) as { items: SavedItem[] };
      setSaved(data.items || []);
    } catch { setSaved([]); } finally { setSavedLoading(false); }
  }, []);
  useEffect(() => { if (view === 'saved') void loadSaved(); }, [view, loadSaved]);

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const data = (await apiPost('/api/discover/refresh', { view: 'for-you', idempotencyKey: newIdempotencyKey('discover') })) as { runId: string };
      if (data.runId) { setFeedState('building'); }
      else { await loadFeed(); }
    } catch (error) {
      const body = (error as { body?: { runId?: string } }).body;
      if (body?.runId) setFeedState('building');
      else toast({ text: (error as Error).message || 'The refresh could not start.', tone: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const toggleSave = async (card: FeedCardData) => {
    const wasSaved = savedIds.has(card.candidateId);
    setSavedIds((prev) => {
      const copy = new Set(prev);
      if (wasSaved) copy.delete(card.candidateId); else copy.add(card.candidateId);
      return copy;
    });
    try {
      if (wasSaved) await apiDelete(`/api/discover/items/${encodeURIComponent(card.candidateId)}/save`);
      else await apiPost(`/api/discover/items/${encodeURIComponent(card.candidateId)}/save`);
    } catch (error) {
      setSavedIds((prev) => {
        const copy = new Set(prev);
        if (wasSaved) copy.add(card.candidateId); else copy.delete(card.candidateId);
        return copy;
      });
      toast({ text: (error as Error).message || 'That save did not stick.', tone: 'error' });
    }
  };

  const hide = async (card: FeedCardData) => {
    setCards((prev) => prev.filter((item) => item.candidateId !== card.candidateId));
    try { await apiPost(`/api/discover/items/${encodeURIComponent(card.candidateId)}/hide`, {}); }
    catch { toast({ text: 'That card could not be hidden.', tone: 'error' }); void loadFeed(); }
  };

  /* ------------------------------------------------------------ brief writer */

  const writeBrief = async () => {
    if (guest) { openSignIn(true); return; }
    const topic = topics.find((item) => item.id === briefTopic);
    if (!topic) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBriefing(true);
    setBriefDraft('');
    let body = '';
    let model = '';
    try {
      const created = await apiPost('/api/chat/sessions', { topicId: topic.id, mode: 'solve' });
      await postSse(
        `/api/chat/sessions/${encodeURIComponent(created.id)}/messages`,
        {
          content: `Write a tight 5-minute brief on "${topic.title}" for a learner revising for ${topic.module}. `
            + 'Start with the one idea that unlocks the rest, then three things that are easy to get wrong, then one question I should be able to answer. '
            + 'Use short paragraphs and no preamble.',
          mode: 'solve',
        },
        (event) => {
          if (event.event === 'text_delta') { body += String(event.data?.text || ''); setBriefDraft(body); }
          if (event.event === 'done') model = String(event.data?.model || '');
        },
        controller.signal,
      );
      if (body.trim()) {
        const brief: Brief = { id: `brief-${Date.now()}`, title: topic.title, topicId: topic.id, body: body.trim(), at: new Date().toISOString(), model };
        const next = [brief, ...briefs];
        setBriefs(next);
        writeBriefs(next);
        setOpenBrief(brief);
        toast({ text: 'Brief ready.', tone: 'success' });
      } else {
        toast({ text: 'The swarm returned an empty brief — try again.', tone: 'error' });
      }
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') toast({ text: (error as Error).message || 'The brief could not be written.', tone: 'error' });
    } finally {
      setBriefing(false);
      abort.current = null;
    }
  };

  const deleteBrief = (id: string) => {
    const next = briefs.filter((brief) => brief.id !== id);
    setBriefs(next);
    writeBriefs(next);
    setOpenBrief(null);
  };

  const lead = cards.find((card) => card.isLead) || cards[0];
  const rest = useMemo(() => cards.filter((card) => card.candidateId !== lead?.candidateId), [cards, lead]);
  const lanes = useMemo(() => {
    const grouped = new Map<string, FeedCardData[]>();
    for (const card of rest) {
      const list = grouped.get(card.lane) || [];
      list.push(card);
      grouped.set(card.lane, list);
    }
    return Array.from(grouped.entries());
  }, [rest]);

  const publishers = useMemo(() => Array.from(new Set(cards.map((card) => card.publisher).filter(Boolean))).slice(0, 10), [cards]);

  return (
    <div className="reads">
      {/* --------------------------------------------------------- masthead */}
      <header className="reads-head">
        <div className="reads-head-top">
          <div>
            <p className="mono">Reads · {humanDate(freshness?.builtAt, { weekday: true, year: false }) || 'Today'}</p>
            <h1>Reads</h1>
          </div>
          <div className="reads-head-actions">
            {freshness?.builtAt && <span className="mono">{freshness.stale ? 'Previous edition' : `Built ${timeAgo(freshness.builtAt)}`}</span>}
            <Button size="sm" variant="soft" icon={<RefreshCw size={14} className={refreshing || feedState === 'building' ? 'spin' : undefined} />} onClick={() => void refresh()} disabled={refreshing || feedState === 'building'}>
              {feedState === 'building' ? 'Building' : 'New edition'}
            </Button>
          </div>
        </div>
        <ArtPlate name="lens" className="reads-head-art" />
        <p className="reads-sub">Finite editions, chosen by the swarm from what you are learning this week. No infinite scroll — when it ends, it ends.</p>
        <div className="reads-tabs">
          <TabsLine
            label="Reads view"
            value={view}
            onChange={(id) => setView(id as View)}
            items={[
              { id: 'journal', label: 'Journal', icon: <FileText size={14} />, count: journal.length || undefined },
              { id: 'for-you', label: 'Edition', icon: <Newspaper size={14} /> },
              { id: 'briefs', label: 'Swarm briefs', icon: <Sparkles size={14} />, count: briefs.length },
              { id: 'saved', label: 'Saved', icon: <Bookmark size={14} /> },
            ]}
          />
        </div>
        {publishers.length > 0 && view === 'for-you' && (
          <div className="publisher-strip" aria-hidden>
            <span className="mono">In this edition</span>
            <div className="publisher-marquee">
              {[...publishers, ...publishers].map((publisher, index) => (
                <span key={`${publisher}-${index}`}>{publisher}</span>
              ))}
            </div>
          </div>
        )}
      </header>

      {view === 'journal' && (
        <div className="reads-body journal-body">
          {journalLoading ? (
            <div className="journal-skeleton">
              <Skeleton kind="card" style={{ height: 280 }} />
              <div className="journal-rest">{[0, 1, 2, 3].map((i) => <Skeleton key={i} kind="card" style={{ height: 150 }} />)}</div>
            </div>
          ) : journal.length ? (
            <>
              {/* The lead is a real article, so it gets real editorial weight:
                  a ruled standfirst, the dek, and the first paragraph as proof
                  there is something behind the click. */}
              <article className="journal-lead">
                <div className="journal-lead-rule" aria-hidden />
                <p className="mono journal-kicker">Noösphere Journal · {journal[0].readingMinutes} min read</p>
                <h2 className="journal-lead-title">{journal[0].title}</h2>
                <p className="journal-lead-dek">{journal[0].description}</p>
                <p className="journal-lead-by">By {journal[0].author || 'the Noösphere desk'}</p>
                <div className="journal-lead-actions">
                  <Button variant="ink" iconRight={<ArrowUpRight size={14} />} onClick={() => { setReaderCard(null); setReaderUrl(journal[0].canonicalUrl); }}>
                    Read now
                  </Button>
                  <Button variant="ghost" icon={savedIds.has(journal[0].candidateId) ? <BookmarkCheck size={14} /> : <Bookmark size={14} />} onClick={() => void toggleSave(journal[0] as unknown as FeedCardData)}>
                    {savedIds.has(journal[0].candidateId) ? 'Saved' : 'Save'}
                  </Button>
                </div>
              </article>

              <section className="journal-rest-wrap" aria-label="More from the journal">
                <header className="lane-head"><h2>Also this month</h2><span className="mono">{journal.length - 1}</span></header>
                <div className="journal-rest">
                  {journal.slice(1).map((entry) => (
                    <article key={entry.candidateId} className="journal-card">
                      <p className="mono journal-kicker">{entry.readingMinutes} min · {humanDate(entry.publishedAt, { year: false })}</p>
                      <h3>{entry.title}</h3>
                      <p className="journal-card-dek">{entry.description}</p>
                      <div className="journal-card-foot">
                        <Button size="sm" variant="soft" icon={<ArrowUpRight size={13} />} onClick={() => { setReaderCard(null); setReaderUrl(entry.canonicalUrl); }}>Read</Button>
                        <button type="button" className="journal-save" onClick={() => void toggleSave(entry as unknown as FeedCardData)} aria-label={savedIds.has(entry.candidateId) ? 'Remove from saved' : 'Save'}>
                          {savedIds.has(entry.candidateId) ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <EmptyState icon={<FileText size={22} />} title="The journal is empty" text="That should not happen — these articles ship with the app. Reload, and if it persists the API is unreachable." />
          )}
        </div>
      )}

      {view === 'for-you' && (
        <div className="reads-body">
          {feedState === 'loading' && (
            <div className="stack" style={{ gap: 14 }}>
              <Skeleton kind="card" style={{ height: 300 }} />
              <div className="grid-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} kind="card" />)}</div>
            </div>
          )}

          {feedState === 'building' && (
            <div className="edition-building">
              <Orb size={80} state="thinking" />
              <h2>The swarm is building your edition</h2>
              <p className="dim">Reading RSS, GitHub, arXiv and the channels you follow, then ranking it against your chapters.</p>
              <span className="mono">usually under a minute</span>
            </div>
          )}

          {feedState === 'error' && (
            <div className="edition-error">
              <Notice tone="error" icon={<X size={16} />}>{feedError}</Notice>
              <Button variant="soft" icon={<RefreshCw size={14} />} onClick={() => void loadFeed()}>Try again</Button>
            </div>
          )}

          {feedState === 'ready' && !lead && (
            <EmptyState icon={<Compass size={22} />} title="A quiet edition" text="Nothing matched your chapters this week. Ask for a new edition, or write a brief yourself." />
          )}

          {feedState === 'ready' && lead && (
            <>
              <LeadStory card={lead} saved={savedIds.has(lead.candidateId)} onSave={() => void toggleSave(lead)} onOpen={() => { setReaderCard(lead); setReaderUrl(lead.canonicalUrl); }} />
              {lanes.map(([lane, items]) => (
                <section key={lane} className="lane" aria-label={LANE_COPY[lane] || lane}>
                  <header className="lane-head">
                    <h2>{LANE_COPY[lane] || lane}</h2>
                    <span className="mono">{items.length}</span>
                  </header>
                  <div className="lane-grid">
                    {items.map((card) => (
                      <StoryCard
                        key={card.candidateId}
                        card={card}
                        saved={savedIds.has(card.candidateId)}
                        onSave={() => void toggleSave(card)}
                        onHide={() => void hide(card)}
                        onOpen={() => { setReaderCard(card); setReaderUrl(card.canonicalUrl); }}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
        </div>
      )}

      {view === 'briefs' && (
        <div className="briefs">
          <section className="brief-writer">
            <div className="brief-writer-head">
              <Orb size={44} state={briefing ? 'thinking' : 'idle'} />
              <div>
                <p className="mono">Swarm brief</p>
                <h2>{briefing ? 'Writing…' : 'A five-minute brief, on demand'}</h2>
              </div>
            </div>
            <p className="dim" style={{ fontSize: 14 }}>
              Pick a chapter. The swarm writes the one idea that unlocks it, three traps, and a question you should be able to answer.
            </p>
            <div className="brief-controls">
              <label className="sr-only" htmlFor="brief-topic">Chapter</label>
              <select id="brief-topic" className="input" value={briefTopic} onChange={(event) => setBriefTopic(event.target.value)}>
                {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
              </select>
              {briefing
                ? <Button variant="soft" icon={<Square size={14} />} onClick={() => abort.current?.abort()}>Stop</Button>
                : <Button variant="primary" icon={<Sparkles size={15} />} onClick={() => void writeBrief()}>Write it</Button>}
            </div>
            <AnimatePresence>
              {briefDraft && (
                <motion.div className="brief-stream" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0 }}>
                  <div className="brief-prose"><PlainText text={briefDraft} /><span className="stream-caret" aria-hidden /></div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {briefs.length > 0 ? (
            <section className="brief-archive">
              <header className="lane-head"><h2>Archive</h2><span className="mono">{briefs.length}</span></header>
              <div className="brief-list">
                {briefs.map((brief) => (
                  <button key={brief.id} type="button" className="brief-row" onClick={() => setOpenBrief(brief)}>
                    <FileText size={16} className="dim" />
                    <span className="grow" style={{ textAlign: 'left' }}>
                      <b>{brief.title}</b>
                      <small className="dim">{humanDate(brief.at, { year: false })} · {formatMinutes(Math.max(1, Math.round(brief.body.split(/\s+/).length / 200)))}</small>
                    </span>
                    <ChevronDown size={15} className="dim" style={{ transform: 'rotate(-90deg)' }} />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <p className="dim" style={{ fontSize: 13 }}>Your briefs are kept on this device. Write the first one above.</p>
          )}
        </div>
      )}

      {view === 'saved' && (
        <div className="reads-body">
          {savedLoading ? <div className="grid-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} kind="card" />)}</div> : saved.length ? (
            <div className="saved-grid">
              {saved.map((item) => {
                const candidate = item.candidate;
                if (!candidate) return null;
                return (
                  <article key={item.id} className="saved-card">
                    <p className="mono">{candidate.publisher}</p>
                    <h3>{candidate.title}</h3>
                    <p className="clamp-2 dim" style={{ fontSize: 13 }}>{candidate.description}</p>
                    <div className="row" style={{ gap: 8, marginTop: 'auto' }}>
                      <Button size="sm" variant="soft" icon={<ArrowUpRight size={13} />} onClick={() => setReaderUrl(candidate.canonicalUrl)}>Read</Button>
                      <Button size="sm" variant="ghost" onClick={() => void (async () => {
                        await apiDelete(`/api/discover/items/${encodeURIComponent(item.candidateId)}/save`).catch(() => {});
                        setSaved((prev) => prev.filter((row) => row.id !== item.id));
                        setSavedIds((prev) => { const copy = new Set(prev); copy.delete(item.candidateId); return copy; });
                      })}>Remove</Button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<Bookmark size={22} />}
              title={guest ? 'Saving needs an account' : 'Nothing saved yet'}
              text={guest ? 'Sign in and anything you save here stays across your devices.' : 'Save a story from the edition and it lands here — a quiet archive, not a feed.'}
              action={guest ? <Button onClick={() => openSignIn(true)}>Sign in free</Button> : undefined}
            />
          )}
        </div>
      )}

      {/* ------------------------------------------------------ the reader */}
      {readerUrl && (
        <ArticleReader
          url={readerUrl}
          fallbackTitle={readerCard?.title}
          fallbackPublisher={readerCard?.publisher}
          saved={readerCard ? savedIds.has(readerCard.candidateId) : undefined}
          onToggleSave={readerCard ? () => void toggleSave(readerCard) : undefined}
          onClose={() => { setReaderUrl(null); setReaderCard(null); }}
          onOpenLink={(href) => setReaderUrl(href)}
        />
      )}

      <Sheet open={Boolean(openBrief)} onClose={() => setOpenBrief(null)} eyebrow="Swarm brief" title={openBrief?.title} footer={openBrief ? (
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <Button size="sm" variant="ghost" icon={<X size={13} />} onClick={() => deleteBrief(openBrief.id)}>Delete</Button>
          <Button size="sm" variant="soft" icon={<Volume2 size={13} />} onClick={() => {
            const text = `${openBrief.title}. ${openBrief.body}`;
            try {
              const utterance = new SpeechSynthesisUtterance(text.slice(0, 4000));
              utterance.rate = 1.02;
              window.speechSynthesis.speak(utterance);
            } catch { toast({ text: 'This browser cannot read aloud.', tone: 'error' }); }
          }}>Read aloud</Button>
        </div>
      ) : undefined}>
        {openBrief && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="brief-prose"><PlainText text={openBrief.body} /></div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {openBrief.model && <Chip tone="outline">{openBrief.model}</Chip>}
              <Chip tone="outline">{humanDate(openBrief.at, { year: false })}</Chip>
              {openBrief.topicId && (
                <Button size="sm" variant="ghost" onClick={() => { const topic = topics.find((item) => item.id === openBrief.topicId); setOpenBrief(null); if (topic) choose(topic); }}>
                  Open the chapter
                </Button>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------- lead story */

function LeadStory({ card, saved, onSave, onOpen }: { card: FeedCardData; saved: boolean; onSave: () => void; onOpen: () => void }) {
  const href = safeExternalHref(card.canonicalUrl);
  return (
    <motion.article className="lead" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.gentle}>
      <div className="lead-copy">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Chip tone="accent">Lead story</Chip>
          <Chip tone="outline">{card.contentType}</Chip>
          {card.publishedAt && <span className="mono">{timeAgo(card.publishedAt)}</span>}
        </div>
        <h2 className="lead-title">{card.title}</h2>
        <p className="lead-desc clamp-3">{card.description}</p>
        <p className="lead-why"><Sparkles size={13} /> {card.whyHere}</p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button variant="primary" iconRight={<ArrowUpRight size={15} />} onClick={onOpen}>Read here</Button>
          <Button variant="soft" icon={saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />} onClick={onSave}>{saved ? 'Saved' : 'Save'}</Button>
          {href && <a className="btn btn-ghost btn-md" href={href} target="_blank" rel="noreferrer noopener">Original</a>}
        </div>
      </div>
      <div className="lead-visual" aria-hidden>
        <span className="lead-sheet" />
        <span className="lead-sheet mid" />
        <span className="lead-sheet front">
          <span className="mono">{card.publisher}</span>
          <span className="lead-front-title">{card.title.slice(0, 62)}</span>
          <span className="lead-front-line" /><span className="lead-front-line short" /><span className="lead-front-line" /><span className="lead-front-line short" />
        </span>
      </div>
    </motion.article>
  );
}

/* ------------------------------------------------------------- story card */

function StoryCard({ card, saved, onSave, onHide, onOpen }: { card: FeedCardData; saved: boolean; onSave: () => void; onHide: () => void; onOpen: () => void }) {
  const href = safeExternalHref(card.canonicalUrl);
  const icon = card.contentType === 'video' ? <Play size={13} /> : card.contentType === 'paper' ? <FileText size={13} /> : card.contentType === 'repo' ? <GitBranch size={13} /> : <Newspaper size={13} />;
  return (
    <article className="story">
      <div className="story-top">
        <span className="story-kind">{icon}</span>
        <span className="mono truncate">{card.publisher}</span>
        <span className="grow" />
        <button type="button" className="story-icon" onClick={onSave} aria-label={saved ? 'Remove from saved' : 'Save'} aria-pressed={saved}>
          {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
        </button>
        <button type="button" className="story-icon" onClick={onHide} aria-label="Hide this story"><EyeOff size={15} /></button>
      </div>
      <button type="button" className="story-body" onClick={onOpen}>
        <h3 className="clamp-3">{card.title}</h3>
        <p className="clamp-2 dim">{card.description}</p>
      </button>
      <div className="story-foot">
        <span className="story-why truncate"><Sparkles size={11} /> {card.whyHere}</span>
        <span className="mono" style={{ flex: 'none' }}>{card.publishedAt ? timeAgo(card.publishedAt) : card.contentType}</span>
      </div>
      {href && (
        <a className="story-ext" href={href} target="_blank" rel="noreferrer noopener" aria-label="Open the original">
          <ArrowUpRight size={13} />
        </a>
      )}
    </article>
  );
}
