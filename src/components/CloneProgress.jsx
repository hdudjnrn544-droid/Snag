import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { Progress, Spinner } from './ui.jsx';
import { formatDuration, shortUrl } from '../utils/format.js';

const STEPS = [
  { id: 'queued', label: 'Queued' },
  { id: 'pages', label: 'Capture pages' },
  { id: 'assets', label: 'Download assets' },
  { id: 'bundle', label: 'Bundle archive' },
];

function activeStep(project) {
  if (project.status === 'completed') return STEPS.length;
  const progress = Number(project.progress) || 0;
  if (progress >= 96) return 3;
  if (progress >= 62) return 2;
  if (progress >= 5) return 1;
  return 0;
}

function stepState(index, current, status) {
  if (status === 'completed' || index < current) return 'done';
  if (status === 'failed') return 'pending';
  return index === current ? 'active' : 'pending';
}

const STEP_STYLES = {
  done: 'border-lime/40 bg-lime/15 text-lime',
  active: 'border-lime/60 bg-lime/10 text-lime',
  pending: 'border-line bg-ink-2 text-mute',
};

export default function CloneProgress({ project }) {
  const [now, setNow] = useState(() => Date.now());
  const running = project.status === 'queued' || project.status === 'processing';

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const startedAt = new Date(project.startedAt || project.createdAt).getTime();
  const elapsed = Number.isFinite(startedAt) ? Math.max(0, Math.round((now - startedAt) / 1000)) : 0;
  const progress = Number(project.progress) || 0;
  const current = activeStep(project);
  const remaining =
    progress >= 5 && progress < 100 && elapsed >= 3
      ? Math.round((elapsed / progress) * (100 - progress))
      : null;
  const queueCapacity = project.settings?.maxPages
    ? Math.max(0, project.settings.maxPages - project.pagesCount)
    : project.queuedPages || 0;
  const queuedPages = Math.min(project.queuedPages || 0, queueCapacity);

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm text-chalk">
            {running ? (
              <Spinner className="h-4 w-4 text-lime" />
            ) : (
              <Icon name="check" className="h-4 w-4 text-lime" />
            )}
            <span className="truncate font-medium">{project.phase || 'Working'}</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono text-mute">{formatDuration(elapsed)} elapsed</span>
            <span className="font-mono text-sm font-semibold text-lime">{progress}%</span>
          </div>
        </div>
        <Progress
          value={progress}
          tone={project.status === 'queued' ? 'violet' : 'lime'}
          className="mt-3"
        />
      </div>

      <ol className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3.5 sm:grid-cols-4 sm:px-5">
        {STEPS.map((step, index) => {
          const state = stepState(index, current, project.status);
          return (
            <li key={step.id} className="flex min-w-0 items-center gap-2">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${
                  STEP_STYLES[state]
                } ${state === 'active' && running ? 'animate-pulse' : ''}`}
              >
                {state === 'done' ? <Icon name="check" className="h-3 w-3" /> : index + 1}
              </span>
              <span
                className={`truncate text-[11.5px] ${
                  state === 'pending' ? 'text-mute' : 'font-medium text-chalk'
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-2 border-t border-line px-4 py-3.5 text-xs sm:grid-cols-2 sm:px-5">
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <span className="text-mute">Pages</span>
          <span className="font-mono text-chalk">
            {project.pagesCount}
            {queuedPages ? <span className="text-mute"> · {queuedPages} queued</span> : null}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <span className="text-mute">Assets</span>
          <span className="font-mono text-chalk">
            {project.assetsCount}
            {project.assetsTotal ? <span className="text-mute"> of {project.assetsTotal}</span> : null}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <span className="text-mute">Est. remaining</span>
          <span className="font-mono text-chalk">
            {remaining === null ? 'Calculating…' : remaining <= 1 ? 'Finishing…' : formatDuration(remaining)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <span className="text-mute">Refresh</span>
          <span className="text-chalk">Automatic, every 2s</span>
        </div>
        {project.currentUrl ? (
          <p className="mono min-w-0 truncate text-[11px] text-mute sm:col-span-2">
            <span className="text-mute/70">Now:</span> {shortUrl(project.currentUrl, 70)}
          </p>
        ) : null}
      </div>
    </section>
  );
}
