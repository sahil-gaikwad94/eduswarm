/** Sign-in sheet: raised by any write while browsing as a guest. */
import { Check, Flame, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '../store';
import { Sheet } from '../../components/ui';
import { Button } from '../../components/ui';
import { Orb } from '../../components/noosphere';

const PERKS = [
  { icon: <Flame size={15} />, text: 'Daily streak and XP that survive a closed tab' },
  { icon: <Trophy size={15} />, text: 'Mastery per chapter, mock scores and achievements' },
  { icon: <Sparkles size={15} />, text: 'Due reviews and every miss filed for a rematch' },
];

function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9l3.3-2.6Z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.7 9.4 6 12 6Z" />
    </svg>
  );
}

export function SignInSheet() {
  const { signInOpen, openSignIn, signIn, auth, user } = useApp();
  const demo = auth?.mode === 'demo';
  return (
    <Sheet
      open={signInOpen}
      onClose={() => openSignIn(false)}
      eyebrow="sign in"
      title={demo ? 'You are in demo mode' : 'Keep what you build'}
      footer={!demo ? <p className="dim" style={{ fontSize: 12 }}>Free forever. No card, no trial clock.</p> : undefined}
    >
      <div className="signin">
        <div className="signin-orb" aria-hidden><Orb size={62} state="idle" /></div>
        <p className="dim signin-lead">
          {demo
            ? `This server runs without accounts, so everything is saved against a shared demo learner${user?.name ? ` (${user.name})` : ''}. Progress lives as long as the server does.`
            : 'Reading is free without an account. Sign in to keep the work you do here.'}
        </p>
        <ul className="signin-perks">
          {PERKS.map((perk) => <li key={perk.text}>{perk.icon}<span>{perk.text}</span></li>)}
        </ul>
        {demo ? (
          <Button block size="lg" icon={<Check size={16} />} onClick={signIn}>Continue as {user?.name || 'Demo Learner'}</Button>
        ) : (
          <Button block size="lg" variant="ink" icon={<GoogleMark />} onClick={signIn}>Continue with Google</Button>
        )}
      </div>
    </Sheet>
  );
}
