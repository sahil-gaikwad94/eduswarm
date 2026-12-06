/**
 * Campfire — doubts anchored to the exact place, answered by travellers who
 * just lit it and by the Dean. Reading is open to everyone; posting needs an
 * account.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUp, Check, Flame, Lock, MessageSquare, MessagesSquare, Search, Send } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet, apiPost } from '../lib/api';
import { cx, hueFromId, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { Segmented, useMediaQuery } from '../motion/primitives';
import { Avatar, Banner, Button, Card, Empty, Skeleton, useToast } from '../components/primitives';
import { ArtStage } from '../components/ArtStage';

type PostKind = 'doubt' | 'thought' | 'shared-kit';
type Comment = { id: string; authorId: string; authorName: string; body: string; createdAt: string };
type Post = {
  id: string; kind: PostKind; authorId: string; authorName: string; authorStreak?: number;
  title: string; body: string; topicId?: string; topicTitle?: string; questionId?: string;
  upvotes: number; upvotedByMe?: boolean; commentCount: number; comments: Comment[];
  isResolved: boolean; seeded?: boolean; createdAt: string;
};

const KIND_TABS: Array<{ id: 'all' | PostKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'doubt', label: 'Doubts' },
  { id: 'thought', label: 'Thoughts' },
  { id: 'shared-kit', label: 'Shared kits' },
];
const KIND_LABEL: Record<PostKind, string> = { doubt: 'Doubt', thought: 'Thought', 'shared-kit': 'Shared kit' };
const RULES = [
  ['Tag the exact place.', 'Doubts anchored to a place get answered first.'],
  ['Show your attempt.', 'Say what you tried and where it broke — “I don’t get it” gets ignored.'],
  ['One doubt per post.', 'Split big questions; merge small ones.'],
  ['No links for answers.', 'Explain the reasoning, then cite.'],
];

export function Discussions() {
  const { topics, user, guest, openSignIn, requireAccount, navigate } = useApp();
  const { toast } = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [kind, setKind] = useState<'all' | PostKind>('all');
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [posting, setPosting] = useState(false);
  const [notice, setNotice] = useState('');
  const [composer, setComposer] = useState<{ kind: PostKind; title: string; body: string; topicId: string }>({ kind: 'doubt', title: '', body: '', topicId: '' });
  const compact = useMediaQuery('(max-width: 560px)');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    apiGet('/api/discussions?limit=50')
      .then((data) => setPosts(data.discussions || []))
      .catch((e: Error) => setError(e?.message || 'The feed could not load.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const replace = (updated: Post) => setPosts((prev) => prev.map((post) => (post.id === updated.id ? updated : post)));

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (kind !== 'all' && post.kind !== kind) return false;
      if (topicFilter && post.topicId !== topicFilter) return false;
      if (needle && !`${post.title} ${post.body} ${post.authorName} ${post.topicTitle || ''}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [kind, posts, search, topicFilter]);

  const trending = useMemo(() => {
    const counts = new Map<string, { id: string; title: string; count: number }>();
    for (const post of posts) {
      if (!post.topicId) continue;
      const entry = counts.get(post.topicId) || { id: post.topicId, title: post.topicTitle || post.topicId, count: 0 };
      entry.count += 1;
      counts.set(post.topicId, entry);
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  }, [posts]);

  const submitPost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!requireAccount()) return;
    const title = composer.title.trim();
    const body = composer.body.trim();
    if (title.length < 3 || body.length < 3) { setNotice('A title and a little context, please.'); return; }
    setPosting(true);
    setNotice('');
    try {
      const created: Post = await apiPost('/api/discussions', {
        kind: composer.kind, title, body, topicId: composer.topicId || undefined,
      });
      setPosts((prev) => [created, ...prev]);
      setComposer({ kind: composer.kind, title: '', body: '', topicId: composer.topicId });
      setExpanded(created.id);
      haptic('success');
      toast({ text: 'Posted to the campfire.', icon: <Check size={16} /> });
    } catch (e) {
      setNotice((e as Error).message || 'That post could not be saved.');
    } finally {
      setPosting(false);
    }
  };

  const upvote = async (post: Post) => {
    if (!requireAccount()) return;
    haptic('select');
    const next = { ...post, upvotedByMe: !post.upvotedByMe, upvotes: post.upvotes + (post.upvotedByMe ? -1 : 1) };
    replace(next);
    try {
      const data = await apiPost(`/api/discussions/${post.id}/upvote`);
      replace({ ...next, upvotedByMe: data.upvoted, upvotes: data.upvotes });
    } catch { replace(post); }
  };

  const reply = async (post: Post) => {
    if (!requireAccount()) return;
    const body = (drafts[post.id] || '').trim();
    if (body.length < 2) return;
    setBusy(post.id);
    try {
      replace(await apiPost(`/api/discussions/${post.id}/comments`, { body }));
      setDrafts((prev) => ({ ...prev, [post.id]: '' }));
      haptic('success');
    } catch (e) {
      toast({ text: (e as Error).message || 'That reply did not save.', tone: 'error' });
    } finally {
      setBusy('');
    }
  };

  const toggleResolve = async (post: Post) => {
    if (!requireAccount()) return;
    setBusy(post.id);
    try { replace(await apiPost(`/api/discussions/${post.id}/resolve`)); } catch { /* leave the state as it was */ } finally { setBusy(''); }
  };

  const topicName = (id?: string) => topics.find((topic) => topic.id === id)?.title;

  return (
    <>
      <ArtStage art="campfire" view="right" className="hub-stage">
        <div className="stage-content hub-hero">
          <div className="hub-hero-text">
            <p className="stage-eyebrow">Campfire · high-signal only</p>
            <h1 className="stage-title">Pull up a log</h1>
            <p className="stage-sub">Doubts anchored to the exact place, answered by travellers who just lit it and by the Dean. No noise, no endless scroll.</p>
          </div>
          <p className="stage-num">{posts.length}<span>posts</span></p>
          <div className="stage-chips">
            <span className="stage-chip"><MessagesSquare size={15} /> {posts.length} posts</span>
            <span className="stage-chip"><Check size={15} /> {posts.filter((post) => post.isResolved).length} resolved</span>
            <span className="stage-chip"><Flame size={15} /> {trending.length} active places</span>
          </div>
        </div>
      </ArtStage>

      {guest ? (
        <Banner
          icon={<Lock size={18} />}
          title="You are browsing as a guest — reading is free."
          action={<Button size="sm" onClick={() => openSignIn(true)}>Sign in free</Button>}
        >
          Sign in to ask, answer, upvote and build your streak.
        </Banner>
      ) : (
        <Card className="composer">
          <form onSubmit={submitPost}>
            <div className="composer-top">
              <Segmented
                label="Post type"
                value={composer.kind}
                onChange={(id) => setComposer((prev) => ({ ...prev, kind: id as PostKind }))}
                items={[
                  { id: 'doubt', label: compact ? 'Doubt' : 'Help — I’m stuck' },
                  { id: 'thought', label: compact ? 'Thought' : 'Thinking out loud' },
                  { id: 'shared-kit', label: 'Shared kit' },
                ]}
              />
              <label className="field composer-topic">
                <span className="sr-only">Anchor to a place (optional)</span>
                <select className="select" value={composer.topicId} onChange={(event) => setComposer((prev) => ({ ...prev, topicId: event.target.value }))}>
                  <option value="">Anchor to a place (optional)</option>
                  {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
                </select>
              </label>
            </div>
            <label className="field">
              <span className="sr-only">Post title</span>
              <input
                className="input"
                value={composer.title}
                onChange={(event) => setComposer((prev) => ({ ...prev, title: event.target.value }))}
                maxLength={160}
                placeholder="One-line summary of your doubt or thought…"
              />
            </label>
            <label className="field">
              <span className="sr-only">Post body</span>
              <textarea
                className="textarea"
                value={composer.body}
                onChange={(event) => setComposer((prev) => ({ ...prev, body: event.target.value }))}
                rows={3}
                maxLength={4000}
                placeholder="What have you tried? Paste the question, your reasoning, and where it broke…"
              />
            </label>
            <div className="composer-actions">
              {notice ? <small className="composer-notice" role="alert">{notice}</small> : <small className="muted">At most two links. The Dean answers when the campfire is quiet.</small>}
              <Button type="submit" iconRight={<Send size={15} />} disabled={posting}>{posting ? 'Posting…' : 'Post to the campfire'}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="room-toolbar">
        <Segmented label="Filter discussions" value={kind} onChange={(id) => setKind(id as 'all' | PostKind)} items={KIND_TABS} />
        <div className="input-icon room-search">
          <Search size={17} />
          <input
            className="input input-pill"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search doubts, places, people…"
            aria-label="Search discussions"
            type="search"
          />
        </div>
        {topicFilter && (
          <button type="button" className="chip active" onClick={() => setTopicFilter('')}>
            #{topicName(topicFilter) || topicFilter} ×
          </button>
        )}
      </Card>

      <div className="discuss-layout">
        <div className="discuss-feed">
          {error ? (
            <Card>
              <Empty title="The feed couldn’t load" text={error} action={<Button variant="secondary" onClick={load}>Try again</Button>} />
            </Card>
          ) : loading ? (
            <div className="discuss-skeleton" aria-busy="true" aria-label="Loading the feed">
              <Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" />
            </div>
          ) : visible.length === 0 ? (
            <Card>
              <Empty
                icon={<MessagesSquare size={26} />}
                title={search || topicFilter || kind !== 'all' ? 'Nothing matches — yet' : 'The floor is yours'}
                text={search || topicFilter || kind !== 'all' ? 'Try a broader phrase, or clear the filters.' : 'Be the first to post a doubt — the Dean answers within minutes when the campfire is awake.'}
                action={(search || topicFilter || kind !== 'all') ? <Button variant="secondary" onClick={() => { setSearch(''); setTopicFilter(''); setKind('all'); }}>Clear filters</Button> : undefined}
              />
            </Card>
          ) : (
            visible.map((post) => {
              const isOpen = expanded === post.id;
              const mine = Boolean(user && post.authorId === user.id);
              return (
                <Card className="post-card" key={post.id}>
                  <header className="post-head">
                    <Avatar name={post.authorName} hue={hueFromId(post.authorId) % 360} />
                    <div className="post-meta">
                      <b>
                        {post.authorName}
                        {post.seeded && <span className="pill pill-gold">Curated</span>}
                      </b>
                      <small>
                        {post.authorStreak ? <span className="post-streak"><Flame size={12} /> {post.authorStreak}d</span> : null}
                        {post.authorStreak ? ' · ' : ''}{timeAgo(post.createdAt)}
                      </small>
                    </div>
                    {post.kind === 'doubt' ? (
                      <span className={cx('pill', post.isResolved ? 'pill-success' : 'pill-warning')}>
                        {post.isResolved ? <><Check size={12} /> Resolved</> : 'Open'}
                      </span>
                    ) : <span className="pill">{KIND_LABEL[post.kind]}</span>}
                  </header>

                  <h2>{post.title}</h2>
                  <p className="post-body">{post.body}</p>
                  {post.topicId && (
                    <div className="post-anchor">
                      <button type="button" className="chip" onClick={() => setTopicFilter(post.topicId || '')}>#{post.topicTitle || topicName(post.topicId) || post.topicId}</button>
                      {topics.some((topic) => topic.id === post.topicId) && (
                        <button type="button" className="link" onClick={() => navigate('lesson', post.topicId)}>Visit the place →</button>
                      )}
                    </div>
                  )}

                  <footer className="post-foot">
                    <button type="button" className={cx('post-action', post.upvotedByMe && 'active')} aria-pressed={Boolean(post.upvotedByMe)} onClick={() => void upvote(post)}>
                      <ArrowUp size={16} /> <span className="sr-only">Upvote </span><b>{post.upvotes}</b>
                    </button>
                    <button type="button" className="post-action" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : post.id)}>
                      <MessageSquare size={15} /> {post.commentCount || post.comments.length} {post.commentCount === 1 ? 'reply' : 'replies'}
                    </button>
                    {post.kind === 'doubt' && mine && (
                      <button type="button" className="link post-resolve" disabled={busy === post.id} onClick={() => void toggleResolve(post)}>
                        {post.isResolved ? 'Reopen' : 'Mark resolved'}
                      </button>
                    )}
                  </footer>

                  {isOpen && (
                    <div className="post-replies">
                      {post.comments.length === 0 && <p className="muted">No replies yet — say it first.</p>}
                      {post.comments.map((comment) => (
                        <div className="reply" key={comment.id}>
                          <Avatar name={comment.authorName} hue={hueFromId(comment.authorId) % 360} size="sm" />
                          <div>
                            <small><b>{comment.authorName}</b> · {timeAgo(comment.createdAt)}</small>
                            <p>{comment.body}</p>
                          </div>
                        </div>
                      ))}
                      <div className="reply-box">
                        <label className="field grow">
                          <span className="sr-only">Write a reply</span>
                          <input
                            className="input"
                            value={drafts[post.id] || ''}
                            onChange={(event) => setDrafts((prev) => ({ ...prev, [post.id]: event.target.value }))}
                            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void reply(post); } }}
                            placeholder={guest ? 'Sign in to reply…' : 'Write a helpful reply…'}
                            maxLength={2000}
                          />
                        </label>
                        <Button variant="soft" iconRight={<Send size={14} />} disabled={busy === post.id || (drafts[post.id] || '').trim().length < 2} onClick={() => void reply(post)}>Reply</Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>

        <aside className="discuss-rail" aria-label="Discussion details">
          <Card className="rail-card">
            <p className="eyebrow">Campfire rules</p>
            <ol className="rules">
              {RULES.map(([rule, why]) => (
                <li key={rule}><b>{rule}</b> {why}</li>
              ))}
            </ol>
          </Card>
          <Card className="rail-card">
            <p className="eyebrow">Busy places</p>
            {trending.length ? (
              <div className="rail-topics">
                {trending.map((topic) => (
                  <button key={topic.id} type="button" className={cx('rail-topic', topicFilter === topic.id && 'active')} onClick={() => setTopicFilter(topicFilter === topic.id ? '' : topic.id)}>
                    <span>{topic.title}</span>
                    <small>{topic.count} post{topic.count === 1 ? '' : 's'}</small>
                  </button>
                ))}
              </div>
            ) : <p className="muted">Post the first doubt — the feed learns what you are stuck on.</p>}
          </Card>
          <Card className="rail-card">
            <p className="eyebrow">Earn +20 XP</p>
            <p className="muted">Answer a doubt in your strong subject, or share a question that tripped you up. The campfire notices both.</p>
          </Card>
        </aside>
      </div>
    </>
  );
}
