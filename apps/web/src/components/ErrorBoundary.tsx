/** Calm fallback for lazy-chunk failures and render errors (H1): a failed
 *  chunk must never blank the whole app. Keyed reset on page change. */
import React from 'react';
import { Button, Card } from './primitives';

type Props = {
  children: React.ReactNode;
  /** Changing this (page / selected topic) clears a caught error. */
  resetKey?: string;
  onHome?: () => void;
};

type State = { error: Error | null };

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    // Keep the original error visible in devtools for diagnosis.
    console.error('ErrorBoundary caught:', error);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  reset = () => this.setState({ error: null });

  goHome = () => {
    this.reset();
    if (this.props.onHome) { this.props.onHome(); return; }
    try { localStorage.setItem('eduswarm.page', 'dashboard'); } catch { /* private mode */ }
    window.location.assign('/');
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Card className="screen-card" style={{ marginTop: 24 }}>
        <div className="empty">
          <h2>This page didn’t load</h2>
          <p className="muted">Something went wrong opening this page. Reloading usually fixes it — for example after the app was updated.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <Button onClick={() => window.location.reload()}>Reload</Button>
            <Button variant="secondary" onClick={this.goHome}>Go Home</Button>
          </div>
        </div>
      </Card>
    );
  }
}
