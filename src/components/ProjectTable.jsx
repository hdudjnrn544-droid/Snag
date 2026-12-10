import { Link } from 'react-router-dom';
import { StatusBadge } from './ui.jsx';
import { relativeTime, shortUrl } from '../utils/format.js';

export default function ProjectTable({ projects }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="table-head py-2 pr-3">Project</th>
              <th className="table-head py-2 pr-3">Status</th>
              <th className="table-head py-2 pr-3">Pages</th>
              <th className="table-head py-2 pr-3">Assets</th>
              <th className="table-head py-2 pr-3">Created</th>
              <th className="table-head py-2 text-right">Open</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-line/60 transition last:border-0 hover:bg-panel-2/40">
                <td className="max-w-[280px] py-3 pr-3">
                  <Link
                    to={`/clone-details?id=${p.id}`}
                    className="block truncate font-medium text-chalk transition hover:text-lime"
                  >
                    {p.name}
                  </Link>
                  <span className="mono block truncate text-mute">{shortUrl(p.sourceUrl, 44)}</span>
                </td>
                <td className="py-3 pr-3">
                  <StatusBadge status={p.status} />
                </td>
                <td className="py-3 pr-3 font-mono text-[12.5px] text-mute">{p.pagesCount}</td>
                <td className="py-3 pr-3 font-mono text-[12.5px] text-mute">{p.assetsCount}</td>
                <td className="whitespace-nowrap py-3 pr-3 text-xs text-mute">{relativeTime(p.createdAt)}</td>
                <td className="py-3 text-right">
                  <Link
                    to={`/clone-details?id=${p.id}`}
                    className="text-xs font-medium text-lime underline-offset-2 hover:underline"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden">
        {projects.map((p) => (
          <li key={p.id}>
            <Link
              to={`/clone-details?id=${p.id}`}
              className="block rounded-lg border border-line bg-ink-2/60 px-3 py-3 transition hover:border-mute/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-chalk">{p.name}</p>
                  <p className="mono mt-0.5 truncate text-mute">{shortUrl(p.sourceUrl, 34)}</p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-2 flex items-center gap-3 text-[11px] text-mute">
                <span>{relativeTime(p.createdAt)}</span>
                <span className="text-line">•</span>
                <span className="font-mono">
                  {p.pagesCount} page{p.pagesCount === 1 ? '' : 's'}
                </span>
                <span className="font-mono">
                  {p.assetsCount} asset{p.assetsCount === 1 ? '' : 's'}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
