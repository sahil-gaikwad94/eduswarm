/** Boot + failure screens. The boot screen is the concept in one frame: a
 *  forming orb, a line of status, nothing else competing for attention. */
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useApp } from '../store';
import { Brand } from '../../components/Brand';
import { Orb } from '../../components/noosphere';
import { Button } from '../../components/ui';

const LINES = [
  'Spinning up your sky…',
  'Pulling ideas into orbit…',
  'Waking the swarm…',
  'Calibrating recall…',
];

export function BootScreen() {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    const timer = window.setInterval(() => setStep((value) => (value + 1) % LINES.length), 1500);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="boot" role="status" aria-live="polite">
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      >
        <Orb size={112} state="thinking" />
      </motion.div>
      <p className="boot-line">{LINES[step]}</p>
      <span className="boot-rule" aria-hidden><i /></span>
    </div>
  );
}

export function ErrorScreen() {
  const { error, retry } = useApp();
  return (
    <main className="boot" style={{ gap: 18 }}>
      <Brand sub={null} />
      <h1 style={{ fontSize: 'var(--text-2xl)', maxWidth: '18ch', textAlign: 'center' }}>Let’s get you back into orbit.</h1>
      <p className="dim" style={{ maxWidth: '46ch', textAlign: 'center', fontSize: 'var(--text-sm)' }}>
        {error || 'Something went wrong while loading your workspace.'}
      </p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}
