/**
 * Mistakes — rematches. Every wrong answer becomes a repair: see what you
 * chose, why it was wrong, and the three-minute lesson that fixes the pattern.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Layers, Lock, Trash2, Wrench } from 'lucide-react';
import { preselectPractice, useApp } from '../app/store';
import { apiDelete, apiGet, apiPost } from '../lib/api';
import { loadCatalog, type CatalogQuestion } from '../lib/catalog';
import { timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { Sheet } from '../motion/primitives';
import { Button, Card, Empty, Skeleton, useToast } from '../components/primitives';
import { PlainText } from '../components/RichText';
import { ArtStage } from '../components/ArtStage';

type Mistake = {
  id: string; questionId: string; topicId: string; subject: string; topic: string; question: string;
  learnerAnswer: string; correctAnswer: string; explanation: string; misconception?: string; createdAt: string; source?: string;
};
type Repair = { title: string; steps: string[]; questionId: string; topic: string };

export function Mistakes() {
  const { goal, guest, openSignIn, navigate } = useApp();
  const { toast } = useToast();
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [loadError, setLoadError] = useState('');
  const [bank, setBank] = useState<CatalogQuestion[]>([]);
  const [loading, setLoading] = useState(!guest);
  const [repair, setRepair] = useState<Repair | null>(null);
  const [repairBusy, setRepairBusy] = useState(false);
  const [minted, setMinted] = useState<Set<string>>(new Set());
  const [mintBusy, setMintBusy] = useState<string | null>(null);

  const mintCard = async (mistake: Mistake) => {
    if (mintBusy || minted.has(mistake.id)) return;
    setMintBusy(mistake.id);
    try {
      await apiPost('/api/flashcards/mint', {
        cardKey: `${mistake.topicId}:repair:${mistake.questionId}`,
        topicId: mistake.topicId,
        question: `Recall cold: ${mistake.question}`,
        answer: mistake.misconception ? `${mistake.correctAnswer} — trap: ${mistake.misconception}` : mistake.correctAnswer,
      });
      setMinted((prev) => new Set(prev).add(mistake.id));
      toast({ text: 'Repair card added to your SRS deck.', icon: <Layers size={16} /> });
    } catch (e) {
      toast({ text: (e as Error).message || 'That card could not be minted.', tone: 'error' });
    } finally {
      setMintBusy(null);
    }
  };

  const load = useCallback(() => {
    if (guest) return;
    setLoading(true);
    setLoadError('');
    apiGet('/api/mistakes')
      .then((data) => setMistakes(data.mistakes || []))
      .catch((e: Error) => setLoadError(e?.message || 'Your rematches could not be loaded.'))
      .finally(() => setLoading(false));
  }, [guest]);

  useEffect(() => { load(); }, [load]);
  // The bank carries the authored explanation; older entries may hold a generic one.
  useEffect(() => { loadCatalog(goal).then(setBank).catch(() => {}); }, [goal]);

  const groups = useMemo(() => {
    const map = new Map<string, Mistake[]>();
    for (const mistake of mistakes) {
      const key = mistake.subject || 'General';
      map.set(key, [...(map.get(key) || []), mistake]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [mistakes]);

  const remove = async (id: string) => {
    setMistakes((items) => items.filter((item) => item.id !== id));
    haptic('select');
    await apiDelete(`/api/mistakes/${id}`).catch(() => {});
    toast({ text: 'Removed from rematches.', icon: <Check size={16} /> });
  };

  const openRepair = async (mistake: Mistake) => {
    if (repairBusy) return;
    setRepairBusy(true);
    try {
      setRepair(await apiPost(`/api/mistakes/${mistake.id}/repair`));
    } catch (e) {
      toast({ text: (e as Error).message || 'We could not build that repair lesson.', tone: 'error' });
    } finally {
      setRepairBusy(false);
    }
  };

  const why = (mistake: Mistake) => bank.find((question) => question.id === mistake.questionId)?.explanation || mistake.explanation;

  return (
    <>
      <ArtStage art="rematch" view="right" className="practice-stage">
        <div className="stage-content practice-hero">
          <div className="practice-hero-text">
            <p className="stage-eyebrow">Rematch, not regret</p>
            <h1 className="stage-title">Rematches</h1>
            <p className="stage-sub">Every wrong answer becomes a targeted next step: name the assumption that failed, try a smaller example, retry the pattern.</p>
          </div>
          <p className="stage-num">{mistakes.length}<span>to rematch</span></p>
          <div className="stage-chips">
            <span className="stage-chip"><Wrench size={15} /> {mistakes.length} to rematch</span>
            <span className="stage-chip"><Check size={15} /> {groups.length} subject{groups.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      </ArtStage>

      {guest ? (
        <Card>
          <Empty
            icon={<Lock size={26} />}
            title="Rematches need an account"
            text="Sign in and every wrong answer from skirmishes and boss fights lands here with a repair lesson."
            action={<Button onClick={() => openSignIn(true)}>Sign in free</Button>}
          />
        </Card>
      ) : loading ? (
        <div className="mistake-list" aria-busy="true" aria-label="Loading your notebook">
          <Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" />
        </div>
      ) : loadError ? (
        <Card>
          <Empty
            icon={<Wrench size={26} />}
            title="Rematches could not be loaded"
            text={loadError}
            action={<Button variant="secondary" onClick={load}>Retry</Button>}
          />
        </Card>
      ) : mistakes.length === 0 ? (
        <Card>
          <Empty
            icon={<Check size={26} />}
            title="No rematches pending"
            text="Miss a question in a skirmish or a boss fight and it will wait here with the fix."
            action={<Button onClick={() => { preselectPractice('drills'); navigate('practice'); }}>Open drills</Button>}
          />
        </Card>
      ) : (
        <div className="mistake-groups">
          {groups.map(([subject, items]) => (
            <section key={subject} aria-label={subject}>
              <div className="section-head">
                <div>
                  <p className="eyebrow">{items.length} missed</p>
                  <h2>{subject}</h2>
                </div>
              </div>
              <div className="mistake-list">
                {items.map((mistake) => (
                  <Card className="mistake-card" key={mistake.id}>
                    <div className="mistake-head">
                      <span className="pill pill-accent">{mistake.topic}</span>
                      {mistake.source === 'mock-exam' && <span className="pill pill-warning">From a boss fight</span>}
                      <span className="grow" />
                      <small className="dim">{timeAgo(mistake.createdAt)}</small>
                    </div>
                    <h3><PlainText text={mistake.question} /></h3>
                    <div className="mistake-answers">
                      <div className="answer wrong">
                        <small>You chose</small>
                        <b><PlainText text={mistake.learnerAnswer} /></b>
                      </div>
                      <div className="answer right">
                        <small>Correct</small>
                        <b><PlainText text={mistake.correctAnswer} /></b>
                      </div>
                    </div>
                    <p className="mistake-why"><b>Why:</b> <PlainText text={why(mistake)} /></p>
                    {mistake.misconception && <p className="muted mistake-trap"><b>Watch for:</b> <PlainText text={mistake.misconception} /></p>}
                    {minted.has(mistake.id) && <p><span className="sky-stamp sky-stamp-gold sky-retry-stamp">In your deck · stamped</span></p>}
                    <div className="mistake-actions">
                      <Button size="sm" variant="soft" icon={<Wrench size={15} />} aria-disabled={repairBusy} onClick={() => void openRepair(mistake)}>Repair lesson</Button>
                      <Button
                        size="sm"
                        variant={minted.has(mistake.id) ? 'secondary' : 'ghost'}
                        icon={minted.has(mistake.id) ? <Check size={15} /> : <Layers size={15} />}
                        disabled={minted.has(mistake.id) || mintBusy === mistake.id}
                        onClick={() => void mintCard(mistake)}
                      >
                        {minted.has(mistake.id) ? 'In your deck' : mintBusy === mistake.id ? 'Minting…' : 'Mint cloze card'}
                      </Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 size={15} />} onClick={() => void remove(mistake.id)}>Remove</Button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Sheet
        open={Boolean(repair)}
        onClose={() => setRepair(null)}
        title={repair?.title}
        eyebrow="Three-minute repair"
        footer={(
          <Button iconRight={<ArrowRight size={16} />} onClick={() => { setRepair(null); preselectPractice('drills'); navigate('practice'); }}>
            Practise this pattern
          </Button>
        )}
      >
        {repair && (
          <ol className="repair-steps">
            {repair.steps.map((step) => <li key={step}><PlainText text={step} /></li>)}
          </ol>
        )}
      </Sheet>
    </>
  );
}
