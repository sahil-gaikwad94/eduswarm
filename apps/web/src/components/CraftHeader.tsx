/**
 * Craft workspace header: world-aware eyebrow, `Read | Build` segmented pill
 * and the Read filter rail.
 *
 * The pill carries its own layoutId and the Craft spring (420/32/0.8) so it
 * matches Practice's `Drills | Timed papers` feel rather than the shared
 * Segmented pop.
 */
import { motion } from 'framer-motion';
import { Lock, SlidersHorizontal } from 'lucide-react';
import { cx } from '../lib/format';
import { CRAFT_FILTERS, type CraftFilterId } from '../features/craft/read/model';

export type CraftMode = 'read' | 'build';

const CRAFT_PILL = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 } as const;

export type CraftHeaderProps = {
  mode: CraftMode;
  onModeChange: (mode: CraftMode) => void;
  worldName: string;
  onOpenInstructions: () => void;
  filter: CraftFilterId;
  onFilterChange: (filter: CraftFilterId) => void;
  guest?: boolean;
};

const MODES = ['read', 'build'] as const;

export function CraftHeader({ mode, onModeChange, worldName, onOpenInstructions, filter, onFilterChange, guest }: CraftHeaderProps) {
  // Radiogroup keyboard contract (same as the app's other segmented controls):
  // arrows move + select, Home/End jump, one tab stop.
  const onModeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = MODES.indexOf(mode);
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % MODES.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + MODES.length) % MODES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = MODES.length - 1;
    if (next === null) return;
    event.preventDefault();
    onModeChange(MODES[next]);
    event.currentTarget.querySelector<HTMLElement>(`[data-mode="${MODES[next]}"]`)?.focus();
  };
  return (
    <header className="craft-header">
      <div className="craft-header-row">
        <span className="craft-eyebrow" title={`Craft · ${worldName}`}>
          Craft <i aria-hidden>·</i> <b>{worldName}</b>
        </span>

        <div className="craft-mode-switch" role="radiogroup" aria-label="Craft workspace mode" onKeyDown={onModeKeyDown}>
          {MODES.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={mode === item}
              tabIndex={mode === item ? 0 : -1}
              data-mode={item}
              className={cx('craft-mode-btn', mode === item && 'active')}
              onClick={() => onModeChange(item)}
            >
              <span>{item}</span>
              {mode === item && <motion.span layoutId="craft-mode-pill" className="craft-mode-thumb" transition={CRAFT_PILL} aria-hidden />}
            </button>
          ))}
        </div>

        <div className="craft-header-tools">
          {mode === 'read' && (
            <button
              type="button"
              className="icon-btn craft-instructions-trigger"
              onClick={onOpenInstructions}
              title="Adjust feed instructions"
              aria-label="Adjust feed instructions"
            >
              <SlidersHorizontal size={15} />
            </button>
          )}
        </div>
      </div>

      {mode === 'read' && (
        <div className="craft-filter-rail" role="group" aria-label="Filter the edition">
          {CRAFT_FILTERS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={cx('craft-filter-chip', filter === entry.id && 'active')}
              aria-pressed={filter === entry.id}
              onClick={() => onFilterChange(entry.id)}
            >
              {guest && entry.guestBlocked && <Lock size={10} aria-hidden />}
              {entry.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
