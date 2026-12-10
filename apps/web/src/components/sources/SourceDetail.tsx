/**
 * Source detail: provenance header, coverage + warnings, outline with a
 * section viewer (anchor jumps + highlights), versions, grouped artifacts,
 * ask panel, jobs history and a preview-first delete flow.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ExternalLink, MessageCircleQuestion, RefreshCw, ShieldAlert, Sparkles, Trash2, WifiOff,
} from 'lucide-react';
import { apiDelete, apiGet, apiPost, ApiError } from '../../lib/api';
import { safeExternalHref, timeAgo, humanDate } from '../../lib/format';
import { Sheet } from '../../motion/primitives';
import { Banner, Button, Card, Empty, Skeleton, useToast } from '../primitives';
import { AskPanel } from './AskPanel';
import { TransformPicker } from './TransformPicker';
import { JobRail, ModeBadge, locatorLabel } from './shared';
import {
  KIND_STAMP, TRANSFORM_LABEL, formatBytes, hasTranscript, isProcessingStatus,
  pollSourceJob, sectionIndexForClaimRef, shortAnchor, sourceCredit, sourcePublishedAt,
  sourceStatusClass, sourceStatusLabel, stageLabel, warningLabel, youtubeVideoId,
  type DeletePreview, type PublicArtifact, type SectionsResponse, type SourceAnchor,
  type SourceDetailResponse, type StoredSection, type StoredSourceVersion,
} from './types';

const SECTION_PAGE = 50;

/** Sections cursor the API expects (base64url of {createdAt:'', id:<last index>}). */
function sectionsCursorFor(lastIndex: number): string {
  const raw = JSON.stringify({ createdAt: '', id: String(lastIndex) });
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function groupArtifacts(artifacts: PublicArtifact[]): Array<{ type: string; items: PublicArtifact[] }> {
  const groups = new Map<string, PublicArtifact[]>();
  for (const a of artifacts) {
    const list = groups.get(a.type) || [];
    list.push(a);
    groups.set(a.type, list);
  }
  return [...groups.entries()].map(([type, items]) => ({ type, items }));
}

export function SourceDetail({ sourceId, initialAnchor, onBack, onOpenArtifact, onRetryForce, retryBusy, onDeleted }: {
  sourceId: string;
  initialAnchor?: SourceAnchor;
  onBack: () => void;
  onOpenArtifact: (artifactId: string) => void;
  onRetryForce?: (artifact: PublicArtifact) => void;
  retryBusy?: boolean;
  onDeleted: () => void;
}) {
  const { toast } = useToast();
  const [detail, setDetail] = useState<SourceDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authNeeded, setAuthNeeded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [processingStage, setProcessingStage] = useState<string | undefined>(undefined);

  const [sections, setSections] = useState<StoredSection[]>([]);
  const [sectionsVersionId, setSectionsVersionId] = useState<string | null>(null);
  const [sectionsTotal, setSectionsTotal] = useState(0);
  const [sectionsCursor, setSectionsCursor] = useState<string | null>(null);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [sectionsError, setSectionsError] = useState('');
  const [viewingVersionId, setViewingVersionId] = useState<string | null>(null);

  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [anchorNotice, setAnchorNotice] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePreview, setDeletePreview] = useState<DeletePreview | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const aliveRef = useRef(true);
  const pollAbortRef = useRef<AbortController | null>(null);
  const askRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<StoredSection[]>([]);
  sectionsRef.current = sections;
  const sectionsVersionRef = useRef<string | null>(null);
  sectionsVersionRef.current = sectionsVersionId;
  const viewingVersionRef = useRef<string | null>(null);
  viewingVersionRef.current = viewingVersionId;
  const loadDetailRef = useRef<(quiet?: boolean) => Promise<SourceDetailResponse | null>>(async () => null);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; pollAbortRef.current?.abort(); };
  }, []);

  const loadDetail = useCallback(async (quiet = false): Promise<SourceDetailResponse | null> => {
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const data = (await apiGet(`/api/sources/${encodeURIComponent(sourceId)}`)) as SourceDetailResponse;
      if (!aliveRef.current) return null;
      setDetail(data);
      setAuthNeeded(false);
      setNotFound(false);
      setError('');
      const currentId = data.currentVersion?.id || data.source.currentVersionId || null;
      setViewingVersionId((prev) => prev || currentId);
      // Sync the section viewer when the current version appears/changes
      // (e.g. an import that was processing when the detail first loaded),
      // unless the learner is deliberately browsing an older version.
      const browsingOlder = Boolean(viewingVersionRef.current && currentId && viewingVersionRef.current !== currentId);
      if (currentId && sectionsVersionRef.current !== currentId && !browsingOlder) {
        const outline = data.outline || [];
        setSections(outline);
        setSectionsVersionId(currentId);
        sectionsVersionRef.current = currentId;
        setSectionsTotal(data.outlineTotal || 0);
        setSectionsCursor(outline.length < (data.outlineTotal || 0) && outline.length
          ? sectionsCursorFor(outline[outline.length - 1].index)
          : null);
      }
      return data;
    } catch (e) {
      if (!aliveRef.current) return null;
      const status = (e as ApiError)?.status;
      if (status === 401) setAuthNeeded(true);
      else if (status === 404) setNotFound(true);
      else if (!quiet) setError((e as Error)?.message || 'This source could not be loaded. Check your connection and try again.');
      return null;
    } finally {
      if (aliveRef.current && !quiet) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId]);

  useEffect(() => { loadDetailRef.current = loadDetail; }, [loadDetail]);
  useEffect(() => { void loadDetail(); }, [loadDetail]);

  // While importing, follow the active job (or refetch) until a terminal state.
  const processing = Boolean(detail && isProcessingStatus(detail.source.status));
  useEffect(() => {
    if (!processing || !detail) return undefined;
    let cancelled = false;
    const activeJob = detail.jobs.find((j) => j.status === 'queued' || j.status === 'running');
    if (activeJob) {
      pollAbortRef.current?.abort();
      const pollController = new AbortController();
      pollAbortRef.current = pollController;
      void pollSourceJob(activeJob.id, { capMs: 150_000, signal: pollController.signal, onStage: (j) => { if (!cancelled && aliveRef.current) setProcessingStage(j.stage); } })
        .then(async () => {
          if (cancelled || !aliveRef.current) return;
          const fresh = await loadDetailRef.current(true);
          if (fresh && aliveRef.current) {
            const label = sourceStatusLabel(fresh.source);
            toast({ text: label === 'Ready' ? 'Source ready.' : `Import finished: ${label.toLowerCase()}.`, tone: label === 'Ready' ? 'success' : 'default' });
          }
        })
        .catch(() => { if (!cancelled && aliveRef.current) void loadDetailRef.current(true); });
      return () => { cancelled = true; pollAbortRef.current?.abort(); };
    }
    // Item 25: no 5s interval duplicate — the job lifecycle above owns
    // polling; without an active job id we just refresh on window focus.
    const onFocus = () => { void loadDetailRef.current(true); };
    window.addEventListener('focus', onFocus);
    return () => { cancelled = true; pollAbortRef.current?.abort(); window.removeEventListener('focus', onFocus); };
    // Re-runs when detail identity/status changes; terminal states stop it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processing, detail?.source.id, detail?.source.status, detail?.jobs.length]);

  const viewingVersion: StoredSourceVersion | null = useMemo(() => {
    if (!detail) return null;
    const id = viewingVersionId || detail.currentVersion?.id;
    return detail.versions.find((v) => v.id === id) || detail.currentVersion || null;
  }, [detail, viewingVersionId]);
  const isCurrentVersion = Boolean(viewingVersion && detail && viewingVersion.id === (detail.currentVersion?.id || detail.source.currentVersionId));

  const fetchSectionsPage = useCallback(async (versionId: string, cursor?: string | null): Promise<SectionsResponse> => {
    const path = `/api/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/sections?limit=${SECTION_PAGE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    return (await apiGet(path)) as SectionsResponse;
  }, [sourceId]);

  const showVersionSections = useCallback(async (versionId: string): Promise<StoredSection[]> => {
    setViewingVersionId(versionId);
    viewingVersionRef.current = versionId;
    setSectionsLoading(true);
    setSectionsError('');
    setActiveSectionId(null);
    setAnchorNotice('');
    try {
      const page = await fetchSectionsPage(versionId);
      if (!aliveRef.current) return [];
      setSections(page.items || []);
      setSectionsVersionId(versionId);
      sectionsVersionRef.current = versionId;
      setSectionsTotal(page.total || 0);
      setSectionsCursor(page.nextCursor || null);
      return page.items || [];
    } catch (e) {
      if (aliveRef.current) setSectionsError((e as Error)?.message || 'Sections for this version could not be loaded.');
      return [];
    } finally {
      if (aliveRef.current) setSectionsLoading(false);
    }
  }, [fetchSectionsPage]);

  const loadMoreSections = useCallback(async () => {
    const versionId = sectionsVersionId || viewingVersion?.id;
    if (!versionId || !sectionsCursor || sectionsLoading) return;
    setSectionsLoading(true);
    setSectionsError('');
    try {
      const page = await fetchSectionsPage(versionId, sectionsCursor);
      if (!aliveRef.current) return;
      setSections((prev) => [...prev, ...(page.items || [])]);
      setSectionsCursor(page.nextCursor || null);
      setSectionsTotal(page.total || sectionsTotal);
    } catch (e) {
      if (aliveRef.current) setSectionsError((e as Error)?.message || 'More sections could not be loaded.');
    } finally {
      if (aliveRef.current) setSectionsLoading(false);
    }
  }, [fetchSectionsPage, sectionsCursor, sectionsLoading, sectionsTotal, sectionsVersionId, viewingVersion?.id]);

  const scrollToSection = useCallback((sectionId: string) => {
    setActiveSectionId(sectionId);
    window.requestAnimationFrame(() => {
      document.getElementById(`src-section-${sectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  /** Citation click: resolve the chunk anchor to a section, loading pages if needed. */
  const openCitation = useCallback(async (ref: string) => {
    const versionId = viewingVersion?.id || sectionsVersionId;
    if (!versionId) {
      setAnchorNotice(`Citation ${shortAnchor(ref)} could not be opened because no version is loaded yet.`);
      return;
    }
    let current = sectionsRef.current;
    if (viewingVersionId && sectionsVersionId !== viewingVersionId) {
      const loaded = await showVersionSections(viewingVersionId);
      if (!aliveRef.current) return;
      if (loaded.length) current = loaded;
    }
    let cursor: string | null = sectionsCursor;
    let guard = 0;
    let foundIndex = sectionIndexForClaimRef(ref, current);
    while (foundIndex === null && cursor && guard < 12) {
      guard += 1;
      try {
        const page = await fetchSectionsPage(versionId, cursor);
        if (!aliveRef.current) return;
        current = [...current, ...(page.items || [])];
        setSections(current);
        cursor = page.nextCursor || null;
        setSectionsCursor(cursor);
        foundIndex = sectionIndexForClaimRef(ref, current);
        if (!page.items?.length) break;
      } catch {
        break;
      }
    }
    const target = foundIndex !== null ? current.find((s) => s.index === foundIndex) : undefined;
    if (target) {
      setAnchorNotice(`Citation ${shortAnchor(ref)} opens the section it was drawn from.`);
      scrollToSection(target.id);
    } else {
      setAnchorNotice(`Citation ${shortAnchor(ref)} (${ref}) — the service returned this anchor but it could not be pinpointed to one section from the data it returned. Browse the outline below; the cited passage is in this version.`);
      document.getElementById('src-outline')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [fetchSectionsPage, scrollToSection, sectionsCursor, sectionsVersionId, showVersionSections, viewingVersion?.id, viewingVersionId]);

  // Initial anchor from the library/artifact navigation.
  const anchorHandledRef = useRef<string | null>(null);
  useEffect(() => {
    if (!detail || !initialAnchor || !viewingVersion) return;
    const key = `${initialAnchor.sectionId || ''}|${initialAnchor.claimRef || ''}|${sourceId}`;
    if (anchorHandledRef.current === key) return;
    anchorHandledRef.current = key;
    if (initialAnchor.sectionId) {
      const hit = sectionsRef.current.find((s) => s.id === initialAnchor.sectionId);
      if (hit) scrollToSection(hit.id);
    } else if (initialAnchor.claimRef) {
      void openCitation(initialAnchor.claimRef);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.source.id, sections.length]);

  const cancelJob = async (jobId: string) => {
    try {
      await apiPost(`/api/sources/jobs/${encodeURIComponent(jobId)}/cancel`, {});
      toast({ text: 'Cancellation requested.' });
      void loadDetail(true);
    } catch (e) {
      toast({ text: (e as Error)?.message || 'This job could not be cancelled.', tone: 'error' });
    }
  };

  const openDelete = async () => {
    setDeleteOpen(true);
    setDeletePreview(null);
    setDeleteError('');
    try {
      const preview = (await apiGet(`/api/sources/${encodeURIComponent(sourceId)}/delete-preview`)) as DeletePreview;
      if (aliveRef.current) setDeletePreview(preview);
    } catch (e) {
      if (aliveRef.current) setDeleteError((e as Error)?.message || 'The delete preview could not be loaded.');
    }
  };

  const confirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await apiDelete(`/api/sources/${encodeURIComponent(sourceId)}`, { body: { confirm: true } });
      toast({ text: 'Source deleted.' , tone: 'success' });
      onDeleted();
    } catch (e) {
      setDeleteError((e as Error)?.message || 'The source could not be deleted — please try again.');
    } finally {
      if (aliveRef.current) setDeleting(false);
    }
  };

  if (loading && !detail) {
    return (
      <div aria-busy="true" aria-label="Loading source">
        <Skeleton kind="card" className="src-skeleton-doc" />
        <div className="resource-grid"><Skeleton kind="card" /><Skeleton kind="card" /></div>
      </div>
    );
  }

  if (authNeeded) {
    return (
      <Card><Empty icon={<ShieldAlert size={26} />} title="Sign in to open this source" text="Sources live on your account. Sign in to read this one." action={<Button variant="secondary" onClick={onBack}>Back to Source Library</Button>} /></Card>
    );
  }
  if (notFound) {
    return (
      <Card><Empty icon={<ShieldAlert size={26} />} title="Source not found" text="This source is not in your library — it may have been deleted. Nothing is shown here to avoid guessing." action={<Button variant="secondary" onClick={onBack}>Back to Source Library</Button>} /></Card>
    );
  }
  if (error && !detail) {
    return (
      <Card>
        <Empty icon={<WifiOff size={26} />} title="This source could not be loaded" text={`${error} Source details need a connection.`} action={<Button variant="secondary" icon={<RefreshCw size={15} aria-hidden />} onClick={() => void loadDetail()}>Retry</Button>} />
      </Card>
    );
  }
  if (!detail) return null;

  const { source } = detail;
  const credit = sourceCredit(source);
  const published = humanDate(sourcePublishedAt(source));
  const imported = humanDate(source.createdAt);
  const canonicalHref = safeExternalHref(source.canonicalUrl);
  const videoId = youtubeVideoId(source);
  const coverage = viewingVersion?.coverage || detail.currentVersion?.coverage;
  const allWarnings = [...new Set([...(source.warnings || []), ...(viewingVersion?.warnings || [])])];
  const groups = groupArtifacts(detail.artifacts || []);
  const meta = source.metadata || {};
  const pinnedSha = typeof meta.pinnedSha === 'string' ? meta.pinnedSha : undefined;
  const outlineList = initialAnchor?.sectionId && sections.length === 0 ? detail.outline : sections;

  return (
    <div className="src-detail">
      <div className="src-detail-top">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={15} aria-hidden />} onClick={onBack}>Back to Source Library</Button>
        <Button variant="secondary" size="sm" icon={<RefreshCw size={15} aria-hidden />} disabled={isProcessingStatus(source.status)} onClick={() => void loadDetail()}>
          Refresh
        </Button>
      </div>

      <Card pop className="src-detail-head">
        <div className="src-specimen-top">
          <span className="src-type-stamp" data-kind={source.kind}>{KIND_STAMP[source.kind] || source.kind}</span>
          <span className={sourceStatusClass(source.status)}>{sourceStatusLabel(source)}</span>
          {pinnedSha && <span className="src-mono-sm" title={`Pinned commit ${pinnedSha}`}>@ {pinnedSha.slice(0, 10)}</span>}
        </div>
        <h1 className="src-detail-title">{source.title || 'Untitled source'}</h1>
        {credit && <p className="src-detail-credit">{credit}</p>}
        {typeof meta.fullName === 'string' && meta.description ? <p className="muted">{String(meta.description)}</p> : null}
        {source.failureReason && source.status !== 'ready' && (
          <Banner tone={source.status === 'failed' ? 'error' : 'warning'} icon={<ShieldAlert size={16} aria-hidden />} title={source.status === 'failed' ? 'Import failed' : 'Needs attention'}>
            {source.failureReason}
          </Banner>
        )}
        <div className="src-detail-actions">
          {canonicalHref && (
            <a className="btn btn-secondary btn-sm" href={canonicalHref} target="_blank" rel="noopener noreferrer">
              Open original <ExternalLink size={14} aria-hidden />
            </a>
          )}
          <Button size="sm" icon={<Sparkles size={15} aria-hidden />} disabled={isProcessingStatus(source.status)} onClick={() => setPickerOpen((v) => !v)} aria-expanded={pickerOpen}>
            Transform
          </Button>
          <Button variant="secondary" size="sm" icon={<MessageCircleQuestion size={15} aria-hidden />} onClick={() => askRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Ask this source
          </Button>
          <Button variant="danger" size="sm" icon={<Trash2 size={15} aria-hidden />} onClick={() => void openDelete()}>
            Delete source
          </Button>
        </div>
        {isProcessingStatus(source.status) && (
          <div className="src-job-box">
            <JobRail stage={processingStage || source.status} status="running" />
          </div>
        )}
      </Card>

      {videoId && (
        <Card className="src-video-card">
          <h2 className="src-section-title">Video</h2>
          <div className="src-video-embed">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}`}
              title="Video player"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          {!hasTranscript(source, detail.currentVersion) && (
            <p className="muted">No transcript was imported with this video, so reading and video guides are unavailable for it. The embed above still plays the original.</p>
          )}
        </Card>
      )}

      {pickerOpen && (
        <TransformPicker
          source={source}
          version={detail.currentVersion}
          onClose={() => setPickerOpen(false)}
          onOpenArtifact={(id) => onOpenArtifact(id)}
        />
      )}

      <div className="src-detail-grid">
        <div className="src-detail-main">
          <Card className="src-panel" id="src-outline">
            <h2 className="src-section-title">Outline and text</h2>
            {!isCurrentVersion && (
              <Banner tone="warning" icon={<ShieldAlert size={16} aria-hidden />} title={`Viewing version ${viewingVersion?.versionNumber ?? ''} (read-only)`}>
                Earlier versions are shown for reference. New creations always use the current version.
              </Banner>
            )}
            {anchorNotice && <p className="src-anchor-notice" role="status">{anchorNotice}</p>}
            {sectionsError && <p className="composer-notice" role="alert">{sectionsError}</p>}
            {sectionsLoading && sections.length === 0 ? (
              <Skeleton kind="card" className="src-skeleton-doc" />
            ) : outlineList.length === 0 ? (
              <p className="muted">No sections were extracted from this source{source.kind === 'image' ? ' — images are stored only, with no text extraction.' : '.'}</p>
            ) : (
              <>
                <div className="src-outline-list" aria-label={`Sections, ${sectionsTotal || outlineList.length} total`}>
                  {outlineList.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      className={`src-outline-item${activeSectionId === section.id ? ' active' : ''}`}
                      onClick={() => { setAnchorNotice(''); scrollToSection(section.id); }}
                      aria-current={activeSectionId === section.id ? 'true' : undefined}
                    >
                      <span className="src-outline-title">{section.title || `Section ${section.index + 1}`}</span>
                      <span className="src-outline-meta src-mono-sm">
                        {locatorLabel(section.locator)}
                        {section.locator.headingPath?.length ? ` · ${section.locator.headingPath.join(' › ')}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
                {sectionsCursor && (
                  <div className="src-more-row">
                    <Button variant="secondary" size="sm" disabled={sectionsLoading} onClick={() => void loadMoreSections()}>
                      {sectionsLoading ? 'Loading…' : `Load more sections (${outlineList.length} of ${sectionsTotal})`}
                    </Button>
                  </div>
                )}
                <div className="src-viewer" aria-label="Source text">
                  {outlineList.map((section) => (
                    <section
                      key={section.id}
                      id={`src-section-${section.id}`}
                      data-src-section={section.id}
                      className={`src-viewer-section${activeSectionId === section.id ? ' highlighted' : ''}`}
                    >
                      <h3>
                        {section.title || `Section ${section.index + 1}`}
                        {locatorLabel(section.locator) && <span className="src-locator">{locatorLabel(section.locator)}</span>}
                      </h3>
                      {section.text.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
                    </section>
                  ))}
                </div>
              </>
            )}
          </Card>

          <div ref={askRef} className="src-ask-anchor">
            <AskPanel source={source} onCitation={(ref) => void openCitation(ref)} />
          </div>
        </div>

        <aside className="src-detail-side" aria-label="Source details">
          <Card className="src-panel">
            <h2 className="src-section-title">Provenance</h2>
            <dl className="src-coverage">
              <div><dt>Imported</dt><dd>{imported}</dd></div>
              {published && <div><dt>Published</dt><dd>{published}</dd></div>}
              {typeof meta.language === 'string' && (
                <div><dt>Language</dt><dd>{meta.language}{typeof meta.stars === 'number' ? ` · ${meta.stars} stars` : ''}</dd></div>
              )}
              {Array.isArray(meta.categories) && meta.categories.length > 0 && (
                <div><dt>Categories</dt><dd>{(meta.categories as string[]).join(', ')}</dd></div>
              )}
              {typeof meta.doi === 'string' && <div><dt>DOI</dt><dd className="src-mono-sm">{meta.doi}</dd></div>}
              {pinnedSha && <div><dt>Pinned commit</dt><dd className="src-mono-sm">{pinnedSha.slice(0, 12)}…</dd></div>}
            </dl>
          </Card>

          <Card className="src-panel">
            <h2 className="src-section-title">Coverage</h2>
            <dl className="src-coverage">
              {typeof coverage?.pagesWithText === 'number' && (
                <div><dt>Pages with text</dt><dd>{coverage.pagesWithText}{typeof coverage.pages === 'number' ? ` of ${coverage.pages}` : ''}</dd></div>
              )}
              {typeof coverage?.sections === 'number' && <div><dt>Sections</dt><dd>{coverage.sections}</dd></div>}
              {typeof coverage?.chunks === 'number' && <div><dt>Passages indexed</dt><dd>{coverage.chunks}</dd></div>}
              {typeof coverage?.files === 'number' && <div><dt>Files imported</dt><dd>{coverage.files}</dd></div>}
              {source.kind === 'video' && <div><dt>Transcript</dt><dd>{hasTranscript(source, detail.currentVersion) ? 'Imported' : 'Not imported'}</dd></div>}
              {coverage?.truncated ? <div><dt>Coverage</dt><dd>Partial — size cap reached</dd></div> : null}
            </dl>
            {allWarnings.length > 0 && (
              <div className="src-warnings">
                <h3>Notes from import</h3>
                <ul>
                  {allWarnings.map((w) => <li key={w}>{warningLabel(w)}</li>)}
                </ul>
              </div>
            )}
          </Card>

          <Card className="src-panel">
            <h2 className="src-section-title">Versions</h2>
            <ul className="src-versions">
              {detail.versions.map((version) => {
                const current = version.id === (detail.currentVersion?.id || source.currentVersionId);
                const viewing = viewingVersion?.id === version.id;
                return (
                  <li key={version.id} className={viewing ? 'active' : undefined}>
                    <div className="src-version-main">
                      <b>v{version.versionNumber}</b>
                      {current && <span className="pill pill-success">current</span>}
                      <span className="src-mono-sm" title={version.contentHash}>{version.contentHash.slice(0, 12)}…</span>
                    </div>
                    <small className="muted">
                      {humanDate(version.createdAt)}{version.sizeBytes ? ` · ${formatBytes(version.sizeBytes)}` : ''}
                    </small>
                    <button type="button" className="link src-version-view" onClick={() => void showVersionSections(version.id)} aria-pressed={viewing}>
                      {viewing ? 'Viewing' : 'View sections'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="src-panel">
            <h2 className="src-section-title">Artifacts</h2>
            {groups.length === 0 ? (
              <p className="muted">No creations yet. Use Transform above to make an explanation, lesson, quiz or another creation from this source.</p>
            ) : groups.map((group) => (
              <div key={group.type} className="src-artifact-group">
                <h3>{TRANSFORM_LABEL[group.type] || group.type}</h3>
                <ul>
                  {group.items.map((artifact) => (
                    <li key={artifact.id} className="src-artifact-row">
                      <span className="src-artifact-main">
                        <span className="src-artifact-title">{artifact.content?.title || artifact.summary?.slice(0, 80) || TRANSFORM_LABEL[artifact.type] || artifact.type}</span>
                        <small className="muted">{humanDate(artifact.createdAt)} · {timeAgo(artifact.createdAt)}</small>
                        {artifact.status === 'needs_attention' && artifact.reason && <small className="src-artifact-reason">{artifact.reason}</small>}
                      </span>
                      <ModeBadge mode={artifact.mode} extractive={artifact.summaryMode === 'extractive'} />
                      <span className={artifact.status === 'ready' ? 'pill pill-success' : 'pill pill-warning'}>
                        {artifact.status === 'ready' ? 'Ready' : 'Needs attention'}
                      </span>
                      <Button variant="secondary" size="sm" onClick={() => onOpenArtifact(artifact.id)} aria-label={`Open ${artifact.content?.title || artifact.type}`}>
                        Open
                      </Button>
                      {artifact.status === 'needs_attention' && onRetryForce && artifact.type !== 'ask' && (
                        <Button variant="ghost" size="sm" disabled={retryBusy} onClick={() => onRetryForce(artifact)}>
                          Retry
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Card>

          <Card className="src-panel">
            <h2 className="src-section-title">Recent activity</h2>
            {detail.jobs.length === 0 ? (
              <p className="muted">No job history for this source yet.</p>
            ) : (
              <ul className="src-jobs">
                {detail.jobs.slice(0, 5).map((job) => {
                  const active = job.status === 'queued' || job.status === 'running';
                  const label = job.kind === 'import' ? 'Import'
                    : job.kind === 'ask' ? 'Ask this source'
                    : TRANSFORM_LABEL[job.transformType || ''] || 'Creation';
                  return (
                    <li key={job.id}>
                      <span className="src-job-main">
                        <b>{label}</b>
                        <small className="muted">{stageLabel(job.stage)} · {job.status.replace('_', ' ')} · {timeAgo(job.createdAt)}</small>
                      </span>
                      {active ? (
                        <Button variant="ghost" size="sm" onClick={() => void cancelJob(job.id)}>Cancel</Button>
                      ) : (
                        <span className={job.status === 'completed' ? 'pill pill-success' : 'pill'}>{job.status === 'completed' ? 'Done' : job.status}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </aside>
      </div>

      <Sheet
        open={deleteOpen}
        onClose={() => { if (!deleting) setDeleteOpen(false); }}
        title="Delete this source?"
        eyebrow="Source Library"
        footer={(
          <span className="src-delete-foot">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>Keep source</Button>
            <Button variant="danger" icon={<Trash2 size={15} aria-hidden />} disabled={deleting || !deletePreview} onClick={() => void confirmDelete()}>
              {deleting ? 'Deleting…' : 'Delete source'}
            </Button>
          </span>
        )}
      >
        <div className="src-delete-body">
          <p>Deleting <b>{source.title}</b> removes the source and everything created from it. This cannot be undone.</p>
          {deleteError && (
            <span>
              <p className="composer-notice" role="alert">{deleteError}</p>
              {!deletePreview && <Button variant="secondary" size="sm" onClick={() => void openDelete()}>Retry preview</Button>}
            </span>
          )}
          {!deletePreview && !deleteError && <p className="muted" role="status">Checking what will be removed…</p>}
          {deletePreview && (
            <dl className="src-coverage">
              <div><dt>Versions</dt><dd>{deletePreview.counts.versions}</dd></div>
              <div><dt>Sections</dt><dd>{deletePreview.counts.sections}</dd></div>
              <div><dt>Passages</dt><dd>{deletePreview.counts.chunks}</dd></div>
              <div><dt>Creations</dt><dd>{deletePreview.counts.artifacts}</dd></div>
              <div><dt>Attempt records</dt><dd>{deletePreview.counts.attempts}</dd></div>
              <div><dt>Job history</dt><dd>{deletePreview.counts.jobs}</dd></div>
              <div><dt>Stored files</dt><dd>{deletePreview.counts.storageObjects}</dd></div>
            </dl>
          )}
        </div>
      </Sheet>
    </div>
  );
}
