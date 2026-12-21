/**
 * Feed Instructions: a natural-language tuner for the Read stream.
 *
 * Saved through PUT /api/craft/read/instructions; the caller re-ranks the feed
 * afterwards. Preset chips are illustrative seeds (not an enum): they only
 * append text the learner can edit or delete.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { Button } from '../../../components/primitives';
import { SPRING } from '../../../motion/primitives';
import { cx } from '../../../lib/format';
import { useDialogFocus } from './dialog';

const MAX_INSTRUCTIONS = 4000;

const PRESETS = [
  'Focus on distributed systems architectures',
  'Show junior backend roles in remote zones',
  'Strip introductory web tutorial content',
  'Prioritize foundational paper implementations',
];

export type FeedInstructionsModalProps = {
  open: boolean;
  initialValue: string;
  saving?: boolean;
  error?: string;
  goalLabel?: string;
  onClose: () => void;
  onSave: (instructions: string) => void;
};

export function FeedInstructionsModal({ open, initialValue, saving, error, goalLabel, onClose, onSave }: FeedInstructionsModalProps) {
  const [value, setValue] = useState(initialValue);
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, panelRef, onClose);

  useEffect(() => { if (open) setValue(initialValue); }, [open, initialValue]);

  const append = (preset: string) => {
    setValue((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return preset;
      if (trimmed.includes(preset)) return prev;
      const next = `${trimmed.replace(/[.\s]+$/, '')}. ${preset}`;
      return next.slice(0, MAX_INSTRUCTIONS);
    });
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="craft-instructions-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="craft-instructions-title"
            className="craft-instructions"
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={SPRING.snappy}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="craft-instructions-head">
              <span className="craft-instructions-icon" aria-hidden><SlidersHorizontal size={16} /></span>
              <div>
                <h2 id="craft-instructions-title">Feed instructions</h2>
                <p>
                  Tell the edition what to surface{goalLabel ? ` for ${goalLabel}` : ''}. Plain language works:
                  topics, roles, architectures, what to skip.
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close feed instructions">
                <X size={15} />
              </button>
            </header>

            <label className="sr-only" htmlFor="craft-instructions-input">Feed instructions</label>
            <textarea
              id="craft-instructions-input"
              className="textarea craft-instructions-input"
              rows={5}
              maxLength={MAX_INSTRUCTIONS}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="e.g. Surface systems programming case studies and backend roles in Node.js/Go…"
            />
            <div className="craft-instructions-count">
              <span>{value.length.toLocaleString()} / {MAX_INSTRUCTIONS.toLocaleString()}</span>
              <span className="craft-instructions-hint"><Sparkles size={11} aria-hidden /> Recommendations adapt on the next load.</span>
            </div>

            <div className="craft-preset-chips" aria-label="Quick prompts">
              {PRESETS.map((preset) => (
                <button key={preset} type="button" className="craft-preset" onClick={() => append(preset)}>
                  + {preset}
                </button>
              ))}
            </div>

            {error && <p className="craft-instructions-error" role="alert">{error}</p>}

            <footer className="craft-instructions-foot">
              <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button size="sm" onClick={() => onSave(value.trim())} disabled={saving}>
                {saving ? 'Saving…' : 'Save instructions'}
              </Button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
