import Icon from './Icon.jsx';

const STATUS_STYLES = {
  queued: { label: 'Queued', className: 'border-mute/30 bg-mute/10 text-mute' },
  processing: { label: 'Processing', className: 'border-violet/40 bg-violet/10 text-violet' },
  completed: { label: 'Completed', className: 'border-lime/40 bg-lime/10 text-lime' },
  failed: { label: 'Failed', className: 'border-red-500/40 bg-red-500/10 text-red-300' },
};

export function StatusBadge({ status, className = '' }) {
  const meta = STATUS_STYLES[status] || STATUS_STYLES.queued;
  const pulsing = status === 'processing' || status === 'queued';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${meta.className} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${pulsing ? 'animate-pulse' : ''}`} />
      {meta.label}
    </span>
  );
}

export function Progress({ value = 0, tone = 'lime', className = '' }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const bar =
    tone === 'danger' ? 'bg-red-400' : tone === 'violet' ? 'bg-violet' : 'bg-lime';
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07] ${className}`}>
      <div
        className={`h-full rounded-full ${bar} transition-[width] duration-500`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function StatCard({ label, value, hint, icon = 'layers' }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-mute">{label}</p>
        <Icon name={icon} className="h-4 w-4 text-mute/70" />
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-chalk">{value}</p>
      {hint ? <p className="mt-1 text-xs text-mute">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, children }) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-lime/80">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">{description}</p> : null}
      </div>
      {children ? <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function EmptyState({ icon = 'file', title, description, children }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-panel-2 text-mute">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <h3 className="text-sm font-semibold text-chalk">{title}</h3>
      {description ? <p className="max-w-sm text-sm leading-relaxed text-mute">{description}</p> : null}
      {children ? <div className="mt-2 flex flex-wrap items-center justify-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Spinner({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={`animate-spin ${className}`} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

const NOTICE_STYLES = {
  info: 'border-line bg-panel-2 text-mute',
  success: 'border-lime/30 bg-lime/[0.07] text-lime',
  danger: 'border-red-500/30 bg-red-500/[0.07] text-red-300',
  warn: 'border-amber-400/30 bg-amber-400/[0.07] text-amber-200',
};

export function Notice({ tone = 'info', title, children }) {
  return (
    <div className={`rounded-lg border px-3.5 py-3 text-sm leading-relaxed ${NOTICE_STYLES[tone] || NOTICE_STYLES.info}`}>
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={title ? 'mt-0.5' : ''}>{children}</div>
    </div>
  );
}

export function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {error ? (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <Icon name="alert" className="h-3.5 w-3.5" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs leading-relaxed text-mute">{hint}</p>
      ) : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, id }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-line bg-ink-2 px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-chalk">{label}</p>
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-mute">{description}</p> : null}
      </div>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition ${
          checked ? 'border-lime/60 bg-lime/25' : 'border-line bg-panel-2'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all ${
            checked ? 'left-[22px] bg-lime' : 'left-0.5 bg-mute'
          }`}
          style={{ height: 18, width: 18 }}
        />
      </button>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${
              active
                ? 'bg-panel-2 text-white ring-1 ring-inset ring-line'
                : 'text-mute hover:bg-panel-2/60 hover:text-chalk'
            }`}
          >
            {tab.label}
            {tab.count !== undefined ? ' ' : null}
            {tab.count !== undefined ? (
              <span className={`ml-1 font-mono text-[11px] ${active ? 'text-lime' : 'text-mute/70'}`}>
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function SectionCard({ title, description, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-chalk">{title}</h2>
            {description ? <p className="mt-1 text-xs leading-relaxed text-mute">{description}</p> : null}
          </div>
          {action}
        </header>
      )}
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}
