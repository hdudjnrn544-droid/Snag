import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api.js';
import Icon from '../components/Icon.jsx';
import ProjectTable from '../components/ProjectTable.jsx';
import { EmptyState, Notice, PageHeader, Spinner } from '../components/ui.jsx';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'completed', label: 'Completed' },
  { id: 'processing', label: 'Processing' },
  { id: 'queued', label: 'Queued' },
  { id: 'failed', label: 'Failed' },
];

export default function CloneHistory() {
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (nextStatus = status, nextQuery = query) => {
    setLoading(true);
    try {
      const { projects: rows } = await api.getProjects({ status: nextStatus, q: nextQuery, limit: 200 });
      setProjects(rows);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => load(status, query), query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [status, query]);

  const counts = {
    completed: projects.filter((p) => p.status === 'completed').length,
    failed: projects.filter((p) => p.status === 'failed').length,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace"
        title="Clone history"
        description="Every clone Snag has run, with timestamps, captured volume and outcome."
      >
        <button type="button" onClick={() => load()} className="btn-ghost" aria-label="Refresh history">
          <Icon name="refresh" className="h-4 w-4" />
          Refresh
        </button>
        <Link to="/create-clone" className="btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          New clone
        </Link>
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Icon name="search" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mute" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or URL"
            aria-label="Search clones"
            className="input pl-9"
          />
        </div>
        <div className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setStatus(filter.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                status === filter.id
                  ? 'bg-panel-2 text-white ring-1 ring-inset ring-line'
                  : 'text-mute hover:text-chalk'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      <p className="text-xs text-mute">
        {loading ? 'Loading…' : `${projects.length} clone${projects.length === 1 ? '' : 's'}`}
        {!loading && projects.length ? ` · ${counts.completed} completed · ${counts.failed} failed` : ''}
      </p>

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-12 text-sm text-mute">
          <Spinner />
          Loading history…
        </div>
      ) : projects.length ? (
        <div className="card px-4 py-2 sm:px-5">
          <ProjectTable projects={projects} />
        </div>
      ) : (
        <EmptyState
          icon="history"
          title={query || status !== 'all' ? 'No clones match these filters' : 'No clone history yet'}
          description={
            query || status !== 'all'
              ? 'Try a different status or clear the search.'
              : 'Your first clone will show up here as soon as you start one.'
          }
        >
          {query || status !== 'all' ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatus('all');
              }}
              className="btn-ghost"
            >
              Clear filters
            </button>
          ) : (
            <Link to="/create-clone" className="btn-primary">
              Start a clone
            </Link>
          )}
        </EmptyState>
      )}
    </div>
  );
}
