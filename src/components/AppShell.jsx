import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';

const GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { to: '/create-clone', label: 'New clone', icon: 'plus' },
      { to: '/clone-history', label: 'History', icon: 'history' },
      { to: '/clone-reports', label: 'Reports', icon: 'reports' },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/settings', label: 'Settings', icon: 'settings' },
      { to: '/support', label: 'Support', icon: 'support' },
      { to: '/feature-requests', label: 'Feature requests', icon: 'spark' },
    ],
  },
];

function Brand({ onClick }) {
  return (
    <Link to="/dashboard" onClick={onClick} className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-lime text-ink shadow-glow">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h9a3 3 0 0 1 0 6H8" />
          <path d="M20 17h-9a3 3 0 0 1 0-6h5" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-white">Snag</span>
        <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-mute">Clone workspace</span>
      </span>
    </Link>
  );
}

function NavItems({ onNavigate }) {
  return (
    <nav className="space-y-6">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-mute/70">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
                      isActive
                        ? 'bg-panel-2 font-medium text-white ring-1 ring-inset ring-line'
                        : 'text-mute hover:bg-panel-2/50 hover:text-chalk'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        name={item.icon}
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-lime' : 'text-mute/80 group-hover:text-chalk'}`}
                      />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function AppShell({ children }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col justify-between border-r border-line bg-ink-2/70 px-3 py-5 backdrop-blur lg:flex">
        <div>
          <div className="px-1 pb-6">
            <Brand />
          </div>
          <NavItems />
        </div>
        <div className="space-y-3 px-1">
          <Link
            to="/create-clone"
            className="btn-primary w-full text-[13px] shadow-glow"
          >
            <Icon name="plus" className="h-4 w-4" />
            Start a clone
          </Link>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-panel/60 px-2.5 py-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime/60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-lime" />
            </span>
            <span className="text-[11px] text-mute">Crawler online</span>
          </div>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-ink/85 px-4 py-3 backdrop-blur lg:hidden">
          <Brand />
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="btn-ghost px-2.5 py-2"
            aria-label="Open navigation"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:py-9">{children}</main>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col justify-between overflow-y-auto border-r border-line bg-ink-2 px-3 py-4">
            <div>
              <div className="flex items-center justify-between px-1 pb-6">
                <Brand onClick={() => setOpen(false)} />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 text-mute hover:bg-panel-2 hover:text-chalk"
                  aria-label="Close navigation"
                >
                  <Icon name="close" className="h-5 w-5" />
                </button>
              </div>
              <NavItems onNavigate={() => setOpen(false)} />
            </div>
            <Link to="/create-clone" onClick={() => setOpen(false)} className="btn-primary mt-6 w-full">
              <Icon name="plus" className="h-4 w-4" />
              Start a clone
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
