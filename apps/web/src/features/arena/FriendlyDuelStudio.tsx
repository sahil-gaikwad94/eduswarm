/**
 * Friendly Duel studio (Arena → Contests).
 *
 * Builds a zero-DB invite: (seed, world, format, pace) is the whole payload.
 * The dealt rounds are previewed with the same deterministic loader the
 * receiver runs, so the sender sees exactly the five rounds the link carries.
 * Sharing goes through the API's `/d/:seed` OpenGraph redirector because
 * WhatsApp crawlers never execute the SPA.
 */
import { useCallback, useEffect, useState } from 'react';
import { Copy, RefreshCw, Send, Swords, Ticket } from 'lucide-react';
import { API } from '../../lib/api';
import { universeById } from '../../lib/theme';
import { useToast } from '../../components/primitives';
import { cx } from '../../lib/format';
import type { DuelFormat, DuelPace, DuelWorld } from './duelParams';
import { duelRoundLabel, loadDuelRounds, type DuelRound } from './duelRounds';
import { generateDuelSeed } from './prng';

const WORLDS: Array<{ id: DuelWorld; label: string }> = [
  { id: 'gate-cs', label: 'GATE CSE' },
  { id: 'web-dev', label: 'Full-stack' },
  { id: 'ai-ml', label: 'AI / ML' },
];
const FORMATS: Array<{ id: DuelFormat; label: string; hint: string }> = [
  { id: 'mixed', label: 'Mixed 5', hint: 'recommended' },
  { id: 'flaw', label: 'Bug Autopsy', hint: 'find the line' },
  { id: 'trace', label: 'Trace Sprint', hint: 'predict output' },
  { id: 'concept', label: 'Concept Blitz', hint: 'MCQ + MSQ' },
];
const PACES: Array<{ id: DuelPace; label: string; hint: string }> = [
  { id: 'chill', label: 'Untimed', hint: 'think it through' },
  { id: 'blitz', label: '45s / round', hint: 'match pace' },
];

function ChipRow<T extends string>({
  label, options, value, onChange,
}: {
  label: string;
  options: Array<{ id: T; label: string; hint?: string }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="duel-studio-field">
      <span className="arena-spec-label">{label}</span>
      <div className="duel-studio-chips" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={value === option.id}
            className={cx('duel-studio-chip', value === option.id && 'active')}
            onClick={() => onChange(option.id)}
          >
            <b>{option.label}</b>
            {option.hint && <small>{option.hint}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FriendlyDuelStudio({ goal }: { goal: string }) {
  const { toast } = useToast();
  const initialWorld: DuelWorld = goal === 'web-dev' || goal === 'ai-ml' ? goal : 'gate-cs';
  const [world, setWorld] = useState<DuelWorld>(initialWorld);
  const [format, setFormat] = useState<DuelFormat>('mixed');
  const [pace, setPace] = useState<DuelPace>('blitz');
  const [seed, setSeed] = useState(generateDuelSeed);
  const [rounds, setRounds] = useState<DuelRound[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const deal = useCallback(() => {
    let alive = true;
    setLoading(true);
    setError('');
    loadDuelRounds({ seed, w: world, f: format })
      .then((items) => { if (alive) setRounds(items); })
      .catch((err: Error) => { if (alive) { setRounds(null); setError(err?.message || 'The rounds could not be dealt.'); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [seed, world, format]);

  useEffect(() => deal(), [deal]);

  const universe = universeById(world);
  // In dev API is '' (same-origin proxy): keep the shared link absolute.
  const shareOrigin = API || window.location.origin;
  const shareUrl = `${shareOrigin}/d/${seed}?w=${world}&f=${format}&p=${pace}`;
  const shareText = `Friendly Duel on EduSwarm · ${universe.title} · ${FORMATS.find((entry) => entry.id === format)?.label || format} · ${pace === 'blitz' ? 'Blitz 45s' : 'Untimed'}. Beat my run: ${shareUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  // Stay inside the SPA: App.tsx listens for this event and mounts the duel
  // shell. A `target="_blank"` anchor used to spawn a second tab (and on iOS,
  // a second browser scope) just to preview the invite.
  const openDuel = () => {
    const search = new URLSearchParams({ duel: seed, w: world, f: format, p: pace });
    window.dispatchEvent(new CustomEvent('eduswarm:open-duel', { detail: search.toString() }));
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ text: 'Duel link copied. Paste it in any group.', tone: 'success' });
    } catch {
      toast({ text: 'Copy is blocked here — long-press the link instead.', tone: 'error' });
    }
  };

  return (
    <section className="duel-studio" aria-labelledby="duel-studio-title">
      <header className="duel-studio-head">
        <div>
          <p className="eyebrow">Friendly Duel <i aria-hidden>·</i> zero signup</p>
          <h2 className="duel-studio-title" id="duel-studio-title">Send a duel on WhatsApp</h2>
          <p className="duel-studio-sub">
            Same five rounds for both of you, dealt from the seed. Nothing is stored until someone finishes a run.
          </p>
        </div>
        <span className="duel-studio-seal" aria-hidden><Ticket size={16} /></span>
      </header>

      <div className="duel-studio-grid">
        <ChipRow label="World" options={WORLDS} value={world} onChange={setWorld} />
        <ChipRow label="Format" options={FORMATS} value={format} onChange={setFormat} />
        <ChipRow label="Pace" options={PACES} value={pace} onChange={setPace} />
      </div>

      <div className="duel-studio-seed-row">
        <span className="duel-studio-seed">
          <span className="arena-spec-label">Seed</span>
          <b>#{seed}</b>
        </span>
        <button type="button" className="duel-studio-reroll" onClick={() => setSeed(generateDuelSeed())}>
          <RefreshCw size={14} aria-hidden /> Reroll
        </button>
        <span className="duel-studio-link" title={shareUrl}>{shareUrl.replace(/^https?:\/\//, '')}</span>
      </div>

      <div className="duel-studio-preview" aria-live="polite">
        <span className="arena-spec-label">The five rounds</span>
        {loading ? (
          <div className="duel-studio-loading" aria-busy="true">
            {Array.from({ length: 5 }, (_, i) => <span key={i} className="duel-studio-skel" />)}
          </div>
        ) : error ? (
          <p className="duel-studio-error">{error} <button type="button" className="link" onClick={() => deal()}>Retry</button></p>
        ) : (
          <ol className="duel-studio-rounds">
            {(rounds || []).map((round, i) => (
              <li key={`${round.type}:${round.id}`} className={cx('duel-studio-round', round.type)}>
                <span className="duel-studio-round-num">{i + 1}</span>
                <span>{duelRoundLabel(round)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="duel-studio-actions">
        <a className="btn btn-primary" href={whatsappHref} target="_blank" rel="noreferrer">
          <Send size={15} aria-hidden /> Share on WhatsApp
        </a>
        <button type="button" className="btn btn-secondary" onClick={() => void copyLink()}>
          <Copy size={15} aria-hidden /> Copy link
        </button>
        <button type="button" className="btn btn-ghost" onClick={openDuel}>
          <Swords size={15} aria-hidden /> Open duel
        </button>
      </div>
      <p className="duel-studio-fine">
        The WhatsApp preview is rendered by the API link, so it shows your score even before your friend taps it.
      </p>
    </section>
  );
}
