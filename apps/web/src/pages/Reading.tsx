/**
 * Archive — curated free reads, tagged against the live map and readable
 * without leaving the app. The publisher is always credited and the original
 * is always one tap away.
 */
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search, Star } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { cx } from '../lib/format';
import { haptic } from '../lib/haptics';
import { universeById } from '../lib/theme';
import { Button, Card, Chip, Empty, Skeleton } from '../components/primitives';
import { ArticleReader } from '../components/Reader';
import { ArtStage } from '../components/ArtStage';

type Resource = {
  id: string; title: string; publisher: string; url: string;
  blurb: string; kind: string; modules: string[];
};

const KIND_LABEL: Record<string, string> = {
  blog: 'Blog', course: 'Free course', book: 'Free book', docs: 'Docs',
  community: 'Community', practice: 'Practice', reference: 'Reference',
};
const READLIST_KEY = 'eduswarm.readingList';

function readList(): string[] {
  try { return JSON.parse(localStorage.getItem(READLIST_KEY) || '[]'); } catch { return []; }
}

export function Reading() {
  const { goal } = useApp();
  const [resources, setResources] = useState<Resource[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  const [module, setModule] = useState('');
  const [query, setQuery] = useState('');
  const [listOnly, setListOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Resource | null>(null);
  /** Stacked zero-redirect articles opened from inside another article. */
  const [stack, setStack] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>(readList);
  const universe = universeById(goal);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setModule('');
    setQuery('');
    setListOnly(false);
    setOpen(null);
    setStack([]);
    apiGet(`/api/resources?goal=${encodeURIComponent(goal)}`)
      .then((data) => { if (alive) { setResources(data.resources || []); setModules(data.modules || []); } })
      .catch(() => { if (alive) { setResources([]); setModules([]); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [goal]);

  const toggleSave = (id: string) => {
    haptic('select');
    setSaved((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try { localStorage.setItem(READLIST_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };

  const visible = useMemo(() => {
    let list = resources;
    if (module) list = list.filter((resource) => resource.modules.includes(module));
    if (listOnly) list = list.filter((resource) => saved.includes(resource.id));
    const needle = query.trim().toLowerCase();
    if (needle) list = list.filter((resource) => `${resource.title} ${resource.publisher} ${resource.blurb} ${resource.modules.join(' ')}`.toLowerCase().includes(needle));
    return list;
  }, [listOnly, module, query, resources, saved]);

  const reset = () => { setModule(''); setQuery(''); setListOnly(false); };

  return (
    <>
      <ArtStage art="books" view="right" className="hub-stage">
        <div className="stage-content hub-hero">
          <div className="hub-hero-text">
            <p className="stage-eyebrow">The Archive · {universe.short}</p>
            <h1 className="stage-title">Read it inside</h1>
            <p className="stage-sub">Free, genuinely good reads matched to this map. Every piece opens in the in-app reader with its author credited — leaving is always your choice.</p>
          </div>
          <p className="stage-num">{resources.length}<span>free reads</span></p>
          <div className="stage-chips">
            <span className="stage-chip"><BookOpen size={15} /> {resources.length} free reads</span>
            <span className="stage-chip"><Star size={15} /> {saved.length} saved</span>
          </div>
        </div>
      </ArtStage>

      <Card className="room-toolbar">
        <div className="input-icon room-search">
          <Search size={17} />
          <input
            className="input input-pill"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${resources.length} free reads…`}
            aria-label="Search the archive"
            type="search"
          />
        </div>
        <div className="chip-row" role="group" aria-label="Filter by region">
          <Chip active={!module && !listOnly} onClick={reset}>All</Chip>
          <Chip active={listOnly} onClick={() => setListOnly((value) => !value)}>
            <Star size={14} /> Saved{saved.length ? ` · ${saved.length}` : ''}
          </Chip>
          {modules.map((name) => (
            <Chip key={name} active={module === name} onClick={() => setModule(module === name ? '' : name)}>{name}</Chip>
          ))}
        </div>
      </Card>

      {loading ? (
        <div className="resource-grid" aria-busy="true" aria-label="Loading the shelves">
          <Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" />
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <Empty
            icon={<BookOpen size={26} />}
            title={listOnly ? 'Your saved shelf is empty' : 'Nothing on this shelf'}
            text={listOnly ? 'Star any read to keep it here for later.' : 'Try another region or clear the search.'}
            action={<Button variant="secondary" onClick={reset}>Show everything</Button>}
          />
        </Card>
      ) : (
        <div className="resource-grid">
          {visible.map((resource, resourceIndex) => {
            const isSaved = saved.includes(resource.id);
            return (
              <Card className="resource-card" key={resource.id} style={{ '--i': resourceIndex } as React.CSSProperties}>
                <div className="resource-head">
                  <span className="pill pill-accent">{KIND_LABEL[resource.kind] || resource.kind}</span>
                  <span className="pill pill-success">Free</span>
                  <span className="grow" />
                  <button
                    type="button"
                    className={cx('icon-btn', 'resource-save', isSaved && 'active')}
                    aria-pressed={isSaved}
                    aria-label={isSaved ? `Remove ${resource.title} from your saved shelf` : `Save ${resource.title} to your saved shelf`}
                    onClick={() => toggleSave(resource.id)}
                  >
                    <Star size={16} />
                  </button>
                </div>
                <h2>
                  <button type="button" className="resource-title" onClick={() => setOpen(resource)}>{resource.title}</button>
                </h2>
                <p className="resource-publisher">{resource.publisher}</p>
                <p className="resource-blurb clamp-3">{resource.blurb}</p>
                <div className="resource-foot">
                  <div className="resource-modules">
                    {resource.modules.slice(0, 2).map((name) => <span className="pill" key={name}>{name}</span>)}
                    {resource.modules.length > 2 && <span className="pill">+{resource.modules.length - 2}</span>}
                  </div>
                  <a className="link resource-origin" href={resource.url} target="_blank" rel="noreferrer noopener">
                    Publisher <ExternalLink size={13} />
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {open && (
        <ArticleReader
          url={open.url}
          fallbackTitle={open.title}
          fallbackPublisher={open.publisher}
          saved={saved.includes(open.id)}
          onToggleSave={() => toggleSave(open.id)}
          onClose={() => { setOpen(null); setStack([]); }}
          onOpenLink={(href) => setStack((prev) => [...prev.slice(-2), href])}
        />
      )}
      {open && stack.map((stackUrl, i) => (
        <ArticleReader
          key={`${stackUrl}-${i}`}
          url={stackUrl}
          fallbackPublisher={(() => { try { return new URL(stackUrl).hostname.replace(/^www\./, ''); } catch { return 'the publisher'; } })()}
          onClose={() => setStack((prev) => prev.slice(0, i))}
          onOpenLink={(href) => setStack((prev) => [...prev.slice(0, i + 1).slice(-2), href])}
        />
      ))}
    </>
  );
}
