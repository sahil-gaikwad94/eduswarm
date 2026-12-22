/**
 * Full-bleed arrival shell for `?duel=` links.
 *
 * Phase 2B Step 1 lands incoming invite links here before Landing or app
 * boot. The full 5-round duel player ships with the Friendly Duels step; this
 * shell is honest about that and offers a clean way into the Arena, so a
 * shared link never dead-ends on Landing.
 */
import { ArrowRight, Swords } from 'lucide-react';
import { universeById } from '../../lib/theme';
import type { DuelParams } from './duelParams';

const FORMAT_LABEL: Record<DuelParams['f'], string> = {
  mixed: 'Mixed 5',
  flaw: 'Bug Autopsy',
  trace: 'Trace Sprint',
  concept: 'Concept Blitz',
};

export function DuelArena({ params, onExitToApp }: { params: DuelParams; onExitToApp: () => void }) {
  const universe = universeById(params.w);
  return (
    <div className="duel-full">
      <div className="duel-full-inner">
        <div className="arena-ticket-wrap animate-rise">
          <article className="arena-ticket duel-ticket">
            <header className="duel-ticket-head">
              <span className="arena-ticket-eyebrow">
                Friendly Duel <i aria-hidden>·</i> {universe.title.toUpperCase()}
              </span>
              <span className="duel-ticket-seal" aria-hidden><Swords size={16} /></span>
              <h1 className="duel-ticket-title">You’ve been challenged</h1>
              <p className="duel-ticket-sub">
                A friend sent you a friendly duel ticket. No signup needed to look around.
              </p>
            </header>

            <div className="arena-spec-grid duel-ticket-specs">
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Rounds</span>
                <span className="arena-spec-val">5</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Format</span>
                <span className="arena-spec-val">{FORMAT_LABEL[params.f]}</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Pace</span>
                <span className="arena-spec-val">{params.p === 'blitz' ? 'Blitz 45s' : 'Untimed'}</span>
              </div>
              <div className="arena-spec-cell">
                <span className="arena-spec-label">Seed</span>
                <span className="arena-spec-val">#{params.seed}</span>
              </div>
            </div>

            <div className="arena-ticket-perf" aria-hidden />
            <div className="duel-ticket-body">
              <p>
                Live Friendly Duels are opening soon. The Arena is already open:
                try a <b>3-Min Surge</b>, a <b>Concept Check</b>, a <b>Bug Autopsy</b>,
                or <b>Trace &amp; Predict</b>.
              </p>
              <button type="button" className="btn btn-primary duel-ticket-cta" onClick={onExitToApp}>
                Enter EduSwarm Arena <ArrowRight size={16} aria-hidden />
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
