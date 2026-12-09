/**
 * Feed preferences + privacy controls. Mirrors the API exactly, including
 * formatPrefs/timeAppetite/level (apps/api/src/discovery/schemas.ts).
 */
import { useCallback, useEffect, useState } from 'react';
import { Check, Download, RotateCcw, Trash2, X } from 'lucide-react';
import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/api';
import { haptic } from '../../lib/haptics';
import { cx } from '../../lib/format';
import { Button, Card, Skeleton, Switch, useToast } from '../primitives';
import type { FormatPrefs, PrefLevel, Preferences, TimeAppetite } from './types';

const DEFAULT_FORMAT: FormatPrefs = { practical: true, theory: true, research: true, video: true };
const FORMAT_ROWS: Array<{ key: keyof FormatPrefs; label: string }> = [
  { key: 'practical', label: 'Practical builds' },
  { key: 'theory', label: 'Theory' },
  { key: 'research', label: 'Research' },
  { key: 'video', label: 'Videos' },
];
const TIME_ROWS: Array<{ id: TimeAppetite | 'none'; label: string }> = [
  { id: 'quick', label: 'Quick' },
  { id: 'medium', label: 'Medium' },
  { id: 'deep', label: 'Deep' },
  { id: 'none', label: 'None' },
];
const LEVEL_ROWS: Array<{ id: PrefLevel | ''; label: string }> = [
  { id: '', label: 'Not set' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

type PrivacyKind = 'export' | 'reset' | 'history' | 'all';

function countsText(data: Record<string, number>): string {
  const parts = Object.entries(data || {}).filter(([, n]) => typeof n === 'number').map(([k, n]) => `${n} ${k}`);
  return parts.length ? ` (${parts.join(', ')})` : '';
}

function ChipEditor({ label, hint, values, onChange, placeholder }: {
  label: string;
  hint: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const clean = draft.trim().slice(0, 80);
    if (!clean || values.some((v) => v.toLowerCase() === clean.toLowerCase())) { setDraft(''); return; }
    onChange([...values, clean].slice(0, 50));
    setDraft('');
  };
  return (
    <div className="prefs-field">
      <b>{label}</b>
      <p className="muted prefs-hint">{hint}</p>
      <div className="prefs-chips" role="list" aria-label={`${label} muted`}>
        {values.map((value) => (
          <span className="pill prefs-chip" key={value} role="listitem" title={value}>
            <span className="prefs-chip-text">{value}</span>
            <button
              type="button"
              className="prefs-chip-x"
              aria-label={`Stop muting ${value}`}
              onClick={() => onChange(values.filter((v) => v !== value))}
            >
              <X size={13} aria-hidden />
            </button>
          </span>
        ))}
        {values.length === 0 && <span className="muted">Nothing muted yet.</span>}
      </div>
      <div className="prefs-add">
        <input
          className="input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }}
          placeholder={placeholder}
          aria-label={`Add a muted entry to ${label}`}
          maxLength={80}
        />
        <Button variant="secondary" size="sm" onClick={add} disabled={!draft.trim()}>Add</Button>
      </div>
      <p className="muted prefs-hint">Up to 80 characters. Names must match exactly as shown on cards.</p>
    </div>
  );
}

export function PreferencesPanel({ onRecommendationsReset, onAccountDataDeleted }: {
  onRecommendationsReset?: () => void;
  onAccountDataDeleted?: () => void;
}) {
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState('');
  const [confirmKind, setConfirmKind] = useState<PrivacyKind | null>(null);
  const [privacyBusy, setPrivacyBusy] = useState<PrivacyKind | null>(null);
  const [privacyError, setPrivacyError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = (await apiGet('/api/discover/preferences')) as Preferences;
      setPrefs({
        personalizationConsent: Boolean(data.personalizationConsent),
        mutedPublishers: data.mutedPublishers || [],
        mutedTopics: data.mutedTopics || [],
        formatPrefs: { ...DEFAULT_FORMAT, ...(data.formatPrefs || {}) },
        timeAppetite: data.timeAppetite ?? null,
        level: data.level ?? null,
      });
    } catch (e) {
      setError((e as Error)?.message || 'Preferences could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!prefs || saving) return;
    setSaving(true);
    setError('');
    setSavedNote('');
    try {
      const data = (await apiPut('/api/discover/preferences', {
        personalizationConsent: prefs.personalizationConsent,
        mutedPublishers: prefs.mutedPublishers,
        mutedTopics: prefs.mutedTopics,
        formatPrefs: prefs.formatPrefs,
        timeAppetite: prefs.timeAppetite ?? null,
        level: prefs.level ?? null,
      })) as Preferences;
      setPrefs({
        personalizationConsent: Boolean(data.personalizationConsent),
        mutedPublishers: data.mutedPublishers || [],
        mutedTopics: data.mutedTopics || [],
        formatPrefs: { ...DEFAULT_FORMAT, ...(data.formatPrefs || {}) },
        timeAppetite: data.timeAppetite ?? null,
        level: data.level ?? null,
      });
      haptic('success');
      setSavedNote('Feed preferences saved. Refresh your edition to apply them.');
    } catch (e) {
      setError((e as Error)?.message || 'Preferences could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const runPrivacy = async (kind: PrivacyKind) => {
    if (privacyBusy) return;
    setPrivacyBusy(kind);
    setPrivacyError('');
    try {
      if (kind === 'export') {
        const data = await apiGet('/api/discover/export');
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'eduswarm-discover-export.json';
        link.click();
        URL.revokeObjectURL(url);
        toast({ text: 'Your Discover data was downloaded as JSON.' });
      } else if (kind === 'reset') {
        const data = (await apiPost('/api/discover/reset-recommendations', { confirm: true })) as Record<string, number>;
        toast({ text: `Recommendations reset${countsText(data)}. Your edition is rebuilding.` });
        setConfirmKind(null);
        onRecommendationsReset?.();
      } else if (kind === 'history') {
        const data = (await apiDelete('/api/discover/history')) as Record<string, number>;
        toast({ text: `Interaction history deleted${countsText(data)}.` });
        setConfirmKind(null);
      } else {
        const data = (await apiDelete('/api/discover/account-data')) as Record<string, number>;
        toast({ text: `All Discover data deleted${countsText(data)}. Reloading your feed state.` });
        setConfirmKind(null);
        onAccountDataDeleted?.();
      }
    } catch (e) {
      setPrivacyError((e as Error)?.message || 'That privacy action could not be completed.');
    } finally {
      setPrivacyBusy(null);
    }
  };

  const privacyRow = (kind: PrivacyKind, title: string, desc: string, confirmLabel: string) => (
    <div className="privacy-row" key={kind}>
      <div className="privacy-copy">
        <b>{title}</b>
        <p className="muted prefs-hint">{desc}</p>
      </div>
      {confirmKind === kind ? (
        <div className="privacy-confirm">
          <Button variant="danger" size="sm" disabled={privacyBusy === kind} onClick={() => void runPrivacy(kind)}>
            {privacyBusy === kind ? 'Working…' : confirmLabel}
          </Button>
          <Button variant="ghost" size="sm" disabled={privacyBusy === kind} onClick={() => setConfirmKind(null)}>Cancel</Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={kind === 'export' ? <Download size={14} aria-hidden /> : kind === 'reset' ? <RotateCcw size={14} aria-hidden /> : <Trash2 size={14} aria-hidden />}
          disabled={privacyBusy !== null}
          onClick={() => { if (kind === 'export') void runPrivacy(kind); else setConfirmKind(kind); }}
        >
          {kind === 'export' ? 'Export' : kind === 'reset' ? 'Reset' : kind === 'history' ? 'Delete history' : 'Delete all'}
        </Button>
      )}
    </div>
  );

  return (
    <Card className="prefs-card">
      <div className="section-head">
        <div>
          <p className="eyebrow">Feed settings</p>
          <h3>Shape your edition</h3>
        </div>
      </div>

      {loading ? (
        <div aria-busy="true" aria-label="Loading preferences">
          <Skeleton kind="line" /><Skeleton kind="line" /><Skeleton kind="line" />
        </div>
      ) : error && !prefs ? (
        <div role="alert">
          <p className="composer-notice">{error}</p>
          <Button variant="secondary" size="sm" onClick={() => void load()}>Retry</Button>
        </div>
      ) : prefs ? (
        <>
          <div className="prefs-consent">
            <div>
              <b>Personalize my feed</b>
              <p className="muted prefs-hint">
                Off: we won&apos;t use your lesson progress or saves to personalize. Your
                explicit follows, hides and mutes still apply.
              </p>
            </div>
            <Switch
              checked={prefs.personalizationConsent}
              onChange={(next) => setPrefs({ ...prefs, personalizationConsent: next })}
              label="Personalize my feed"
            />
          </div>

          <div className="prefs-field">
            <b>Formats to prefer</b>
            <p className="muted prefs-hint">Ranked first when they clear the quality bar; nothing is hidden outright.</p>
            <div className="prefs-format-grid">
              {FORMAT_ROWS.map((row) => (
                <div className="prefs-format-row" key={row.key}>
                  <span>{row.label}</span>
                  <Switch
                    checked={Boolean(prefs.formatPrefs?.[row.key] ?? true)}
                    onChange={(next) => setPrefs({ ...prefs, formatPrefs: { ...DEFAULT_FORMAT, ...(prefs.formatPrefs || {}), [row.key]: next } })}
                    label={row.label}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="prefs-field">
            <b>Time for a read</b>
            <p className="muted prefs-hint">How much reading time your edition should assume.</p>
            <div className="segmented prefs-time" role="radiogroup" aria-label="Time appetite">
              {TIME_ROWS.map((row) => {
                const selected = (prefs.timeAppetite ?? 'none') === row.id;
                return (
                  <button
                    key={row.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={cx('seg-btn', selected && 'active')}
                    onClick={() => setPrefs({ ...prefs, timeAppetite: row.id === 'none' ? null : row.id })}
                  >
                    {row.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="prefs-field">
            <label className="feed-report-label" htmlFor="prefs-level">Reading level</label>
            <select
              id="prefs-level"
              className="select prefs-level"
              value={prefs.level ?? ''}
              onChange={(event) => setPrefs({ ...prefs, level: (event.target.value || null) as PrefLevel | null })}
            >
              {LEVEL_ROWS.map((row) => <option key={row.label} value={row.id}>{row.label}</option>)}
            </select>
          </div>

          <ChipEditor
            label="Muted publishers"
            hint="Editions will skip these publishers. Names must match exactly as shown on cards."
            values={prefs.mutedPublishers}
            onChange={(next) => setPrefs({ ...prefs, mutedPublishers: next })}
            placeholder="Publisher name"
          />
          <ChipEditor
            label="Muted topics"
            hint="Editions will skip these topics."
            values={prefs.mutedTopics}
            onChange={(next) => setPrefs({ ...prefs, mutedTopics: next })}
            placeholder="Topic name"
          />

          {error && <p className="composer-notice" role="alert">{error}</p>}
          {savedNote && (
            <p className="prefs-saved" role="status">
              <Check size={15} aria-hidden /> {savedNote}
            </p>
          )}
          <div className="prefs-actions">
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? 'Saving…' : 'Save preferences'}
            </Button>
          </div>

          <div className="prefs-field privacy-section">
            <b>Your Discover data</b>
            {privacyRow('export', 'Export my Discover data', 'Downloads your follows, saves, preferences and history as JSON. Nothing is deleted.', 'Export')}
            {privacyRow('reset', 'Reset recommendations', 'Deletes hidden/reported feedback and past editions so ranking starts fresh. Saves, follows and mutes stay.', 'Confirm reset')}
            {privacyRow('history', 'Delete interaction history', 'Deletes feedback, editions, runs and explanations. Saved items, follows and preferences stay.', 'Confirm delete')}
            {privacyRow('all', 'Delete all Discover data', 'Deletes saves, follows, preferences and history. Shared catalog items stay; lesson progress is untouched.', 'Confirm delete all')}
            {privacyError && <p className="composer-notice" role="alert">{privacyError}</p>}
          </div>
        </>
      ) : null}
    </Card>
  );
}
