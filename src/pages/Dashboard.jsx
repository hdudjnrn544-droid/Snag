import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api.js';
import { formatNumber, relativeTime, shortUrl } from '../utils/format.js';
import Icon from '../components/Icon.jsx';
import ProjectTable from '../components/ProjectTable.jsx';
import {
  EmptyState,
  Notice,
  PageHeader,
  Progress,
  Spinner,
  StatCard,
  StatusBadge,
} from '../components/ui.jsx';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [summaryRes, projectsRes] = await Promise.all([
        api.getSummary(),
        api.getProjects({ limit: 40 }),
      ]);
      setSummary(summaryRes);
      setProjects(projectsRes.projects);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const active = projects.filter((p) => p.status === 'queued' || p.status === 'processing');
  const recent = projects.filter((p) => !active.includes(p)).slice(0, 8);

  useEffect(() => {
    if (!active.length) return undefined;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [active.length, load]);

  const totals = summary?.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Project dashboard"
        description="Every website and app clone in one place — what is running right now, what is ready to download, and what needs attention."
      >
        <Link to="/clone-history" className="btn-ghost">
          <Icon name="history" className="h-4 w-4" />
          History
        </Link>
        <Link to="/create-clone" className="btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          New clone
        </Link>
      </PageHeader>

      {error ? (
        <Notice tone="danger" title="Could not load your workspace">
          {error}{' '}
          <button type="button" onClick={load} className="font-medium underline">
            Try again
          </button>
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active clones"
          value={loading ? '—' : formatNumber((totals?.processing || 0) + (totals?.queued || 0))}
          hint={active.length ? `${active.length} running now` : 'Nothing in the queue'}
          icon="clock"
        />
        <StatCard
          label="Completed"
          value={loading ? '—' : formatNumber(totals?.completed || 0)}
          hint={
            summary?.successRate === null || summary?.successRate === undefined
              ? 'No finished runs yet'
              : `${summary.successRate}% success rate`
          }
          icon="check"
        />
        <StatCard
          label="Pages captured"
          value={loading ? '—' : formatNumber(totals?.pages || 0)}
          hint={totals?.failed ? `${formatNumber(totals.failed)} failed run(s)` : 'Across all projects'}
          icon="file"
        />
        <StatCard
          label="Assets captured"
          value={loading ? '—' : formatNumber(totals?.assets || 0)}
          hint={summary?.avgDurationSeconds ? `Avg run ${summary.avgDurationSeconds}s` : 'Images, styles, scripts'}
          icon="image"
        />
      </div>

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-10 text-sm text-mute">
          <Spinner />
          Loading your clones…
        </div>
      ) : null}

      {!loading && active.length ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-mute">In progress</h2>
            <span className="chip">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet" />
              Live
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {active.map((p) => (
              <Link
                key={p.id}
                to={`/clone-details?id=${p.id}`}
                className="card p-4 transition hover:border-mute/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-chalk">{p.name}</p>
                    <p className="mono mt-0.5 truncate text-mute">{shortUrl(p.sourceUrl, 40)}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-3">
                  <Progress value={p.progress} tone={p.status === 'queued' ? 'violet' : 'lime'} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-mute">
                  <span className="truncate">{p.phase || 'Working'} · {p.progress}%</span>
                  <span className="mono shrink-0">
                    {p.pagesCount}p · {p.assetsCount}a
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-mute">Recent projects</h2>
          {projects.length > 0 ? (
            <Link to="/clone-history" className="text-xs font-medium text-lime hover:underline">
              View all
            </Link>
          ) : null}
        </div>

        {!loading && !projects.length ? (
          <EmptyState
            icon="layers"
            title="No clones yet"
            description="Point Snag at any website or web app and it will capture pages, assets and a downloadable archive you can inspect."
          >
            <Link to="/create-clone" className="btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              Start your first clone
            </Link>
          </EmptyState>
        ) : null}

        {recent.length ? (
          <div className="card px-4 py-2 sm:px-5">
            <ProjectTable projects={recent} />
          </div>
        ) : null}
      </section>

      {projects.length ? (
        <p className="text-xs text-mute">
          Last refreshed {relativeTime(new Date().toISOString())} · archives are stored on this server.
        </p>
      ) : null}
    </div>
  );
}
