import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../utils/api.js';
import { relativeTime } from '../utils/format.js';
import Icon from '../components/Icon.jsx';
import { Field, Notice, PageHeader, Spinner, Toggle } from '../components/ui.jsx';

const ASSET_OPTIONS = [
  { id: 'images', label: 'Images' },
  { id: 'styles', label: 'Stylesheets' },
  { id: 'scripts', label: 'Scripts' },
  { id: 'fonts', label: 'Fonts' },
  { id: 'media', label: 'Media' },
];

const DELAY_OPTIONS = [
  { value: 0, label: 'No delay' },
  { value: 250, label: '250 ms' },
  { value: 500, label: '500 ms' },
  { value: 1000, label: '1 second' },
  { value: 2000, label: '2 seconds' },
];

const DRAFT_FIELDS = [
  'sourceUrl',
  'name',
  'maxPages',
  'maxDepth',
  'includeAssets',
  'assetTypes',
  'respectRobots',
  'delayMs',
];

const defaultsFrom = (settings) => ({
  sourceUrl: '',
  name: '',
  maxPages: settings.defaultMaxPages,
  maxDepth: settings.defaultMaxDepth,
  includeAssets: settings.defaultIncludeAssets,
  assetTypes: settings.defaultAssetTypes,
  respectRobots: settings.defaultRespectRobots,
  delayMs: settings.defaultDelayMs,
});

const hostOf = (raw) => {
  try {
    return new URL(String(raw).trim()).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const pickDraft = (payload) => {
  if (!payload || typeof payload !== 'object') return null;
  const picked = {};
  for (const key of DRAFT_FIELDS) {
    if (payload[key] !== undefined) picked[key] = payload[key];
  }
  return Object.keys(picked).length ? picked : null;
};

export default function CreateClone() {
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [defaults, setDefaults] = useState(null);
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [loadingError, setLoadingError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [draftStatus, setDraftStatus] = useState('idle');
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [nameEdited, setNameEdited] = useState(false);
  const dirtyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getSettings(), api.getDraft().catch(() => ({ draft: null }))])
      .then(([{ settings }, { draft }]) => {
        if (cancelled) return;
        const base = defaultsFrom(settings);
        setDefaults(base);
        const saved = pickDraft(draft?.payload);
        setForm(saved ? { ...base, ...saved } : base);
        if (saved) {
          setDraftRestored(true);
          setDraftStatus('saved');
          setDraftSavedAt(draft.updatedAt);
          setNameEdited(Boolean(saved.name));
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadingError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Autosave the form as a draft so a half-filled clone survives a reload.
  useEffect(() => {
    if (!form || !dirtyRef.current) return undefined;
    setDraftStatus('saving');
    const timer = setTimeout(() => {
      api
        .saveDraft(form)
        .then(({ draft }) => {
          setDraftStatus('saved');
          setDraftSavedAt(draft.updatedAt);
        })
        .catch(() => setDraftStatus('error'));
    }, 700);
    return () => clearTimeout(timer);
  }, [form]);

  const update = (patch) => {
    dirtyRef.current = true;
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const changeUrl = (value) => {
    if (fieldError) setFieldError('');
    const patch = { sourceUrl: value };
    // Automate the project name from the URL until the name is edited by hand.
    if (!nameEdited) patch.name = hostOf(value);
    update(patch);
  };

  const discardDraft = async () => {
    dirtyRef.current = false;
    setForm(defaults);
    setDraftStatus('idle');
    setDraftSavedAt(null);
    setDraftRestored(false);
    setNameEdited(false);
    try {
      await api.clearDraft();
    } catch {
      // A stale draft is harmless; the next save overwrites it.
    }
  };

  const toggleAssetType = (id) => {
    const next = form.assetTypes.includes(id)
      ? form.assetTypes.filter((t) => t !== id)
      : [...form.assetTypes, id];
    update({ assetTypes: next });
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const url = String(form.sourceUrl || '').trim();

    if (!url) {
      setFieldError('Enter the URL of the site you want to clone.');
      return;
    }
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
    } catch {
      setFieldError('Use a full URL starting with http:// or https:// — for example https://example.com');
      return;
    }
    setFieldError('');
    setSubmitting(true);

    try {
      const { project } = await api.createProject({
        sourceUrl: url,
        name: form.name,
        maxPages: form.maxPages,
        maxDepth: form.maxDepth,
        includeAssets: form.includeAssets,
        assetTypes: form.assetTypes,
        respectRobots: form.respectRobots,
        delayMs: form.delayMs,
      });
      navigate(`/clone-details?id=${project.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  if (loadingError) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Configure" title="Clone configuration" />
        <Notice tone="danger" title="Could not load your defaults">
          {loadingError}
        </Notice>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="card flex items-center justify-center gap-2 py-16 text-sm text-mute">
        <Spinner />
        Loading defaults…
      </div>
    );
  }

  const assetSummary = form.includeAssets
    ? form.assetTypes.length
      ? `${form.assetTypes.length} asset type${form.assetTypes.length === 1 ? '' : 's'}`
      : 'No asset types selected'
    : 'Markup only';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configure"
        title="Clone configuration"
        description="Give Snag a source URL and set how far it should travel. The crawl starts as soon as you submit."
      >
        <Link to="/dashboard" className="btn-ghost">
          <Icon name="arrowLeft" className="h-4 w-4" />
          Dashboard
        </Link>
      </PageHeader>

      {draftRestored ? (
        <Notice tone="info" title="Draft restored">
          Your last configuration was loaded and keeps saving automatically while you edit.
        </Notice>
      ) : null}

      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5">
          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-chalk">Source</h2>
            <p className="mt-1 text-xs text-mute">The page Snag starts from. Links found on it define the crawl scope.</p>

            <div className="mt-4 space-y-4">
              <Field
                label="Source URL"
                htmlFor="sourceUrl"
                error={fieldError}
                hint="Public http:// or https:// addresses only."
              >
                <div className="relative">
                  <Icon name="globe" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mute" />
                  <input
                    id="sourceUrl"
                    name="sourceUrl"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    placeholder="https://example.com"
                    value={form.sourceUrl}
                    onChange={(e) => changeUrl(e.target.value)}
                    className="input pl-9 font-mono text-[13px]"
                    aria-invalid={Boolean(fieldError)}
                  />
                </div>
              </Field>

              <Field label="Project name" htmlFor="name" hint="Optional — defaults to the site's hostname.">
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Marketing site — December"
                  value={form.name}
                  onChange={(e) => {
                    setNameEdited(true);
                    update({ name: e.target.value });
                  }}
                  className="input"
                  maxLength={80}
                />
              </Field>
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-chalk">Scope</h2>
            <p className="mt-1 text-xs text-mute">Limits keep runs fast and the archive small.</p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Max pages" htmlFor="maxPages" hint="1–50 pages per clone.">
                <input
                  id="maxPages"
                  type="number"
                  min={1}
                  max={50}
                  value={form.maxPages}
                  onChange={(e) => update({ maxPages: Number(e.target.value) })}
                  className="input font-mono"
                />
              </Field>
              <Field label="Link depth" htmlFor="maxDepth" hint="0 captures only the source page.">
                <select
                  id="maxDepth"
                  value={form.maxDepth}
                  onChange={(e) => update({ maxDepth: Number(e.target.value) })}
                  className="input"
                >
                  <option value={0}>0 — source page only</option>
                  <option value={1}>1 level deep</option>
                  <option value={2}>2 levels deep</option>
                  <option value={3}>3 levels deep</option>
                  <option value={4}>4 levels deep</option>
                </select>
              </Field>
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-chalk">Assets</h2>
            <p className="mt-1 text-xs text-mute">
              Downloaded assets are stored locally and the captured HTML is relinked to them.
            </p>

            <div className="mt-4 space-y-3">
              <Toggle
                label="Download assets"
                description="Stylesheets, scripts, images, fonts and media referenced by captured pages."
                checked={form.includeAssets}
                onChange={(value) => update({ includeAssets: value })}
              />

              {form.includeAssets ? (
                <div className="rounded-lg border border-line bg-ink-2 px-3.5 py-3">
                  <p className="label mb-2">Asset types</p>
                  <div className="flex flex-wrap gap-2">
                    {ASSET_OPTIONS.map((option) => {
                      const active = form.assetTypes.includes(option.id);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleAssetType(option.id)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            active
                              ? 'border-lime/50 bg-lime/15 text-lime'
                              : 'border-line bg-panel-2 text-mute hover:text-chalk'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                  {!form.assetTypes.length ? (
                    <p className="mt-2 text-xs text-amber-200">
                      Pick at least one type, or the archive will contain markup only.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-chalk">Crawler etiquette</h2>
            <p className="mt-1 text-xs text-mute">Be gentle with sites you do not own.</p>

            <div className="mt-4 space-y-3">
              <Toggle
                label="Respect robots.txt"
                description="Discovered links blocked by the site's robots file are skipped."
                checked={form.respectRobots}
                onChange={(value) => update({ respectRobots: value })}
              />
              <Field label="Delay between pages" htmlFor="delayMs">
                <select
                  id="delayMs"
                  value={form.delayMs}
                  onChange={(e) => update({ delayMs: Number(e.target.value) })}
                  className="input"
                >
                  {DELAY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          {error ? <Notice tone="danger" title="Clone could not start">{error}</Notice> : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Link to="/dashboard" className="btn-ghost">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary sm:min-w-[160px]">
              {submitting ? <Spinner /> : <Icon name="plus" className="h-4 w-4" />}
              {submitting ? 'Starting clone…' : 'Start clone'}
            </button>
          </div>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="card p-4">
            <p className="label">Capture plan</p>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li className="flex items-start justify-between gap-3">
                <span className="text-mute">Pages</span>
                <span className="text-right font-medium text-chalk">Up to {form.maxPages}</span>
              </li>
              <li className="flex items-start justify-between gap-3">
                <span className="text-mute">Depth</span>
                <span className="text-right font-medium text-chalk">
                  {form.maxDepth === 0 ? 'Source only' : `${form.maxDepth} level${form.maxDepth === 1 ? '' : 's'}`}
                </span>
              </li>
              <li className="flex items-start justify-between gap-3">
                <span className="text-mute">Assets</span>
                <span className="text-right font-medium text-chalk">{assetSummary}</span>
              </li>
              <li className="flex items-start justify-between gap-3">
                <span className="text-mute">robots.txt</span>
                <span className="text-right font-medium text-chalk">{form.respectRobots ? 'Respected' : 'Ignored'}</span>
              </li>
              <li className="flex items-start justify-between gap-3">
                <span className="text-mute">Delay</span>
                <span className="text-right font-medium text-chalk">
                  {form.delayMs ? `${form.delayMs} ms` : 'None'}
                </span>
              </li>
            </ul>

            <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-line bg-ink-2 px-3 py-2">
              <span className="flex items-center gap-1.5 text-[11px] text-mute">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    draftStatus === 'saved'
                      ? 'bg-lime'
                      : draftStatus === 'saving'
                        ? 'animate-pulse bg-violet'
                        : draftStatus === 'error'
                          ? 'bg-red-400'
                          : 'bg-mute/50'
                  }`}
                />
                {draftStatus === 'saving'
                  ? 'Saving draft…'
                  : draftStatus === 'saved'
                    ? `Draft saved ${relativeTime(draftSavedAt)}`
                    : draftStatus === 'error'
                      ? 'Draft could not be saved'
                      : 'Edits save as a draft'}
              </span>
              {draftStatus === 'saved' ? (
                <button
                  type="button"
                  onClick={discardDraft}
                  className="text-[11px] font-medium text-mute underline underline-offset-2 hover:text-chalk"
                >
                  Discard
                </button>
              ) : null}
            </div>

            <div className="mt-3 rounded-lg border border-line bg-ink-2 px-3 py-2.5">
              <p className="text-xs leading-relaxed text-mute">
                The archive contains captured HTML, downloaded assets and a manifest. Progress is tracked live on
                the clone details page.
              </p>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
