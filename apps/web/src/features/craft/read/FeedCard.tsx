/**
 * One editorial card in the Craft Read stream.
 *
 * Presentational: it owns no decisions. Classification, ranking copy and the
 * buildable heuristic come from `model.ts`; the page owns save/less/undo so a
 * card can collapse and come back without losing its place in the edition.
 */
import { motion } from 'framer-motion';
import { ArrowUpRight, Bookmark, BookmarkCheck, Briefcase, Hammer, MapPin, MessageCircle } from 'lucide-react';
import { cx, safeExternalHref, timeAgo } from '../../../lib/format';
import type { Topic } from '../../../lib/api';
import { BUILDABLE_THRESHOLD, buildableScore, kindLabel, whyForYou, type CraftCard } from './model';

export type FeedCardProps = {
  card: CraftCard;
  topics: Topic[];
  universeTitle: string;
  collapsing?: boolean;
  onOpen: (card: CraftCard) => void;
  onSave: (card: CraftCard) => void;
  /** Returns false when the action was blocked (guest sign-in) and the card
   *  must stay exactly where it is. */
  onLess: (card: CraftCard) => boolean;
  onDiscuss: (card: CraftCard) => void;
  onBuild: (card: CraftCard) => void;
};

export function FeedCard({ card, topics, universeTitle, collapsing, onOpen, onSave, onLess, onDiscuss, onBuild }: FeedCardProps) {
  const why = whyForYou(card, { universeTitle, topics });
  const buildable = buildableScore(card);
  const applyUrl = card.kind === 'job' ? safeExternalHref(card.url) : undefined;

  return (
    <motion.article
      layout
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.09 }}
      className={cx('craft-card', `craft-card-${card.kind}`, collapsing && 'is-leaving')}
      onClick={() => {
        // Selecting the summary text must not yank the reader open.
        if (String(window.getSelection()?.toString() || '').trim()) return;
        onOpen(card);
      }}
    >
      <div className="craft-card-inner">
        <div className="craft-card-eyebrow">
          <span className="craft-card-kind">
            {card.kind === 'job' ? <Briefcase size={11} aria-hidden /> : null}
            {kindLabel(card.kind)}
            {card.status && card.status !== 'ready' ? <i className="craft-card-status">{card.status === 'pending' ? 'writing' : card.status}</i> : null}
          </span>
          {why && <span className="craft-card-why">{why}</span>}
        </div>

        <h3 className="craft-card-title">
          <button type="button" onClick={(event) => { event.stopPropagation(); onOpen(card); }}>
            {card.title}
          </button>
        </h3>

        {card.summary && <p className="craft-card-summary">{card.summary}</p>}

      {card.previewMedia && card.previewMedia.length > 0 && (
        <div className="craft-media-strip" aria-label="Preview media">
          {card.previewMedia.map((src, index) => (
            <img key={`${src}-${index}`} src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          ))}
        </div>
      )}

        {(card.kind === 'job' || card.kind === 'field_note') && (
          <div className="craft-card-meta">
            {card.kind === 'job' ? (
              <>
                {card.location && <span><MapPin size={11} aria-hidden /> {card.location}</span>}
                {card.remote && <span>Remote</span>}
                {card.employmentType && <span>{card.employmentType}</span>}
                {card.salary && <span>{card.salary}</span>}
              </>
            ) : (
              <>
                {card.readingMinutes ? <span>{card.readingMinutes} min</span> : null}
                {card.depth ? <span>{card.depth}</span> : null}
                {card.periodKey ? <span>{card.periodKey}</span> : null}
              </>
            )}
          </div>
        )}

        <div className="craft-card-foot">
          <div className="craft-card-actions">
            {card.kind === 'field_note' ? (
              <button type="button" className="craft-action gold" onClick={(event) => { event.stopPropagation(); onOpen(card); }}>
                Read full guide
              </button>
            ) : card.kind === 'job' ? (
              applyUrl ? (
                <a className="craft-action good" href={applyUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
                  Apply <ArrowUpRight size={12} aria-hidden />
                </a>
              ) : null
            ) : buildable >= BUILDABLE_THRESHOLD ? (
              <button type="button" className="craft-action good-soft" onClick={(event) => { event.stopPropagation(); onBuild(card); }}>
                <Hammer size={12} aria-hidden /> Build this
              </button>
            ) : null}
            <button type="button" className="craft-action quiet" onClick={(event) => { event.stopPropagation(); onDiscuss(card); }}>
              <MessageCircle size={12} aria-hidden /> Ask the Dean
            </button>
          </div>
          <div className="craft-card-tools">
            {card.publishedAt && <span className="craft-card-time">{timeAgo(card.publishedAt)}</span>}
            <button
              type="button"
              className={cx('craft-tool', card.saved && 'is-saved')}
              aria-pressed={card.saved}
              aria-label={card.saved ? 'Remove from saved' : 'Save for later'}
              title={card.saved ? 'Saved' : 'Save'}
              onClick={(event) => { event.stopPropagation(); onSave(card); }}
            >
              {card.saved ? <BookmarkCheck size={15} aria-hidden /> : <Bookmark size={15} aria-hidden />}
            </button>
            <button
              type="button"
              className="craft-tool quiet"
              title="Show fewer cards like this"
              onClick={(event) => { event.stopPropagation(); onLess(card); }}
            >
              Less like this
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
