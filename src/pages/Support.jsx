import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api.js';
import Icon from '../components/Icon.jsx';
import { EmptyState, Field, Notice, PageHeader, SectionCard, Spinner } from '../components/ui.jsx';
import { relativeTime, shortUrl } from '../utils/format.js';

const CATEGORIES = [
  { id: 'clone-issue', label: 'A specific clone failed or looks wrong' },
  { id: 'assets', label: 'Assets are missing or broken' },
  { id: 'api-key', label: 'API keys and credentials' },
  { id: 'billing', label: 'Billing and plan' },
  { id: 'other', label: 'Something else' },
];

const FAQ = [
  {
    q: 'Can Snag clone a site behind a login?',
    a: 'Not yet. The crawler only reaches public pages — private dashboards and authenticated apps are out of scope for now.',
  },
  {
    q: 'Why did my clone stop early?',
    a: 'Either the page limit was reached or the site blocked the crawler. Check the issues tab on the clone for the exact URLs and status codes.',
  },
  {
    q: 'Where are captured files stored?',
    a: 'On this server, inside the workspace data directory. Each clone has its own folder with pages, assets and a manifest.',
  },
  {
    q: 'Can I re-run a clone with different settings?',
    a: 'Use Retry on the clone details page to run the same configuration again, or start a new clone with a wider scope.',
  },
];

export default function Support() {
  const [tutorials, setTutorials] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState({ projectId: '', category: 'clone-issue', subject: '', message: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getTutorials(), api.getTickets(), api.getProjects({ limit: 100 }), api.getSettings()])
      .then(([tutorialRes, ticketRes, projectRes, settingsRes]) => {
        if (cancelled) return;
        setTutorials(tutorialRes.tutorials);
        setTickets(ticketRes.tickets);
        setProjects(projectRes.projects);
        setForm((prev) => ({ ...prev, email: settingsRes.settings.email || '' }));
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitted('');
    setSubmitting(true);
    try {
      const { ticket } = await api.createTicket({
        projectId: form.projectId || null,
        category: form.category,
        subject: form.subject,
        message: form.message,
        email: form.email,
      });
      setTickets((prev) => [
        {
          ...ticket,
          projectName: projects.find((p) => p.id === form.projectId)?.name || null,
          projectUrl: projects.find((p) => p.id === form.projectId)?.sourceUrl || null,
          category: form.category,
          message: form.message,
          email: form.email,
        },
        ...prev,
      ]);
      setForm((prev) => ({ ...prev, subject: '', message: '', projectId: '' }));
      setSubmitted('Request received. We will follow up at the email on your account.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Help"
        title="Support center"
        description="Tutorials for getting a clean capture, plus a direct line for issues with a specific clone."
      >
        <Link to="/clone-reports" className="btn-ghost">
          <Icon name="reports" className="h-4 w-4" />
          View reports
        </Link>
      </PageHeader>

      {error && !tutorials.length ? <Notice tone="danger">{error}</Notice> : null}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-12 text-sm text-mute">
          <Spinner />
          Loading help content…
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-mute">Tutorials</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {tutorials.map((tutorial) => (
                <article key={tutorial.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold text-chalk">{tutorial.title}</h3>
                    <span className="chip shrink-0">{tutorial.minutes} min</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-mute">{tutorial.summary}</p>
                  <ol className="mt-3 space-y-1.5">
                    {tutorial.steps.map((step, index) => (
                      <li key={step} className="flex gap-2 text-xs leading-relaxed text-mute">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line bg-ink-2 font-mono text-[9px] text-lime">
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <SectionCard
              title="Contact support"
              description="Attach a clone so we can look at the exact run."
            >
              <form onSubmit={submit} className="space-y-3.5">
                <Field label="Related clone" htmlFor="projectId" hint="Optional, but it speeds up triage.">
                  <select
                    id="projectId"
                    value={form.projectId}
                    onChange={(e) => update({ projectId: e.target.value })}
                    className="input"
                  >
                    <option value="">No specific clone</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} — {shortUrl(project.sourceUrl, 34)}
                      </option>
                    ))}
                  </select>
                </Field>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Topic" htmlFor="category">
                    <select
                      id="category"
                      value={form.category}
                      onChange={(e) => update({ category: e.target.value })}
                      className="input"
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Reply email" htmlFor="supportEmail">
                    <input
                      id="supportEmail"
                      type="email"
                      value={form.email}
                      onChange={(e) => update({ email: e.target.value })}
                      className="input"
                      placeholder="you@company.com"
                    />
                  </Field>
                </div>

                <Field label="Subject" htmlFor="subject">
                  <input
                    id="subject"
                    value={form.subject}
                    onChange={(e) => update({ subject: e.target.value })}
                    className="input"
                    placeholder="Assets missing on product pages"
                    maxLength={140}
                  />
                </Field>

                <Field label="What happened?" htmlFor="message">
                  <textarea
                    id="message"
                    rows={4}
                    value={form.message}
                    onChange={(e) => update({ message: e.target.value })}
                    className="input resize-y"
                    placeholder="Describe what you expected and what the clone produced."
                    maxLength={4000}
                  />
                </Field>

                {error ? <Notice tone="danger">{error}</Notice> : null}
                {submitted ? <Notice tone="success">{submitted}</Notice> : null}

                <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
                  {submitting ? <Spinner /> : <Icon name="support" className="h-4 w-4" />}
                  {submitting ? 'Sending…' : 'Send request'}
                </button>
              </form>
            </SectionCard>

            <div className="space-y-4">
              <SectionCard title="Common questions">
                <div className="divide-y divide-line/60">
                  {FAQ.map((item) => (
                    <details key={item.q} className="group py-2.5 first:pt-0 last:pb-0">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm text-chalk">
                        {item.q}
                        <Icon
                          name="chevron"
                          className="h-3.5 w-3.5 shrink-0 text-mute transition group-open:rotate-90"
                        />
                      </summary>
                      <p className="mt-1.5 text-xs leading-relaxed text-mute">{item.a}</p>
                    </details>
                  ))}
                </div>
              </SectionCard>

              <SectionCard title="Your requests" description="Most recent first.">
                {tickets.length ? (
                  <ul className="space-y-2">
                    {tickets.slice(0, 6).map((ticket) => (
                      <li key={ticket.id} className="rounded-lg border border-line bg-ink-2 px-3 py-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm text-chalk">{ticket.subject}</p>
                          <span className="chip shrink-0 capitalize">{ticket.status}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-mute">
                          {ticket.projectName ? `${ticket.projectName} · ` : ''}
                          {relativeTime(ticket.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon="support" title="No requests yet" description="Your support threads will appear here." />
                )}
              </SectionCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
