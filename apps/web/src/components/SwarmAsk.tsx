/** The "ask" capsule — a fake input that hands off to the swarm with context.
 *  Used on Orbit (with the current chapter) and inside Chapter pages. */
import { useState } from 'react';
import { ArrowUp, Sparkles } from 'lucide-react';
import { useApp } from '../app/store';
import { Orb } from './noosphere';

export function SwarmAsk({ topicId, topicTitle, compact }: { topicId?: string; topicTitle?: string; compact?: boolean }) {
  const { openChat, guest, openSignIn } = useApp();
  const [value, setValue] = useState('');

  const send = () => {
    if (guest) { openSignIn(true); return; }
    const prompt = value.trim();
    openChat({ topicId, passage: prompt || (topicTitle ? `Explain ${topicTitle} the way you would to someone who is nervous about it.` : undefined) });
    setValue('');
  };

  return (
    <form
      className={compact ? 'swarm-ask compact' : 'swarm-ask'}
      onSubmit={(event) => { event.preventDefault(); send(); }}
      aria-label="Ask the swarm"
    >
      <span className="swarm-ask-orb" aria-hidden><Orb size={compact ? 24 : 30} state="idle" /></span>
      <label className="sr-only" htmlFor="swarm-ask-input">Ask the swarm</label>
      <input
        id="swarm-ask-input"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={topicTitle ? `Ask about ${topicTitle.slice(0, 28)}${topicTitle.length > 28 ? '…' : ''}` : 'Ask the swarm anything…'}
        autoComplete="off"
      />
      <button type="submit" className="swarm-ask-send" aria-label={value ? 'Send to the swarm' : 'Open the swarm'}>
        {value ? <ArrowUp size={16} /> : <Sparkles size={15} />}
      </button>
    </form>
  );
}
