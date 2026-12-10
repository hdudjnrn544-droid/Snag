import { useEffect, useState } from 'react';
import { api } from '../utils/api.js';
import Icon from '../components/Icon.jsx';
import { Field, Notice, PageHeader, SectionCard, Spinner, Toggle } from '../components/ui.jsx';
import { formatDateTime } from '../utils/format.js';

const ASSET_OPTIONS = [
  { id: 'images', label: 'Images' },
  { id: 'styles', label: 'Stylesheets' },
  { id: 'scripts', label: 'Scripts' },
  { id: 'fonts', label: 'Fonts' },
  { id: 'media', label: 'Media' },
];

const DELAY_OPTIONS = [0, 250, 500, 1000, 2000];

const TIMEZONES = [
  'UTC',
  'America/Chicago',
  'America/New_York',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Australia/Sydney',
];

const PROVIDERS = ['OpenAI', 'Anthropic', 'Firecrawl', 'Browserless', 'Other'];

export default function Settings() {
  const [form, setForm] = useState(null);
  const [apiKeys, setApiKeys] = useState([]);
  const [loadingError, setLoadingError] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);
  const [keyForm, setKeyForm] = useState({ provider: 'OpenAI', label: '', key: '' });
  const [keyError, setKeyError] = useState('');
  const [keySaved, setKeySaved] = useState('');
  const [keyBusy, setKeyBusy] = useState(false);

  const load = async () => {
    try {
      const { settings, apiKeys: keys } = await api.getSettings();
      setForm(settings);
      setApiKeys(keys);
    } catch (err) {
      setLoadingError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const toggleAssetType = (id) => {
    const next = form.defaultAssetTypes.includes(id)
      ? form.defaultAssetTypes.filter((t) => t !== id)
      : [...form.defaultAssetTypes, id];
    update({ defaultAssetTypes: next });
  };

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setSaved('');
    setSaving(true);
    try {
      const { settings } = await api.saveSettings({
        displayName: form.displayName,
        email: form.email,
        timezone: form.timezone,
        defaultMaxPages: form.defaultMaxPages,
        defaultMaxDepth: form.defaultMaxDepth,
        defaultIncludeAssets: form.defaultIncludeAssets,
        defaultAssetTypes: form.defaultAssetTypes,
        defaultRespectRobots: form.defaultRespectRobots,
        defaultDelayMs: form.defaultDelayMs,
        notifyOnComplete: form.notifyOnComplete,
      });
      setForm(settings);
      setSaved('Preferences saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const addKey = async (event) => {
    event.preventDefault();
    setKeyError('');
    setKeySaved('');
    setKeyBusy(true);
    try {
      const { apiKey } = await api.addApiKey(keyForm);
      setApiKeys((prev) => [apiKey, ...prev]);
      setKeyForm((prev) => ({ ...prev, label: '', key: '' }));
      setKeySaved('API key stored. It is encrypted at rest and never sent back to the browser.');
    } catch (err) {
      setKeyError(err.message);
    } finally {
      setKeyBusy(false);
    }
  };

  const removeKey = async (id) => {
    if (!window.confirm('Delete this API key?')) return;
    try {
      await api.deleteApiKey(id);
      setApiKeys((prev) => prev.filter((k) => k.id !== id));
    } catch (err) {
      setKeyError(err.message);
    }
  };

  if (loadingError) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Account" title="User settings" />
        <Notice tone="danger" title="Could not load your settings">
          {loadingError}
        </Notice>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="card flex items-center justify-center gap-2 py-16 text-sm text-mute">
        <Spinner />
        Loading settings…
      </div>
    );
  }

  const timezoneOptions = TIMEZONES.includes(form.timezone) ? TIMEZONES : [form.timezone, ...TIMEZONES];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="User settings"
        description="Your profile, the defaults every new clone starts with, and the credentials Snag stores for you."
      />

      <form onSubmit={save} className="space-y-5">
        <SectionCard title="Profile" description="Shown across the workspace and used on support requests.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" htmlFor="displayName">
              <input
                id="displayName"
                value={form.displayName}
                onChange={(e) => update({ displayName: e.target.value })}
                className="input"
                maxLength={80}
              />
            </Field>
            <Field label="Email" htmlFor="email" hint="Where clone notifications and support replies go.">
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => update({ email: e.target.value })}
                className="input"
                placeholder="you@company.com"
              />
            </Field>
            <Field label="Timezone" htmlFor="timezone">
              <select
                id="timezone"
                value={form.timezone}
                onChange={(e) => update({ timezone: e.target.value })}
                className="input"
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          title="Default clone behavior"
          description="Prefilled every time you open the clone configuration form."
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Max pages" htmlFor="defaultMaxPages" hint="1–50 pages per clone.">
                <input
                  id="defaultMaxPages"
                  type="number"
                  min={1}
                  max={50}
                  value={form.defaultMaxPages}
                  onChange={(e) => update({ defaultMaxPages: Number(e.target.value) })}
                  className="input font-mono"
                />
              </Field>
              <Field label="Link depth" htmlFor="defaultMaxDepth">
                <select
                  id="defaultMaxDepth"
                  value={form.defaultMaxDepth}
                  onChange={(e) => update({ defaultMaxDepth: Number(e.target.value) })}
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

            <Toggle
              label="Download assets by default"
              description="Fetch stylesheets, scripts, images, fonts and media alongside pages."
              checked={form.defaultIncludeAssets}
              onChange={(value) => update({ defaultIncludeAssets: value })}
            />

            {form.defaultIncludeAssets ? (
              <div className="rounded-lg border border-line bg-ink-2 px-3.5 py-3">
                <p className="label mb-2">Default asset types</p>
                <div className="flex flex-wrap gap-2">
                  {ASSET_OPTIONS.map((option) => {
                    const active = form.defaultAssetTypes.includes(option.id);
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
              </div>
            ) : null}

            <Toggle
              label="Respect robots.txt by default"
              description="Skip discovered links a site asks crawlers not to follow."
              checked={form.defaultRespectRobots}
              onChange={(value) => update({ defaultRespectRobots: value })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Delay between pages" htmlFor="defaultDelayMs">
                <select
                  id="defaultDelayMs"
                  value={form.defaultDelayMs}
                  onChange={(e) => update({ defaultDelayMs: Number(e.target.value) })}
                  className="input"
                >
                  {DELAY_OPTIONS.map((ms) => (
                    <option key={ms} value={ms}>
                      {ms === 0 ? 'No delay' : `${ms} ms`}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex items-end">
                <Toggle
                  label="Notify when a clone finishes"
                  description="Record a completion notice for each run."
                  checked={form.notifyOnComplete}
                  onChange={(value) => update({ notifyOnComplete: value })}
                />
              </div>
            </div>
          </div>
        </SectionCard>

        {error ? <Notice tone="danger">{error}</Notice> : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-mute">
            {form.updatedAt ? `Last saved ${formatDateTime(form.updatedAt)}` : 'Not saved yet'}
          </p>
          <div className="flex items-center gap-2">
            {saved ? (
              <span className="flex items-center gap-1.5 text-xs font-medium text-lime">
                <Icon name="check" className="h-3.5 w-3.5" />
                {saved}
              </span>
            ) : null}
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? <Spinner /> : null}
              {saving ? 'Saving…' : 'Save preferences'}
            </button>
          </div>
        </div>
      </form>

      <SectionCard
        title="API keys"
        description="Optional provider credentials. Keys are encrypted at rest, masked in every response and never logged."
      >
        <div className="space-y-4">
          {apiKeys.length ? (
            <ul className="divide-y divide-line/60 rounded-lg border border-line bg-ink-2">
              {apiKeys.map((key) => (
                <li key={key.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-panel text-mute">
                    <Icon name="key" className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-chalk">
                      {key.label}
                      <span className="ml-2 text-[11px] font-normal text-mute">{key.provider}</span>
                    </p>
                    <p className="mono text-[11px] text-mute">
                      {key.masked} · added {formatDateTime(key.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeKey(key.id)}
                    className="rounded p-1.5 text-mute transition hover:bg-red-500/10 hover:text-red-300"
                    aria-label={`Delete ${key.label}`}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-line px-3.5 py-3 text-xs text-mute">
              No keys stored. Cloning works without them — keys are only needed for provider-specific features.
            </p>
          )}

          <form onSubmit={addKey} className="grid gap-3 rounded-lg border border-line bg-panel-2/50 p-3.5 sm:grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <Field label="Provider" htmlFor="provider">
              <select
                id="provider"
                value={keyForm.provider}
                onChange={(e) => setKeyForm((prev) => ({ ...prev, provider: e.target.value }))}
                className="input"
              >
                {PROVIDERS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Label" htmlFor="keyLabel">
              <input
                id="keyLabel"
                value={keyForm.label}
                onChange={(e) => setKeyForm((prev) => ({ ...prev, label: e.target.value }))}
                className="input"
                placeholder="Production key"
                maxLength={60}
              />
            </Field>
            <Field label="Secret" htmlFor="keyValue">
              <input
                id="keyValue"
                type="password"
                value={keyForm.key}
                onChange={(e) => setKeyForm((prev) => ({ ...prev, key: e.target.value }))}
                className="input font-mono"
                placeholder="sk-…"
                autoComplete="off"
              />
            </Field>
            <div className="flex items-end">
              <button type="submit" disabled={keyBusy} className="btn-ghost w-full">
                {keyBusy ? <Spinner /> : <Icon name="plus" className="h-4 w-4" />}
                Add key
              </button>
            </div>
          </form>

          {keyError ? <Notice tone="danger">{keyError}</Notice> : null}
          {keySaved ? <Notice tone="success">{keySaved}</Notice> : null}
        </div>
      </SectionCard>
    </div>
  );
}
