# Snag — app & website cloner

Snag is a single-workspace cloner: it crawls a public URL, stores captured pages and assets on disk, and serves
a downloadable ZIP. The frontend (React + Vite) and API (Express + SQLite) run in **one** container.

## Run it

```bash
docker compose -f docker-compose.base44.yml up -d --build
```

- `app` service (node:22) runs `npm install` from the bind-mounted source, then `npm run dev`
  (`concurrently` → `node --watch server/index.js` + `vite` on port 3000).
- Vite proxies `/api` to the Express server on `127.0.0.1:4000`, so there is a single origin on port 3000.
- Dependencies live in the `snag_node_modules` volume; captured clones and the SQLite database live in the
  `snag_data` volume mounted at `/data` (`DATA_DIR`). Deleting `snag_data` removes every clone.

## How it fits together

| Path | Purpose |
| --- | --- |
| `server/index.js` | REST API: projects, downloads, reports, settings, API keys, support, feature requests |
| `server/crawl.js` | The crawl engine — fetch, link discovery, asset download, HTML rewrite, ZIP input |
| `server/db.js` | SQLite schema (better-sqlite3) and helpers |
| `server/crypto.js` | AES-256-GCM encryption for stored provider API keys |
| `src/pages/*` | The eight workspace pages |
| `src/components/AppShell.jsx` | Sidebar / mobile drawer navigation |

Clone state lives in `projects`, with `pages`, `assets` and `errors` child rows. The crawl runs in-process
(`startClone`) and writes progress to the row, which the details page polls every 2s.

## Verify a change

```bash
curl -s localhost:3000/api/health            # {"ok":true,...}
curl -s -X POST localhost:3000/api/projects \
  -H 'content-type: application/json' \
  -d '{"sourceUrl":"https://example.com","maxPages":2,"maxDepth":1}'
curl -s localhost:3000/api/projects/<id>     # poll until status=completed
curl -s -o /tmp/clone.zip localhost:3000/api/projects/<id>/download
```

There is no test suite; verification is the live API plus the pages in the preview.

## Quirks worth knowing

- **No login.** The repository had no authentication, and Snag is a single-workspace tool: one settings row,
  one project list. Adding multi-user auth means adding a `users` table and scoping every query by user id.
- **API keys** are encrypted with `APP_SECRET` (delivered via `/run/base44/app.env`; a development placeholder
  sits in `.env.base44-defaults` and is overridden by the platform value). Keys are never returned to the
  browser — responses only carry a `••••last4` mask.
- **Crawling needs egress.** Private/loopback hosts are rejected (SSRF guard in `server/index.js`).
  Sites that block bots surface as `page` errors with the HTTP status, not silent empty clones.
- **Backend edits:** `node --watch` restarts the API on file changes; if a change does not appear, run
  `docker compose -f docker-compose.base44.yml restart app`. Frontend edits hot-reload via Vite.
- **Vite host allowlist:** `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` is passed through from the platform so the
  preview host is accepted; no config file edit is needed per sandbox.
