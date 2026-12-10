/**
 * Source Library: specimen-card catalogue of imported sources. Opens a
 * detail view per source and an artifact reader per creation. The list is
 * snapshotted to IndexedDB (owner-checked, like Discover); detail and
 * artifact views are online-only with honest retry states.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Library, Plus, ShieldAlert, WifiOff } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet, apiPost, ApiError } from '../lib/api';
import { loadSourcesSnapshot, saveSourcesSnapshot } from '../lib/offline';
import { universeById } from '../lib/theme';
import { Banner, Button, Card, Empty, Skeleton, useToast } from '../components/primitives';
import { ArtifactReader } from '../components/sources/ArtifactReader';
import { ImportWizard } from '../components/sources/ImportWizard';
import { SourceCard } from '../components/sources/SourceCard';
import { SourceDetail } from '../components/sources/SourceDetail';
import { humanDate, newIdempotencyKey } from '../lib/format';
import {
  pollSourceJob,
  type PublicArtifact, type SourceAnchor, type SourcesListResponse, type SourcesSnapshot,
  type StoredSource, type TransformJobResponse,
} from '../components/sources/types';

export function Sources() {
  const { goal, guest, user, openSignIn } = useApp();
  const { toast } = useToast();
  const universe = universeById(goal);

  const [items, setItems] = useState<StoredSource[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [authNeeded, setAuthNeeded] = useState(false);
  const [offline, setOffline] = useState(false);
  const [offlineAt, setOfflineAt] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<SourceAnchor>(null);
  const [openArtifactId, setOpenArtifactId] = useState<string | null>(null);
  const [retryBusy, setRetryBusy] = useState(false);

  const ownerRef = useRef<string | undefined>(user?.id);
  ownerRef.current = user?.id;
  const retryAbortRef = useRef<AbortController | null>(null);
  const aliveRef = useRef(true);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; retryAbortRef.current?.abort(); };
  }, []);

  const loadList = useCallback(async (nextCursor?: string | null) => {
    const appending = Boolean(nextCursor);
    if (appending) setLoadingMore(true); else setLoading(true);
    setError('');
    try {
      const path = nextCursor ? `/api/sources?limit=30&cursor=${encodeURIComponent(nextCursor)}` : '/api/sources?limit=30';
      const data = (await apiGet(path)) as SourcesListResponse;
      if (!aliveRef.current) return;
      const pageItems = data.items || [];
      setItems((prev) => (appending ? [...prev, ...pageItems] : pageItems));
      setCursor(data.nextCursor || null);
      setAuthNeeded(false);
      setOffline(false);
      setOfflineAt(null);
      if (!appending && ownerRef.current) {
        void saveSourcesSnapshot({ ownerId: ownerRef.current, items: pageItems, savedAt: Date.now() } satisfies SourcesSnapshot, ownerRef.current);
      }
    } catch (e) {
      if (!aliveRef.current) return;
      const status = (e as ApiError)?.status;
      if (status === 401) { setAuthNeeded(true); return; }
      if (!appending) {
        const snap = await loadSourcesSnapshot<SourcesSnapshot>(ownerRef.current || 'guest').catch(() => null);
        if (snap?.ownerId && snap.ownerId === ownerRef.current && Array.isArray(snap.items)) {
          setItems(snap.items);
          setCursor(null);
          setOffline(true);
          setOfflineAt(snap.savedAt || null);
          return;
        }
        setError((e as Error)?.message || 'Your Source Library could not be loaded — please retry.');
      } else {
        setError((e as Error)?.message || 'More sources could not be loaded.');
      }
    } finally {
      if (aliveRef.current) { setLoading(false); setLoadingMore(false); }
    }
  }, []);

  useEffect(() => {
    if (guest) return;
    void loadList();
    // Discover hand-off: open the imported source straight away.
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem('eduswarm.pendingSourceId');
      if (pending) sessionStorage.removeItem('eduswarm.pendingSourceId');
    } catch { /* private mode */ }
    if (pending) {
      setAnchor(null);
      setOpenArtifactId(null);
      setSelectedSourceId(pending);
    }
    // Initial load per mount; reloads go through Retry/Load more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest]);

  const openSource = useCallback((id: string, nextAnchor: SourceAnchor = null) => {
    setOpenArtifactId(null);
    setAnchor(nextAnchor);
    setSelectedSourceId(id);
  }, []);

  const handleImported = useCallback((sourceId: string, deduplicated: boolean) => {
    setImportOpen(false);
    void loadList();
    openSource(sourceId);
    if (deduplicated) toast({ text: 'Already in your library.' });
  }, [loadList, openSource, toast]);

  const handleDeleted = useCallback(() => {
    setSelectedSourceId(null);
    setOpenArtifactId(null);
    setAnchor(null);
    void loadList();
    window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: false }));
  }, [loadList]);

  /** Retry a needs_attention artifact with force (fresh idempotency key). */
  const retryForce = useCallback(async (artifact: PublicArtifact) => {
    const sourceId = artifact.sourceId || selectedSourceId;
    if (!sourceId || retryBusy) return;
    if (artifact.type === 'ask') {
      toast({ text: 'Ask again from the source page with your question.' });
      return;
    }
    setRetryBusy(true);
    try {
      const compareSourceId = artifact.type === 'compare' ? artifact.sourceIds?.find((id) => id !== sourceId) : undefined;
      if (artifact.type === 'compare' && !compareSourceId) {
        toast({ text: 'This comparison cannot be retried without its second source. Create it again from Transform.', tone: 'error' });
        return;
      }
      const data = (await apiPost(`/api/sources/${encodeURIComponent(sourceId)}/transform`, {
        type: artifact.type,
        force: true,
        ...(compareSourceId ? { compareSourceId } : {}),
      }, { headers: { 'Idempotency-Key': newIdempotencyKey('web-retry') } })) as TransformJobResponse;
      let nextId = data.artifactId;
      if (!nextId && data.jobId) {
        retryAbortRef.current?.abort();
        const controller = new AbortController();
        retryAbortRef.current = controller;
        const done = await pollSourceJob(data.jobId, { signal: controller.signal });
        if (done.status === 'completed') nextId = done.artifactId;
        else if (done.timedOut) {
          toast({ text: 'Still retrying in the background. Reopen this source in a little while.' });
          return;
        } else {
          toast({ text: 'The retry did not finish. Please try again.', tone: 'error' });
          return;
        }
      }
      if (nextId) {
        toast({ text: 'Retry ready — opening it now.', tone: 'success' });
        setOpenArtifactId(nextId);
      }
    } catch (e) {
      if ((e as any)?.name !== 'AbortError') {
        toast({ text: (e as Error)?.message || 'The retry could not be started — please try again.', tone: 'error' });
      }
    } finally {
      if (aliveRef.current) setRetryBusy(false);
    }
  }, [retryBusy, selectedSourceId, toast]);

  if (guest) {
    return (
      <Card>
        <Empty
          icon={<ShieldAlert size={26} />}
          title="Sign in to use Source Library"
          text="Sources, creations and attempts live on your account. Sign in to import a page, file, repository or video and learn from it."
          action={<Button onClick={() => openSignIn(true)}>Sign in</Button>}
        />
      </Card>
    );
  }

  if (openArtifactId) {
    return (
      <ArtifactReader
        artifactId={openArtifactId}
        onBack={() => setOpenArtifactId(null)}
        onRetryForce={(a) => void retryForce(a)}
        retryBusy={retryBusy}
        onCitation={(ref) => {
          if (selectedSourceId) openSource(selectedSourceId, { claimRef: ref });
        }}
      />
    );
  }

  if (selectedSourceId) {
    return (
      <SourceDetail
        sourceId={selectedSourceId}
        initialAnchor={anchor}
        onBack={() => { setSelectedSourceId(null); setAnchor(null); void loadList(); }}
        onOpenArtifact={(id) => setOpenArtifactId(id)}
        onRetryForce={(a) => void retryForce(a)}
        retryBusy={retryBusy}
        onDeleted={handleDeleted}
      />
    );
  }

  return (
    <>
      <div className="discover-hero sources-hero">
        <div className="hub-hero-text">
          <p className="stage-eyebrow">Learn · {universe.short}</p>
          <h1 className="stage-title" tabIndex={-1} ref={headingRef}>Source Library</h1>
          <p className="stage-sub">Import anything you want to understand — a page, paper, file, repository or video — then turn it into explanations, lessons, quizzes and more.</p>
        </div>
        <div className="discover-hero-actions">
          <Button icon={<Plus size={16} aria-hidden />} onClick={() => setImportOpen((v) => !v)} aria-expanded={importOpen}>
            Import source
          </Button>
        </div>
      </div>

      {importOpen && (
        <ImportWizard onImported={handleImported} onClose={() => setImportOpen(false)} />
      )}

      {offline && items.length > 0 && (
        <Banner tone="warning" icon={<WifiOff size={16} aria-hidden />} title="Offline — showing your library from this device">
          Saved {offlineAt ? humanDate(new Date(offlineAt).toISOString()) : 'earlier'}. Reconnect to open sources and make creations.
        </Banner>
      )}

      {authNeeded ? (
        <Card>
          <Empty
            icon={<ShieldAlert size={26} />}
            title="Sign in to see your sources"
            text="Your Source Library is tied to your account. Sign in, then retry."
            action={<Button variant="secondary" onClick={() => openSignIn(true)}>Sign in</Button>}
          />
        </Card>
      ) : loading && items.length === 0 ? (
        <div className="resource-grid" aria-busy="true" aria-label="Loading your Source Library">
          <Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" />
        </div>
      ) : error && items.length === 0 ? (
        <Card>
          <Empty
            icon={<ShieldAlert size={26} />}
            title="Your Source Library could not be loaded"
            text={error}
            action={<Button variant="secondary" onClick={() => void loadList()}>Retry</Button>}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <Empty
            icon={<Library size={26} />}
            title="Nothing imported yet"
            text="Import a public link, a PDF or document, a GitHub repository, or a YouTube video (with your own transcript). EduSwarm shows exactly what it could read before anything is created from it."
            action={<Button icon={<Plus size={16} aria-hidden />} onClick={() => setImportOpen(true)}>Import your first source</Button>}
          />
        </Card>
      ) : (
        <>
          {error && (
            <div className="discover-inline-error" role="alert">
              <p className="composer-notice">{error}</p>
              <Button variant="secondary" size="sm" disabled={loadingMore} onClick={() => void loadList(cursor)}>Retry loading more</Button>
            </div>
          )}
          <div className="resource-grid src-grid">
            {items.map((source) => (
              <SourceCard key={source.id} source={source} onOpen={(s) => openSource(s.id)} />
            ))}
          </div>
          {cursor && (
            <div className="discover-more">
              <Button variant="secondary" disabled={loadingMore} onClick={() => void loadList(cursor)}>
                {loadingMore ? 'Loading…' : 'Load more sources'}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
