/**
 * Shared kits sheet — preserves the old Quests tab's kit list, fork, share
 * and place-quiz shortcuts behind `?kitSlug=` deep links and the Arena.
 * Kits are account-bound, so guests get a clear sign-in offer instead of a
 * 401 error; place quizzes stay reachable through the runner.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Layers, Plus, Target } from 'lucide-react';
import { useApp } from '../../app/store';
import { apiGet, apiPost } from '../../lib/api';
import { cx } from '../../lib/format';
import { Sheet } from '../../motion/primitives';
import { Button, Card, Empty, Skeleton, useToast } from '../../components/primitives';

type Kit = { id: string; slug: string; title: string; topicId: string; authorName: string; forkCount: number; cards: unknown[] };

export function KitsSheet({
  open, slug, onClose, onStartQuiz,
}: {
  open: boolean;
  slug: string;
  onClose: () => void;
  onStartQuiz: (topicId: string) => void;
}) {
  const { guest, topics, selected, refresh, openSignIn } = useApp();
  const { toast } = useToast();
  const [kits, setKits] = useState<Kit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shareTopic, setShareTopic] = useState(() => selected?.id || topics[0]?.id || '');
  const [shareTitle, setShareTitle] = useState('');
  const loadSeqRef = useRef(0);

  useEffect(() => { if (selected?.id) setShareTopic(selected.id); }, [selected?.id]);
  useEffect(() => { setShareTopic((prev) => prev || topics[0]?.id || ''); }, [topics]);

  const load = useCallback(() => {
    const seq = ++loadSeqRef.current;
    if (guest) { setKits([]); setError(''); setLoading(false); return; }
    setLoading(true);
    setError('');
    apiGet('/api/agora/kits')
      .then((data) => { if (seq === loadSeqRef.current) setKits(data.kits || []); })
      .catch((err: Error) => { if (seq === loadSeqRef.current) setError(err?.message || 'Shared kits could not be loaded.'); })
      .finally(() => { if (seq === loadSeqRef.current) setLoading(false); });
  }, [guest]);

  useEffect(() => { if (open) load(); }, [load, open]);

  const share = async () => {
    try {
      const data = await apiPost('/api/agora/kits', { topicId: shareTopic, title: shareTitle.trim() || undefined });
      toast({ text: `Kit shared: ${data.kit.title}`, tone: 'success' });
      setShareTitle('');
      load();
    } catch (err) {
      toast({ text: (err as Error)?.message || 'That kit could not be shared.', tone: 'error' });
    }
  };

  const fork = async (kit: Kit) => {
    try {
      const data = await apiPost(`/api/agora/kits/${encodeURIComponent(kit.slug)}/fork`, {});
      toast({ text: `Forked — ${data.minted} card${data.minted === 1 ? '' : 's'} minted into your deck.`, tone: 'success' });
      load();
      void refresh();
    } catch (err) {
      toast({ text: (err as Error)?.message || 'That kit could not be forked.', tone: 'error' });
    }
  };

  const objectives = topics;
  const highlighted = kits.find((kit) => kit.slug === slug);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={slug ? `Shared kit · ${slug}` : 'Shared repair kits'}
      eyebrow="Arena · Shared kits"
    >
      {guest ? (
        <Empty
          icon={<Layers size={26} />}
          title="Shared kits live in your account"
          text={slug
            ? `The link points to kit “${slug}”. Sign in free to preview it, fork it into your deck, or share your own repair deck.`
            : 'Sign in free to fork shared kits, share a repair deck, or start a place quiz from your deck.'}
          action={(
            <span className="row wrap" style={{ gap: 8 }}>
              <Button onClick={() => { onClose(); openSignIn(true); }}>Sign in free</Button>
              <Button variant="secondary" onClick={onClose}>Back to Arena</Button>
            </span>
          )}
        />
      ) : (
        <div className="agora-stack" style={{ marginTop: 0 }}>
          <Card className="agora-composer">
            <h3>Share a repair deck</h3>
            <div className="agora-composer-row">
              <label className="field">
                <span className="field-label">Place</span>
                <select className="select" value={shareTopic} onChange={(event) => setShareTopic(event.target.value)}>
                  {objectives.map((topic) => <option key={topic.id} value={topic.id}>{topic.module} · {topic.title}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Title (optional)</span>
                <input className="input" value={shareTitle} onChange={(event) => setShareTitle(event.target.value)} maxLength={160} placeholder="Complexity repair deck" />
              </label>
            </div>
            <Button icon={<Layers size={15} />} disabled={!shareTopic} onClick={() => void share()}>Share kit</Button>
          </Card>

          {loading ? (
            <div aria-busy="true"><Skeleton kind="card" /></div>
          ) : error ? (
            <Empty icon={<Layers size={24} />} title="Shared kits could not be loaded" text={error} action={<Button variant="secondary" onClick={load}>Retry</Button>} />
          ) : kits.length === 0 ? (
            <Empty icon={<Layers size={24} />} title="No shared kits yet" text="Share the first repair deck from a place you just lit." />
          ) : (
            <div className="arena-kit-list">
              {highlighted && (
                <p className="arena-inline-note">This link points to “{highlighted.title}” by {highlighted.authorName}.</p>
              )}
              {kits.map((kit) => (
                <div className={cx('arena-kit-row', kit.slug === slug && 'highlight')} key={kit.id} data-slug={kit.slug}>
                  <div>
                    <h3>{kit.title}</h3>
                    <p>by {kit.authorName} · {(kit.cards || []).length} cards · forked {kit.forkCount}×</p>
                  </div>
                  <span className="row wrap" style={{ gap: 6 }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(`${window.location.origin}/?kitSlug=${encodeURIComponent(kit.slug)}`);
                          toast({ text: 'Kit link copied — anyone with it lands here.', tone: 'success' });
                        } catch { toast({ text: 'Copy failed — the kit is listed in this sheet.', tone: 'error' }); }
                      }}
                    >
                      Copy link
                    </Button>
                    <Button variant="soft" size="sm" icon={<Plus size={14} />} onClick={() => void fork(kit)}>Fork to my deck</Button>
                    <Button size="sm" icon={<Target size={14} />} onClick={() => onStartQuiz(kit.topicId)}>Start quiz</Button>
                  </span>
                </div>
              ))}
            </div>
          )}

          <h2>Place quizzes</h2>
          <p className="muted" style={{ margin: 0 }}>Every place quiz from your current universe — start one now.</p>
          <div className="arena-kit-list">
            {objectives.map((topic) => (
              <div className="arena-kit-row" key={topic.id}>
                <div>
                  <h3>{topic.title}</h3>
                  <p>{topic.module} · {topic.minutes} min</p>
                </div>
                <Button size="sm" icon={<Target size={14} />} onClick={() => onStartQuiz(topic.id)}>Start quiz</Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
