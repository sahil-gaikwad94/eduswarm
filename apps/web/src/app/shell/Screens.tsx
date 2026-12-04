/** Boot + failure screens. */
import { useEffect, useState } from 'react';
import { useApp } from '../store';
import { Brand } from '../../components/Brand';
import { Button, Card } from '../../components/primitives';

const LINES = [
  'Waking the party…',
  'The Dean is unrolling your map…',
  'The fact-checker is warming up…',
];

export function BootScreen() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStep((value) => (value + 1) % LINES.length), 1400);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="loader-inner">
        <img className="loader-hero" src={`${import.meta.env.BASE_URL}art/campfire.webp`} width={552} height={466} alt="" />
        <h1>eduSwarm</h1>
        <p>{LINES[step]}</p>
        <div className="loader-track" aria-hidden><i /></div>
      </div>
    </div>
  );
}

export function ErrorScreen() {
  const { error, retry } = useApp();
  return (
    <main className="screen">
      <Card className="screen-card">
        <div className="center"><Brand /></div>
        <h1>Let’s get you back on track.</h1>
        <p>{error || 'Something went wrong while loading your workspace.'}</p>
        <Button onClick={retry}>Try again</Button>
      </Card>
    </main>
  );
}
