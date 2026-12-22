/**
 * Arena workspace header: world-aware eyebrow, `Practice | Contests`
 * segmented pill and the sound mute utility.
 *
 * The pill owns `layoutId="arena-mode-pill"` and the Arena spring
 * (420/32/0.8), matching CraftHeader's contract: borderless thumb, radiogroup
 * keyboard support, one tab stop.
 */
import { motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { cx } from '../lib/format';

export type ArenaMode = 'practice' | 'contests';

const ARENA_PILL = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 } as const;
const MODES: ArenaMode[] = ['practice', 'contests'];

export type ArenaHeaderProps = {
  mode: ArenaMode;
  onModeChange: (mode: ArenaMode) => void;
  worldName: string;
  muted: boolean;
  onToggleMute: () => void;
};

export function ArenaHeader({ mode, onModeChange, worldName, muted, onToggleMute }: ArenaHeaderProps) {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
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
    <header className="arena-header">
      <div className="arena-header-row">
        <span className="arena-eyebrow" title={`Arena · ${worldName}`}>
          Arena <i aria-hidden>·</i> <b>{worldName}</b>
        </span>

        <div className="arena-mode-switch" role="radiogroup" aria-label="Arena mode" onKeyDown={onKeyDown}>
          {MODES.map((item) => {
            const active = mode === item;
            return (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                data-mode={item}
                className={cx('arena-mode-btn', active && 'active')}
                onClick={() => onModeChange(item)}
              >
                <span>{item === 'practice' ? 'Practice' : 'Contests'}</span>
                {active && <motion.span layoutId="arena-mode-pill" className="arena-mode-thumb" transition={ARENA_PILL} aria-hidden />}
              </button>
            );
          })}
        </div>

        <div className="arena-header-tools">
          <button
            type="button"
            className="arena-mute-btn"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute Arena sounds' : 'Mute Arena sounds'}
            title={muted ? 'Sounds off' : 'Sounds on'}
          >
            {muted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />}
          </button>
        </div>
      </div>
    </header>
  );
}
