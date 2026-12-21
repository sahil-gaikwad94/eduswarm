/**
 * Craft Build: the Part 2 blueprint preview.
 *
 * The full studio (focus-zone editor, commit timeline, chaos mode) lands with
 * the Build engine; this surface already does real work: it stages a blueprint
 * from any Read card, lays out its commits, and lets the learner run code that
 * the article itself carries in the shared Web Worker sandbox. No dead
 * buttons, no fake progress.
 */
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Hammer, MessageCircle, TerminalSquare } from 'lucide-react';
import { InlineSandboxBlock } from '../../ask/InlineSandboxBlock';
import { SPRING } from '../../../motion/primitives';
import { cx, safeExternalHref } from '../../../lib/format';
import { buildableScore, extractCodeBlocks, type CraftCard } from '../read/model';

export type BuildPreviewProps = {
  card: CraftCard | null;
  candidates: CraftCard[];
  onPick: (card: CraftCard) => void;
  onBack: () => void;
  onOpen: (card: CraftCard) => void;
  onDiscuss: (card: CraftCard) => void;
};

export function BuildPreview({ card, candidates, onPick, onBack, onOpen, onDiscuss }: BuildPreviewProps) {
  if (!card) {
    return (
      <section className="craft-build-empty">
        <header className="craft-build-intro">
          <span className="craft-build-mark" aria-hidden><Hammer size={18} /></span>
          <div>
            <h2>Build from what you read</h2>
            <p>
              Every read can become a staged blueprint: commits, a contract and a runnable sandbox.
              Pick one from your edition to preview it.
            </p>
          </div>
        </header>
        {candidates.length ? (
          <ul className="craft-build-candidates">
            {candidates.map((item) => (
              <li key={item.id}>
                <button type="button" className="craft-build-candidate" onClick={() => onPick(item)}>
                  <span className="craft-build-candidate-main">
                    <b>{item.title}</b>
                    <small>{item.sourceName || item.company || 'Your edition'} · {item.tags.slice(0, 2).join(' · ') || 'reading'}</small>
                  </span>
                  <span className="craft-build-meter" aria-label={`Buildable ${Math.round(buildableScore(item) * 100)}%`}>
                    <i style={{ width: `${Math.round(buildableScore(item) * 100)}%` }} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="craft-build-none">
            Nothing in this edition is staged for building yet. Read a card and tap
            {' '}<b>Build this</b>{' '}to start one.
          </p>
        )}
      </section>
    );
  }

  const snippets = extractCodeBlocks(card);
  const steps = (card.insights.length ? card.insights : (card.sections || []).map((section) => `${section.heading}: ${section.body.slice(0, 120)}`)).slice(0, 6);
  const source = safeExternalHref(card.url);

  return (
    <motion.section
      className="craft-build-preview"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING.soft}
    >
      <header className="craft-build-preview-head">
        <button type="button" className="craft-action quiet" onClick={onBack}>
          <ArrowLeft size={13} aria-hidden /> All blueprints
        </button>
        <span className="craft-build-badge">Blueprint preview</span>
      </header>

      <h2 className="craft-build-title">{card.title}</h2>
      {card.summary && <p className="craft-build-summary">{card.summary}</p>}
      <div className="craft-build-tags">
        {(card.sourceName || card.company) && <span>{card.sourceName || card.company}</span>}
        {card.tags.slice(0, 5).map((tag) => <span key={tag}>{tag}</span>)}
        {source && (
          <a href={source} target="_blank" rel="noopener noreferrer">
            Source <ArrowUpRight size={11} aria-hidden />
          </a>
        )}
      </div>

      <div className="craft-build-commits">
        <h3><TerminalSquare size={14} aria-hidden /> Commits to land</h3>
        {steps.length ? (
          <ol>
            {steps.map((step, index) => (
              <li key={index}>
                <span className="craft-build-commit-id">Commit {String(index + 1).padStart(2, '0')}</span>
                <span className="craft-build-commit-text">{step}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="craft-build-none">This card does not carry a contract yet. Ask the Dean to turn it into a project brief.</p>
        )}
        <p className="craft-build-note">
          Preview only: the studio editor, tests and verified export open when a lab is started from this blueprint.
        </p>
      </div>

      {snippets.length > 0 && (
        <div className="craft-build-snippets">
          <h3>Run what the article shows</h3>
          <p className="craft-build-note">Executed in your browser's Web Worker sandbox — nothing runs on the server.</p>
          {snippets.map((snippet, index) => (
            <InlineSandboxBlock
              key={`${snippet.language}-${index}`}
              language={snippet.language}
              code={snippet.code}
              title={`Snippet ${index + 1} · ${snippet.language}`}
              defaultOpen={index === 0}
            />
          ))}
        </div>
      )}

      <footer className="craft-build-actions">
        <button type="button" className="craft-action quiet" onClick={() => onOpen(card)}>Open the reading</button>
        <button type="button" className={cx('craft-action', 'gold')} onClick={() => onDiscuss(card)}>
          <MessageCircle size={12} aria-hidden /> Ask the Dean to scope it
        </button>
      </footer>
    </motion.section>
  );
}
