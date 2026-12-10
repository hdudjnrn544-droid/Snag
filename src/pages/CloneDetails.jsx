import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../utils/api.js';
import { formatBytes, formatDateTime, formatDuration, pathOf, relativeTime, shortUrl } from '../utils/format.js';
import Icon from '../components/Icon.jsx';
import {
  EmptyState,
  Notice,
  PageHeader,
  Progress,
  Spinner,
  StatusBadge,
  Tabs,
} from '../components/ui.jsx';

const TYPE_ICON = {
  images: 'image',
  styles: 'file',
  scripts: 'code',
  fonts: 'file',
  media: 'image',
  other: 'link',
};

export default function CloneDetails() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const id = params.get('id');

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [tab, setTab] = useState('overview');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const result = await api.getProject(id);
      setData(result);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const status = data?.project?.status;
  useEffect(() => {
    if (status !== 'queued' && status !== 'processing') return undefined;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [status, load]);

  const retry = async () => {
    setBusy('retry');
    setError('');
    try {
      await api.retryProject(id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this clone and its captured files? This cannot be undone.')) return;
    setBusy('delete');
    try {
      await api.deleteProject(id);
      navigate('/clone-history');
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  };

  if (!id) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Clone" title="Clone details" />
        <EmptyState
          icon="layers"
          title="No clone selected"
          description="Open a project from your dashboard or history to see its pages, assets and archive."
        >
          <Link to="/dashboard" className="btn-primary">
            Go to dashboard
          </Link>
        </EmptyState>
      </div>
    );
  }

  if (!data && !error) {
    return (
      <div className="card flex items-center justify-center gap-2 py-16 text-sm text-mute">
        <Spinner />
        Loading clone…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Clone" title="Clone details" />
        <Notice tone="danger" title="Clone could not be loaded">
          {error}
        </Notice>
        <Link to="/clone-history" className="btn-ghost w-fit">
          <Icon name="arrowLeft" className="h-4 w-4" />
          Back to history
        </Link>
      </div>
    );
  }

  const { project, pages, assets, errors } = data;
  const running = project.status === 'queued' || project.status === 'processing';
  const canDownload = project.status === 'completed';

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'pages', label: 'Pages', count: project.pagesCount },
    { id: 'assets', label: 'Assets', count: project.assetsCount },
    { id: 'errors', label: 'Issues', count: project.errorsCount },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-mute transition hover:text-chalk">
          <Icon name="arrowLeft" className="h-3.5 w-3.5" />
          Dashboard
        </Link>
      </div>

      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight text-white sm:text-2xl">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <a
            href={project.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mono mt-1.5 inline-flex max-w-full items-center gap-1.5 truncate text-mute transition hover:text-lime"
          >
            <Icon name="link" className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{project.sourceUrl}</span>
            <Icon name="external" className="h-3 w-3 shrink-0" />
          </a>
          <p className="mt-1.5 text-[11px] text-mute/80">
            Created {formatDateTime(project.createdAt)}
            {project.durationSeconds !== null ? ` · ran ${formatDuration(project.durationSeconds)}` : ''} ·{' '}
            <span className="font-mono">{project.id}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canDownload ? (
            <a href={`/api/projects/${project.id}/download`} className="btn-primary">
              <Icon name="download" className="h-4 w-4" />
              Download archive
            </a>
          ) : null}
          {!running ? (
            <button type="button" onClick={retry} disabled={Boolean(busy)} className="btn-ghost">
              {busy === 'retry' ? <Spinner /> : <Icon name="refresh" className="h-4 w-4" />}
              Retry
            </button>
          ) : null}
          <button type="button" onClick={remove} disabled={Boolean(busy)} className="btn-danger">
            {busy === 'delete' ? <Spinner /> : <Icon name="trash" className="h-4 w-4" />}
            Delete
          </button>
        </div>
      </div>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      {project.status === 'failed' ? (
        <Notice tone="danger" title="This clone did not finish">
          {project.failureReason || 'The crawler could not capture this site.'} Retry with a smaller scope, or check
          the issues tab for the failing URLs.
        </Notice>
      ) : null}

      {running ? (
        <section className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-chalk">
              <Spinner className="h-4 w-4 text-lime" />
              <span className="font-medium">{project.phase || 'Working'}</span>
            </div>
            <span className="font-mono text-sm text-lime">{project.progress}%</span>
          </div>
          <Progress value={project.progress} tone={project.status === 'queued' ? 'violet' : 'lime'} className="mt-3" />
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-mute sm:grid-cols-3">
            <span>
              <span className="font-mono text-chalk">{project.pagesCount}</span> pages captured
            </span>
            <span>
              <span className="font-mono text-chalk">{project.assetsCount}</span> assets saved
            </span>
            <span className="col-span-2 sm:col-span-1">Updates live every few seconds</span>
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Pages', value: project.pagesCount },
          { label: 'Assets', value: project.assetsCount },
          { label: 'Archive size', value: formatBytes(project.sizeBytes) },
          { label: 'Issues', value: project.errorsCount },
        ].map((stat) => (
          <div key={stat.label} className="card px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-mute">{stat.label}</p>
            <p className="mt-1 font-mono text-lg font-semibold text-chalk">{stat.value}</p>
          </div>
        ))}
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'overview' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-chalk">Result</h2>
            <p className="mt-2 text-sm leading-relaxed text-mute">
              {project.summary ||
                (running
                  ? 'The crawler is still working. Page and asset counts fill in as it goes.'
                  : 'No summary was recorded for this clone.')}
            </p>

            <h3 className="mt-5 text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Capture settings</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="chip">Up to {project.settings.maxPages} pages</span>
              <span className="chip">
                {project.settings.maxDepth === 0 ? 'Source only' : `${project.settings.maxDepth} level deep`}
              </span>
              <span className="chip">
                {project.settings.includeAssets
                  ? project.settings.assetTypes.join(', ') || 'No asset types'
                  : 'Markup only'}
              </span>
              <span className="chip">{project.settings.respectRobots ? 'robots respected' : 'robots ignored'}</span>
              <span className="chip">{project.settings.delayMs ? `${project.settings.delayMs} ms delay` : 'no delay'}</span>
            </div>
          </section>

          <aside className="space-y-3">
            <div className="card p-4">
              <p className="label">Archive</p>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                {canDownload
                  ? 'Pages, assets and a manifest.json are bundled into a single ZIP.'
                  : 'The archive becomes available once the clone completes.'}
              </p>
              {canDownload ? (
                <a href={`/api/projects/${project.id}/download`} className="btn-primary mt-3 w-full">
                  <Icon name="download" className="h-4 w-4" />
                  Download ZIP
                </a>
              ) : (
                <button type="button" disabled className="btn-ghost mt-3 w-full">
                  <Icon name="download" className="h-4 w-4" />
                  Not ready yet
                </button>
              )}
            </div>

            <div className="card p-4">
              <p className="label">Timeline</p>
              <dl className="mt-2 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-mute">Queued</dt>
                  <dd className="text-chalk">{relativeTime(project.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-mute">Started</dt>
                  <dd className="text-chalk">{project.startedAt ? relativeTime(project.startedAt) : '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-mute">Finished</dt>
                  <dd className="text-chalk">{project.finishedAt ? relativeTime(project.finishedAt) : '—'}</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === 'pages' ? (
        <section className="card overflow-hidden">
          {pages.length ? (
            <div className="divide-y divide-line/60">
              {pages.map((page) => (
                <div key={page.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line bg-ink-2 text-[10px] font-mono text-mute">
                    {page.depth}
                  </span>
                  <div className="min-w-0 flex-1">
                    <a
                      href={page.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mono block truncate text-chalk transition hover:text-lime"
                    >
                      {pathOf(page.url)}
                    </a>
                    <p className="mt-0.5 truncate text-xs text-mute">{page.title || 'Untitled page'}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`font-mono text-[11px] ${
                        page.statusCode && page.statusCode < 400 ? 'text-lime' : 'text-red-300'
                      }`}
                    >
                      {page.statusCode || '—'}
                    </span>
                    <p className="font-mono text-[11px] text-mute">{formatBytes(page.sizeBytes)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-4 py-8">
              <EmptyState
                icon="file"
                title="No pages captured yet"
                description={running ? 'Pages appear here as the crawler reaches them.' : 'This clone did not capture any pages.'}
              />
            </div>
          )}
        </section>
      ) : null}

      {tab === 'assets' ? (
        <section className="card overflow-hidden">
          {assets.length ? (
            <div className="divide-y divide-line/60">
              {assets.map((asset) => (
                <div key={asset.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-ink-2 text-mute">
                    <Icon name={TYPE_ICON[asset.type] || 'link'} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="mono truncate text-[12px] text-chalk">{shortUrl(asset.url, 60)}</p>
                    <p className="mt-0.5 text-[11px] text-mute">
                      {asset.type}
                      {asset.status === 'failed' ? ` · ${asset.error || 'download failed'}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {asset.status === 'saved' ? (
                      <>
                        <a
                          href={`/api/projects/${project.id}/assets/${asset.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-lime hover:underline"
                        >
                          <Icon name="download" className="h-3 w-3" />
                          Save
                        </a>
                        <p className="font-mono text-[11px] text-mute">{formatBytes(asset.sizeBytes)}</p>
                      </>
                    ) : (
                      <span className="font-mono text-[11px] text-red-300">failed</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-4 py-8">
              <EmptyState
                icon="image"
                title="No assets captured"
                description={
                  running
                    ? 'Assets are downloaded after the page crawl finishes.'
                    : 'This clone was configured without asset downloads, or none were found.'
                }
              />
            </div>
          )}
        </section>
      ) : null}

      {tab === 'errors' ? (
        <section className="card overflow-hidden">
          {errors.length ? (
            <div className="divide-y divide-line/60">
              {errors.map((entry) => (
                <div key={entry.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip uppercase tracking-[0.06em]">{entry.stage}</span>
                    <span className="text-[11px] text-mute">{relativeTime(entry.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-chalk">{entry.message}</p>
                  {entry.url ? <p className="mono mt-0.5 truncate text-[11px] text-mute">{entry.url}</p> : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="px-4 py-8">
              <EmptyState icon="check" title="No issues logged" description="This clone ran without recording any errors." />
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
