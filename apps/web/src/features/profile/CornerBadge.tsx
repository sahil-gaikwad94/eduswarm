/**
 * Corner badge editor (owner) and respect bubble (visitor).
 *
 * The hero itself renders the stamp through FramedAvatar's corner slot; these
 * pieces are the popover content: six one-tap vibe presets, a sanitized
 * 24-character custom line, quick stamp swaps for the owner, and a
 * one-tap "Respect" for public visitors.
 */
import { useEffect, useState } from 'react';
import { haptic } from '../../lib/haptics';
import { cx } from '../../lib/format';
import { CornerStampArt } from './FramedAvatar';
import type { CatalogItem } from './types';

export const VIBE_PRESETS = [
  'duel me coward',
  'debugging a ghost',
  '3am brainrot',
  'shipping on phone',
  'in flow',
  'touching grass',
] as const;

export function sanitizeVibe(input: string): string {
  return input.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}

export function CornerBadgeEditor({
  stampId, vibeText, stamps, onSaveVibe, onEquipStamp, busy,
}: {
  stampId: string | null;
  vibeText: string;
  stamps: CatalogItem[];
  onSaveVibe: (text: string) => Promise<void>;
  onEquipStamp: (id: string | null) => Promise<void>;
  busy?: boolean;
}) {
  const [draft, setDraft] = useState(vibeText);
  useEffect(() => setDraft(vibeText), [vibeText]);
  const clean = sanitizeVibe(draft);
  return (
    <div className="pf-corner-editor">
      <div className="pf-corner-preview">
        <span className="pf-corner-preview-art"><CornerStampArt id={stampId || 'stamp_smile_classic'} size={40} /></span>
        <div>
          <b>Corner badge</b>
          <small>{clean || 'No vibe set'}</small>
        </div>
      </div>
      <div>
        <p className="pf-atelier-label">One-tap vibe</p>
        <div className="pf-vibe-presets">
          {VIBE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={cx('pf-vibe-chip', clean === preset && 'selected')}
              disabled={busy}
              onClick={() => { setDraft(preset); haptic('select'); void onSaveVibe(preset); }}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>
      <label className="pf-vibe-input">
        <span className="pf-atelier-label">Your own line · {clean.length}/24</span>
        <span className="pf-vibe-input-row">
          <input
            className="input"
            value={draft}
            maxLength={24}
            placeholder="say something short"
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="button" className="btn btn-secondary" disabled={busy || clean === vibeText} onClick={() => void onSaveVibe(clean)}>Save</button>
        </span>
      </label>
      <div>
        <p className="pf-atelier-label">Corner stamps</p>
        <div className="pf-stamp-grid" role="radiogroup" aria-label="Corner stamp">
          <button type="button" role="radio" aria-checked={!stampId} className={cx('pf-stamp-cell', !stampId && 'selected')} onClick={() => void onEquipStamp(null)} disabled={busy}>
            <span className="pf-stamp-none" aria-hidden>—</span>
            <small>None</small>
          </button>
          {stamps.map((stamp) => (
            <button
              key={stamp.id}
              type="button"
              role="radio"
              aria-checked={stampId === stamp.id}
              className={cx('pf-stamp-cell', stampId === stamp.id && 'selected', !stamp.owned && 'locked')}
              disabled={busy || !stamp.owned}
              title={stamp.owned ? stamp.name : stamp.requirement.label}
              onClick={() => void onEquipStamp(stamp.id)}
            >
              <CornerStampArt id={stamp.id} size={24} />
              <small>{stamp.name}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RespectBubble({
  vibeText, respectCount, tapped, onRespect, busy,
}: {
  vibeText: string;
  respectCount: number;
  tapped: boolean;
  onRespect: () => Promise<void>;
  busy?: boolean;
}) {
  return (
    <div className="pf-respect">
      {vibeText && <p className="pf-respect-vibe">“{vibeText}”</p>}
      <button type="button" className="pf-respect-btn" onClick={() => void onRespect()} disabled={busy || tapped} aria-label={`Respect, ${respectCount} so far`}>
        <span aria-hidden>⚡</span> Respect <b>{respectCount}</b>
      </button>
      {tapped && <small className="pf-respect-note">Already tapped · come back tomorrow</small>}
    </div>
  );
}
