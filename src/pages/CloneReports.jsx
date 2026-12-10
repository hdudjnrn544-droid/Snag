import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api.js';
import { formatBytes, formatDuration, formatNumber, relativeTime, shortUrl } from '../utils/format.js';
import Icon from '../components/Icon.jsx';
import { EmptyState, Notice, PageHeader, Spinner, StatCard } from '../components/ui.jsx';

const STAGES = {
  page: 'Page fetch',
  asset: 'Asset download',
  clone: 'Clone setup',
};

export default function CloneReports() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.getSummary());
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const totals = data?.totals;
  const maxActivity = Math.max(1, ...(data?.activity || []).map((d) => d.count));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Clone reports"
        description="How your cloning activity is trending and where runs are losing pages or assets."
      >
        <button type="button" onClick={load} className="btn-ghost">
          <Icon name="refresh" className="h-4 w-4" />
          Refresh
        </button>
      </PageHeader>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-16 text-sm text-mute">
          <Spinner />
          Building your report…
        </div>
      ) : null}

      {!loading && totals && totals.projects === 0 ? (
        <EmptyState
          icon="reports"
          title="No activity to report yet"
          description="Reports fill in as soon as you run your first clone."
        >
          <Link to="/create-clone" className="btn-primary">
            Start a clone
          </Link>
        </EmptyState>
      ) : null}

      {!loading && totals && totals.projects > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total runs" value={formatNumber(totals.projects)} hint={`${totals.queued + totals.processing} in flight`} icon="layers" />
            <StatCard
              label="Success rate"
              value={data.successRate === null ? '—' : `${data.successRate}%`}
              hint={`${totals.completed} completed · ${totals.failed} failed`}
              icon="check"
            />
            <StatCard
              label="Avg run time"
              value={formatDuration(data.avgDurationSeconds)}
              hint="Across completed clones"
              icon="clock"
            />
            <StatCard
              label="Data captured"
              value={formatBytes(totals.bytes)}
              hint={`${formatNumber(totals.pages)} pages · ${formatNumber(totals.assets)} assets`}
              icon="download"
            />
          </div>

          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-chalk">Activity</h2>
                <p className="mt-0.5 text-xs text-mute">Clones started per day, last 14 days.</p>
              </div>
              <span className="chip">{totals.errors} issue{totals.errors === 1 ? '' : 's'} logged</span>
            </div>

            <div className="mt-5 flex h-36 items-end gap-1.5">
              {data.activity.map((day) => {
                const height = day.count ? Math.max(8, Math.round((day.count / maxActivity) * 100)) : 3;
                return (
                  <div key={day.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="font-mono text-[10px] text-mute opacity-0 transition group-hover:opacity-100">
                      {day.count}
                    </span>
                    <div
                      className={`w-full rounded-t transition ${
                        day.failed && !day.completed ? 'bg-red-400/70' : day.count ? 'bg-lime/80' : 'bg-white/[0.06]'
                      }`}
                      style={{ height: `${height}%` }}
                      title={`${day.date}: ${day.count} clone(s), ${day.completed} completed, ${day.failed} failed`}
                    />
                    <span className="font-mono text-[9px] text-mute/70">{day.date.slice(8)}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-chalk">Outcomes</h2>
              <p className="mt-0.5 text-xs text-mute">Where every run ended up.</p>
              <ul className="mt-4 space-y-3">
                {[
                  { label: 'Completed', value: totals.completed, tone: 'bg-lime' },
                  { label: 'Processing', value: totals.processing, tone: 'bg-violet' },
                  { label: 'Queued', value: totals.queued, tone: 'bg-mute' },
                  { label: 'Failed', value: totals.failed, tone: 'bg-red-400' },
                ].map((row) => (
                  <li key={row.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-mute">{row.label}</span>
                      <span className="font-mono text-chalk">{row.value}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${row.tone}`}
                        style={{ width: `${totals.projects ? Math.round((row.value / totals.projects) * 100) : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-chalk">Issues by stage</h2>
              <p className="mt-0.5 text-xs text-mute">Errors recorded while cloning.</p>
              {data.errorStages.length ? (
                <ul className="mt-4 space-y-2">
                  {data.errorStages.map((stage) => (
                    <li
                      key={stage.stage}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ink-2 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-chalk">{STAGES[stage.stage] || stage.stage}</p>
                        <p className="text-[11px] text-mute">Last seen {relativeTime(stage.last_at)}</p>
                      </div>
                      <span className="font-mono text-sm text-red-300">{stage.count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 rounded-lg border border-dashed border-line px-3 py-4 text-xs text-mute">
                  No errors have been recorded. Nice.
                </p>
              )}
            </section>
          </div>

          <section className="card overflow-hidden">
            <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-sm font-semibold text-chalk">Recent issues</h2>
                <p className="mt-0.5 text-xs text-mute">Jump straight into the clone that hit them.</p>
              </div>
            </header>
            {data.recentErrors.length ? (
              <ul className="divide-y divide-line/60">
                {data.recentErrors.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="chip uppercase tracking-[0.06em]">{STAGES[entry.stage] || entry.stage}</span>
                        <span className="text-[11px] text-mute">{relativeTime(entry.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm text-chalk">{entry.message}</p>
                      {entry.url ? <p className="mono truncate text-[11px] text-mute">{shortUrl(entry.url, 56)}</p> : null}
                    </div>
                    <Link
                      to={`/clone-details?id=${entry.projectId}`}
                      className="shrink-0 text-xs font-medium text-lime hover:underline"
                    >
                      {entry.projectName}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-sm text-mute">Nothing logged yet.</p>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
