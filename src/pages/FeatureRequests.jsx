import { useEffect, useState } from 'react';
import { api } from '../utils/api.js';
import Icon from '../components/Icon.jsx';
import { EmptyState, Field, Notice, PageHeader, SectionCard, Spinner } from '../components/ui.jsx';
import { relativeTime } from '../utils/format.js';

const AREAS = ['Crawler', 'Assets', 'Reports', 'Integrations', 'Interface', 'Other'];
const PRIORITIES = [
  { id: 'nice-to-have', label: 'Nice to have' },
  { id: 'important', label: 'Important' },
  { id: 'critical', label: 'Blocking my work' },
];

export default function FeatureRequests() {
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ title: '', area: 'Crawler', priority: 'nice-to-have', description: '' });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState('');

  useEffect(() => {
    api
      .getFeatureRequests()
      .then(({ requests: rows }) => setRequests(rows))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitted('');
    setSubmitting(true);
    try {
      const { request } = await api.createFeatureRequest(form);
      setRequests((prev) => [
        { ...request, area: form.area, priority: form.priority, description: form.description },
        ...prev,
      ]);
      setForm((prev) => ({ ...prev, title: '', description: '' }));
      setSubmitted('Request submitted — it is queued for review.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Roadmap"
        title="Feature requests"
        description="Tell us what the cloner should do next — new capture modes, deeper reports, or integrations."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <SectionCard title="Submit a request" description="Be specific about the site behaviour you need to capture.">
          <form onSubmit={submit} className="space-y-3.5">
            <Field label="Title" htmlFor="title">
              <input
                id="title"
                value={form.title}
                onChange={(e) => update({ title: e.target.value })}
                className="input"
                placeholder="Clone sites behind a login using stored cookies"
                maxLength={120}
              />
            </Field>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Area" htmlFor="area">
                <select id="area" value={form.area} onChange={(e) => update({ area: e.target.value })} className="input">
                  {AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Priority" htmlFor="priority">
                <select
                  id="priority"
                  value={form.priority}
                  onChange={(e) => update({ priority: e.target.value })}
                  className="input"
                >
                  {PRIORITIES.map((priority) => (
                    <option key={priority.id} value={priority.id}>
                      {priority.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Details" htmlFor="description" hint="What problem does it solve, and how would it work?">
              <textarea
                id="description"
                rows={5}
                value={form.description}
                onChange={(e) => update({ description: e.target.value })}
                className="input resize-y"
                placeholder="I clone customer portals for QA. Right now the crawler only reaches the public marketing pages…"
                maxLength={4000}
              />
            </Field>

            {error ? <Notice tone="danger">{error}</Notice> : null}
            {submitted ? <Notice tone="success">{submitted}</Notice> : null}

            <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
              {submitting ? <Spinner /> : <Icon name="spark" className="h-4 w-4" />}
              {submitting ? 'Submitting…' : 'Submit request'}
            </button>
          </form>
        </SectionCard>

        <SectionCard title="Submitted requests" description="Everything you have proposed so far.">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-mute">
              <Spinner />
              Loading…
            </div>
          ) : requests.length ? (
            <ul className="space-y-2">
              {requests.map((request) => (
                <li key={request.id} className="rounded-lg border border-line bg-ink-2 px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-chalk">{request.title}</p>
                    <span className="chip shrink-0 capitalize">{request.status}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-mute">
                    {request.area} · {request.priority} · {relativeTime(request.createdAt)}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-mute">{request.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon="spark"
              title="No requests yet"
              description="Your ideas show up here once submitted."
            />
          )}
        </SectionCard>
      </div>
    </div>
  );
}
