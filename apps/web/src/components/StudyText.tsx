/**
 * <StudyText> — one chapter section, laid out as a page instead of a slab.
 *
 * Prose goes through `studyBlocks` and comes out as typed blocks: a lead, short
 * paragraphs, example cards and exam/note/trap callouts. Anything the author
 * already structured (headings, lists, tables, quotes, code) is handed to
 * RichText so real markdown is never flattened.
 */
import { AlertTriangle, Compass, Lightbulb, Sparkles } from 'lucide-react';
import { cx } from '../lib/format';
import { studyBlocks } from '../lib/study';
import { InlineText, RichText } from './RichText';

const TONE_ICON = {
  note: <Lightbulb size={14} />,
  exam: <Compass size={14} />,
  trap: <AlertTriangle size={14} />,
};

export function StudyText({ body }: { body: string }) {
  const blocks = studyBlocks(body);
  if (!blocks) return <RichText text={body} className="chapter-prose" />;

  return (
    <div className="study-blocks">
      {blocks.map((block, i) => {
        if (block.kind === 'lead') {
          return <p key={i} className="study-lead"><InlineText text={block.text} /></p>;
        }
        if (block.kind === 'para') {
          return <p key={i} className="study-para"><InlineText text={block.text} /></p>;
        }
        if (block.kind === 'example') {
          return (
            <div key={i} className="study-example">
              <span className="study-tag"><Sparkles size={13} /> Example</span>
              <p><InlineText text={block.text} /></p>
            </div>
          );
        }
        if (block.kind === 'callout') {
          return (
            <div key={i} className={cx('study-callout', block.tone)}>
              <span className="study-tag">{TONE_ICON[block.tone]} {block.label}</span>
              <p><InlineText text={block.text} /></p>
            </div>
          );
        }
        return (
          <ol key={i} className="study-points">
            {block.items.map((item, j) => (
              <li key={j}>
                <span className="study-point-num" aria-hidden>{j + 1}</span>
                <p><InlineText text={item} /></p>
              </li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}
