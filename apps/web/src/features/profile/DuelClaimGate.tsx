/**
 * The WhatsApp duel claim loop: wax-seal unlock card, signed-in claim page,
 * WebView escape hatches and the pending claim that survives Google OAuth.
 *
 * The token is signed server-side; this file only carries it around. No win,
 * score or Spark amount is ever read from local storage for display beyond
 * the server's own preview.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink, Swords } from 'lucide-react';
import { apiPost } from '../../lib/api';
import { useApp } from '../../app/store';
import { useUnlockToasts } from './UnlockToast';
import type { DuelClaimPreview, DuelClaimResult } from './types';

export const PENDING_CLAIM_KEY = 'eduswarm_pending_claim';

export const DUEL_ITEM_LABELS: Record<string, string> = {
  frame_duel_ticket: 'Admit-One Laurel frame',
  title_duel_challenger: 'First Blood title',
};

export function readPendingClaim(): string | null {
  try {
    const token = localStorage.getItem(PENDING_CLAIM_KEY);
    return token && token.length > 10 ? token : null;
  } catch { return null; }
}

export function rememberPendingClaim(token: string): void {
  try { localStorage.setItem(PENDING_CLAIM_KEY, token); } catch { /* private mode */ }
}

export function clearPendingClaim(): void {
  try { localStorage.removeItem(PENDING_CLAIM_KEY); } catch { /* private mode */ }
}

export function isInAppWebView(): boolean {
  try {
    return /wv|Android.*Version\/[\d.]+|WhatsApp|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
  } catch { return false; }
}

function isAndroid(): boolean {
  try { return /Android/i.test(navigator.userAgent); } catch { return false; }
}

function isIOS(): boolean {
  try { return /iPhone|iPad|iPod/i.test(navigator.userAgent); } catch { return false; }
}

export function claimUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://eduswarm.app';
  return `${origin}/claim?t=${encodeURIComponent(token)}`;
}

/** Android Chrome intent that carries the token out of WhatsApp's storage. */
export function chromeIntentUrl(token: string): string {
  const host = typeof window !== 'undefined' ? window.location.host : 'eduswarm.app';
  const fallback = encodeURIComponent(claimUrl(token));
  return `intent://${host}/claim?t=${encodeURIComponent(token)}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

export async function claimDuelToken(token: string): Promise<DuelClaimResult> {
  return apiPost('/api/arena/duels/claim', { claimToken: token }) as Promise<DuelClaimResult>;
}

function itemsWithLabels(items: string[]): Array<{ id: string; label: string }> {
  return items.map((id) => ({ id, label: DUEL_ITEM_LABELS[id] || id.replace(/^(frame|title|cover|stamp)_/, '').replace(/_/g, ' ') }));
}

/* --------------------------------------------------------------- wax seal */

export function WaxSealCard({
  preview, claimToken, onRematch, onSignIn, onDismiss,
}: {
  preview: DuelClaimPreview;
  claimToken?: string | null;
  onRematch?: () => void;
  onSignIn?: () => void;
  onDismiss?: () => void;
}) {
  const items = itemsWithLabels(preview.items || []);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!claimToken) return;
    try { await navigator.clipboard.writeText(claimUrl(claimToken)); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { /* clipboard blocked */ }
  };
  return (
    <article className="pf-wax-card animate-rise" aria-label="Duel reward">
      <span className="pf-wax-seal" aria-hidden><Swords size={18} /></span>
      <header className="pf-wax-head">
        <span className="pf-wax-eyebrow">{preview.won ? 'Duel won · instant collectible' : preview.tie ? 'Duel tied · collectible' : 'Duel complete · collectible'}</span>
        <h2>{preview.won ? 'Admit-One, champion.' : 'First Blood earned.'}</h2>
        <p>{preview.score}/5 rounds · keep the card, then rematch on WhatsApp.</p>
      </header>
      <ul className="pf-wax-items">
        {items.map((item) => <li key={item.id}><span aria-hidden>◆</span>{item.label}</li>)}
        <li className="pf-wax-sparks"><span aria-hidden>⚡</span>{preview.sparks} Sparks</li>
      </ul>
      <div className="pf-wax-actions">
        {onSignIn && (
          <button type="button" className="btn btn-primary" onClick={onSignIn}>
            Claim &amp; keep free <ArrowRight size={14} aria-hidden />
          </button>
        )}
        {onRematch && (
          <button type="button" className="btn btn-secondary" onClick={onRematch}>
            <Swords size={14} aria-hidden /> Rematch on WhatsApp
          </button>
        )}
        {claimToken && (
          <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? 'Link copied' : 'Copy claim link'}
          </button>
        )}
        {onDismiss && <button type="button" className="pf-wax-dismiss" onClick={onDismiss}>Keep playing</button>}
      </div>
      <p className="pf-wax-fine">Saved on this device for 24 hours. Sign in and it lands on your profile automatically.</p>
    </article>
  );
}

/* --------------------------------------------------------------- claim page */

type ClaimPhase = 'idle' | 'claiming' | 'claimed' | 'error';

export function ClaimPage({ token, onDone }: { token: string; onDone: () => void }) {
  const { user, guest, openSignIn, navigate } = useApp();
  const { pushUnlocks } = useUnlockToasts();
  const signedIn = Boolean(user) && !guest;
  const [phase, setPhase] = useState<ClaimPhase>('idle');
  const [result, setResult] = useState<DuelClaimResult | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const started = useRef(false);

  const finish = useCallback((data: DuelClaimResult) => {
    setResult(data);
    setPhase('claimed');
    clearPendingClaim();
    if (Array.isArray(data.unlocks) && data.unlocks.length) pushUnlocks(data.unlocks);
    else if (Array.isArray(data.items)) {
      pushUnlocks(data.items.map((id) => ({ id, name: DUEL_ITEM_LABELS[id] || id, kind: id.startsWith('frame') ? 'frame' : id.startsWith('title') ? 'title' : undefined })));
    }
  }, [pushUnlocks]);

  useEffect(() => {
    if (!signedIn || started.current) return;
    started.current = true;
    // The URL token supersedes any pending copy, so the Root continuation
    // never redeems the same token a second time.
    clearPendingClaim();
    setPhase('claiming');
    claimDuelToken(token)
      .then(finish)
      .catch((caught: Error) => {
        setError(caught?.message || 'That claim could not be completed.');
        setPhase('error');
      });
  }, [finish, signedIn, token]);

  const openProfile = () => {
    onDone();
    navigate('profile');
  };

  const webview = isInAppWebView();
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(claimUrl(token));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch { /* clipboard blocked: the URL stays visible in the address bar */ }
  };

  return (
    <div className="pf-claim-page">
      <div className="pf-claim-inner">
        <article className="pf-wax-card pf-claim-card">
          <span className="pf-wax-seal" aria-hidden><Swords size={18} /></span>
          <header className="pf-wax-head">
            <span className="pf-wax-eyebrow">EduSwarm · WhatsApp Duel</span>
            <h1>{phase === 'claimed' ? 'It’s yours.' : 'Your duel reward is waiting.'}</h1>
            <p>
              {phase === 'claimed'
                ? 'The collectible and Sparks are on your account.'
                : 'Sign in with Google once and the card lands on your profile.'}
            </p>
          </header>

          {phase === 'claiming' && <p className="pf-claim-status" aria-live="polite">Pressing the wax seal…</p>}
          {phase === 'idle' && signedIn && <p className="pf-claim-status" aria-live="polite">Checking your claim…</p>}

          {phase === 'claimed' && result && (
            <div className="pf-claim-result">
              <ul className="pf-wax-items">
                {(result.items || []).map((id) => <li key={id}><span aria-hidden>◆</span>{DUEL_ITEM_LABELS[id] || id}</li>)}
                {result.sparksAdded ? <li className="pf-wax-sparks"><span aria-hidden>⚡</span>+{result.sparksAdded} Sparks</li> : null}
                {result.alreadyClaimed && <li><span aria-hidden>✓</span>Already in your collection</li>}
              </ul>
              <button type="button" className="btn btn-primary" onClick={openProfile}>Open your profile <ArrowRight size={14} aria-hidden /></button>
            </div>
          )}

          {phase === 'error' && (
            <div className="pf-claim-error" role="alert">
              <p>{error}</p>
              <small>The link may have expired (24 hours) or already been used.</small>
              <button type="button" className="btn btn-secondary" onClick={onDone}>Back to EduSwarm</button>
            </div>
          )}

          {phase === 'idle' && !signedIn && (
            <div className="pf-claim-actions">
              {webview && isAndroid() ? (
                <a className="btn btn-primary" href={chromeIntentUrl(token)}>Open in Chrome <ExternalLink size={14} aria-hidden /></a>
              ) : webview && isIOS() ? (
                <button type="button" className="btn btn-primary" onClick={() => void copyLink()}>{copied ? 'Link copied' : 'Copy claim link'}</button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => { rememberPendingClaim(token); openSignIn(true); }}
                >
                  Claim &amp; keep free (Google) <ArrowRight size={14} aria-hidden />
                </button>
              )}
              {webview && isIOS() && <p className="pf-wax-fine">Paste it into Safari on this phone.</p>}
              {webview && isAndroid() && <p className="pf-wax-fine">Chrome keeps the signed token; WhatsApp’s browser isolates it.</p>}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
