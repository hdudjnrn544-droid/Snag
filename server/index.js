import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import archiver from 'archiver';
import db, { nowIso, uid } from './db.js';
import { encryptSecret, maskSecret } from './crypto.js';
import { normalizeConfig, startClone, projectFilesDir } from './crawl.js';

const app = express();
const PORT = Number(process.env.API_PORT || 4000);

app.use(express.json({ limit: '1mb' }));

/* ---------------------------------- helpers ------------------------------------------------- */

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const toInt = (v, fallback) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};

function mapProject(row) {
  if (!row) return null;
  let settings = {};
  try {
    settings = JSON.parse(row.settings || '{}');
  } catch {
    settings = {};
  }
  return {
    id: row.id,
    name: row.name,
    sourceUrl: row.source_url,
    status: row.status,
    progress: row.progress,
    phase: row.phase,
    currentUrl: row.current_url || null,
    queuedPages: row.queued_pages || 0,
    assetsTotal: row.assets_total || 0,
    settings,
    summary: row.summary,
    failureReason: row.failure_reason,
    pagesCount: row.pages_count,
    assetsCount: row.assets_count,
    errorsCount: row.errors_count,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    durationSeconds:
      row.started_at && row.finished_at
        ? Math.max(0, Math.round((new Date(row.finished_at) - new Date(row.started_at)) / 1000))
        : null,
  };
}

function validateSourceUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return { error: 'Enter the URL of the site you want to clone.' };
  let url;
  try {
    url = new URL(value);
  } catch {
    return { error: 'That is not a valid URL — try something like https://example.com.' };
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    return { error: 'Only http:// and https:// URLs can be cloned.' };
  }
  if (url.username || url.password) {
    return { error: 'Remove the credentials from the URL and try again.' };
  }
  const host = url.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { error: 'Local and internal hosts cannot be cloned.' };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) {
      return { error: 'Private network addresses cannot be cloned.' };
    }
  }
  if (host === '[::1]' || host === '::1') {
    return { error: 'Local and internal hosts cannot be cloned.' };
  }
  return { url };
}

const assetTypesFrom = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return value.split(',').map((v) => v.trim()).filter(Boolean);
  return [];
};

const maskProvider = (row) => ({
  id: row.id,
  provider: row.provider,
  label: row.label,
  masked: row.masked,
  createdAt: row.created_at,
  lastUsedAt: row.last_used_at,
});

/* ------------------------------------ drafts --------------------------------- */

const DRAFT_ID = 'current';
const DRAFT_KEYS = [
  'sourceUrl',
  'name',
  'maxPages',
  'maxDepth',
  'includeAssets',
  'assetTypes',
  'respectRobots',
  'delayMs',
];

app.get('/api/drafts/current', (req, res) => {
  const row = db.prepare('SELECT payload, updated_at FROM clone_drafts WHERE id = ?').get(DRAFT_ID);
  if (!row) return res.json({ draft: null });
  let payload = {};
  try {
    payload = JSON.parse(row.payload);
  } catch {
    payload = {};
  }
  res.json({ draft: { payload, updatedAt: row.updated_at } });
});

app.put('/api/drafts/current', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const payload = {};
  for (const key of DRAFT_KEYS) {
    if (body[key] !== undefined) payload[key] = body[key];
  }
  const json = JSON.stringify(payload);
  if (json.length > 20000) return res.status(413).json({ error: 'That draft is too large to save.' });

  const updatedAt = nowIso();
  db.prepare(
    `INSERT INTO clone_drafts (id, payload, updated_at) VALUES (?,?,?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
  ).run(DRAFT_ID, json, updatedAt);
  res.json({ draft: { payload, updatedAt } });
});

app.delete('/api/drafts/current', (req, res) => {
  db.prepare('DELETE FROM clone_drafts WHERE id = ?').run(DRAFT_ID);
  res.json({ ok: true });
});

/* ----------------------------------- projects -------------------------------- */

app.get('/api/projects', (req, res) => {
  const status = String(req.query.status || 'all');
  const search = String(req.query.q || '').trim();
  const limit = clamp(toInt(req.query.limit, 100), 1, 200);

  const clauses = [];
  const params = [];
  if (['queued', 'processing', 'completed', 'failed'].includes(status)) {
    clauses.push('status = ?');
    params.push(status);
  }
  if (search) {
    clauses.push('(name LIKE ? OR source_url LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM projects ${where} ORDER BY created_at DESC LIMIT ${limit}`)
    .all(...params);
  res.json({ projects: rows.map(mapProject) });
});

app.get('/api/projects/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found.' });

  const pages = db
    .prepare('SELECT * FROM pages WHERE project_id = ? ORDER BY created_at ASC LIMIT 200')
    .all(row.id)
    .map((p) => ({
      id: p.id,
      url: p.url,
      path: p.path,
      statusCode: p.status_code,
      title: p.title,
      sizeBytes: p.size_bytes,
      depth: p.depth,
      filePath: p.file_path,
      createdAt: p.created_at,
    }));

  const assets = db
    .prepare('SELECT * FROM assets WHERE project_id = ? ORDER BY created_at ASC LIMIT 300')
    .all(row.id)
    .map((a) => ({
      id: a.id,
      url: a.url,
      type: a.type,
      status: a.status,
      sizeBytes: a.size_bytes,
      filePath: a.file_path,
      error: a.error,
      createdAt: a.created_at,
    }));

  const errors = db
    .prepare('SELECT * FROM errors WHERE project_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(row.id)
    .map((e) => ({ id: e.id, stage: e.stage, message: e.message, url: e.url, createdAt: e.created_at }));

  res.json({ project: mapProject(row), pages, assets, errors });
});

app.post('/api/projects', (req, res) => {
  const { sourceUrl, name } = req.body || {};
  const checked = validateSourceUrl(sourceUrl);
  if (checked.error) return res.status(400).json({ error: checked.error });

  const settings = normalizeConfig(req.body || {});
  const host = checked.url.hostname.replace(/^www\./, '');
  const projectName = String(name || '').trim().slice(0, 80) || host;

  const id = uid('prj_');
  db.prepare(
    `INSERT INTO projects (id, name, source_url, status, progress, phase, settings, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
  ).run(id, projectName, checked.url.href, 'queued', 0, 'Queued', JSON.stringify(settings), nowIso());

  // The form draft became a real clone, so it is no longer needed.
  db.prepare('DELETE FROM clone_drafts WHERE id = ?').run(DRAFT_ID);

  startClone(id);
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json({ project: mapProject(row) });
});

app.post('/api/projects/:id/retry', (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found.' });
  if (row.status === 'processing' || row.status === 'queued') {
    return res.status(409).json({ error: 'This clone is already running.' });
  }

  db.prepare('DELETE FROM pages WHERE project_id = ?').run(row.id);
  db.prepare('DELETE FROM assets WHERE project_id = ?').run(row.id);
  db.prepare('DELETE FROM errors WHERE project_id = ?').run(row.id);
  fs.rmSync(path.join(projectFilesDir(row.id)), { recursive: true, force: true });
  projectFilesDir(row.id);

  db.prepare(
    `UPDATE projects SET status = 'queued', progress = 0, phase = 'Queued', summary = NULL,
       failure_reason = NULL, pages_count = 0, assets_count = 0, errors_count = 0,
       size_bytes = 0, started_at = NULL, finished_at = NULL WHERE id = ?`,
  ).run(row.id);

  startClone(row.id);
  res.json({ project: mapProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(row.id)) });
});

app.delete('/api/projects/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found.' });
  db.prepare('DELETE FROM projects WHERE id = ?').run(row.id);
  fs.rmSync(path.join(projectFilesDir(row.id)), { recursive: true, force: true });
  res.json({ ok: true });
});

app.get('/api/projects/:id/download', async (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found.' });
  if (row.status !== 'completed') {
    return res.status(409).json({ error: 'This clone is not finished yet.' });
  }

  const dir = path.join(projectFilesDir(row.id));
  const pagesDir = path.join(dir, 'pages');
  const assetsDir = path.join(dir, 'assets');
  if (!fs.existsSync(pagesDir) || !fs.readdirSync(pagesDir).length) {
    return res.status(410).json({ error: 'The captured files for this clone are no longer available.' });
  }

  const project = mapProject(row);
  const filename = `${String(row.name || 'snag-clone').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'snag-clone'}.zip`;

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.on('error', (err) => res.destroy(err));
  archive.pipe(res);
  archive.directory(pagesDir, 'pages');
  if (fs.existsSync(assetsDir)) archive.directory(assetsDir, 'assets');
  archive.append(
    JSON.stringify(
      {
        tool: 'Snag',
        project: { id: project.id, name: project.name, sourceUrl: project.sourceUrl },
        capturedAt: project.finishedAt,
        settings: project.settings,
        pages: project.pagesCount,
        assets: project.assetsCount,
        errors: project.errorsCount,
      },
      null,
      2,
    ),
    { name: 'manifest.json' },
  );
  await archive.finalize();
});

app.get('/api/projects/:id/assets/:assetId', (req, res) => {
  const asset = db
    .prepare('SELECT * FROM assets WHERE id = ? AND project_id = ?')
    .get(req.params.assetId, req.params.id);
  if (!asset || !asset.file_path) return res.status(404).json({ error: 'Asset file not found.' });

  const dir = projectFilesDir(req.params.id);
  const abs = path.resolve(dir, asset.file_path);
  if (!abs.startsWith(path.resolve(dir)) || !fs.existsSync(abs)) {
    return res.status(404).json({ error: 'Asset file not found.' });
  }
  res.download(abs, path.basename(abs));
});

/* ----------------------------------- reports -------------------------------- */

app.get('/api/reports/summary', (req, res) => {
  const totals = db
    .prepare(
      `SELECT COUNT(*) AS projects,
         COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
         COALESCE(SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END), 0) AS processing,
         COALESCE(SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END), 0) AS queued,
         COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed,
         COALESCE(SUM(pages_count), 0) AS pages,
         COALESCE(SUM(assets_count), 0) AS assets,
         COALESCE(SUM(size_bytes), 0) AS bytes,
         COALESCE(SUM(errors_count), 0) AS errors
       FROM projects`,
    )
    .get();

  const finished = db
    .prepare(
      `SELECT started_at, finished_at FROM projects
       WHERE status = 'completed' AND started_at IS NOT NULL AND finished_at IS NOT NULL`,
    )
    .all();
  const durations = finished
    .map((r) => (new Date(r.finished_at) - new Date(r.started_at)) / 1000)
    .filter((n) => Number.isFinite(n) && n >= 0);
  const avgDurationSeconds = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : null;

  const attempted = totals.completed + totals.failed;
  const successRate = attempted ? Math.round((totals.completed / attempted) * 100) : null;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const activity = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    activity.push({ date: d.toISOString().slice(0, 10), count: 0, completed: 0, failed: 0 });
  }
  const byDate = new Map(activity.map((d) => [d.date, d]));
  for (const row of db.prepare('SELECT created_at, status FROM projects').all()) {
    const bucket = byDate.get(String(row.created_at).slice(0, 10));
    if (!bucket) continue;
    bucket.count += 1;
    if (row.status === 'completed') bucket.completed += 1;
    if (row.status === 'failed') bucket.failed += 1;
  }

  const errorStages = db
    .prepare(
      `SELECT stage, COUNT(*) AS count, MAX(created_at) AS last_at
       FROM errors GROUP BY stage ORDER BY count DESC`,
    )
    .all();

  const recentErrors = db
    .prepare(
      `SELECT e.id, e.project_id, e.stage, e.message, e.url, e.created_at, p.name AS project_name
       FROM errors e JOIN projects p ON p.id = e.project_id
       ORDER BY e.created_at DESC LIMIT 12`,
    )
    .all()
    .map((e) => ({
      id: e.id,
      projectId: e.project_id,
      projectName: e.project_name,
      stage: e.stage,
      message: e.message,
      url: e.url,
      createdAt: e.created_at,
    }));

  res.json({ totals, successRate, avgDurationSeconds, activity, errorStages, recentErrors });
});

/* ---------------------------------- settings -------------------------------- */

function readSettings() {
  const row = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  return {
    displayName: row.display_name,
    email: row.email,
    timezone: row.timezone,
    defaultMaxPages: row.default_max_pages,
    defaultMaxDepth: row.default_max_depth,
    defaultIncludeAssets: Boolean(row.default_include_assets),
    defaultAssetTypes: assetTypesFrom(row.default_asset_types),
    defaultRespectRobots: Boolean(row.default_respect_robots),
    defaultDelayMs: row.default_delay_ms,
    notifyOnComplete: Boolean(row.notify_on_complete),
    updatedAt: row.updated_at,
  };
}

app.get('/api/settings', (req, res) => {
  const apiKeys = db
    .prepare('SELECT * FROM api_keys ORDER BY created_at DESC')
    .all()
    .map(maskProvider);
  res.json({ settings: readSettings(), apiKeys });
});

app.put('/api/settings', (req, res) => {
  const body = req.body || {};
  const current = readSettings();

  const displayName = String(body.displayName ?? current.displayName).trim().slice(0, 80) || 'Snag workspace';
  const email = String(body.email ?? current.email).trim().slice(0, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  const timezone = String(body.timezone ?? current.timezone).trim().slice(0, 64) || 'UTC';
  const defaultMaxPages = clamp(toInt(body.defaultMaxPages, current.defaultMaxPages), 1, 50);
  const defaultMaxDepth = clamp(toInt(body.defaultMaxDepth, current.defaultMaxDepth), 0, 4);
  const defaultIncludeAssets =
    body.defaultIncludeAssets === undefined ? current.defaultIncludeAssets : Boolean(body.defaultIncludeAssets);
  const types = assetTypesFrom(body.defaultAssetTypes ?? current.defaultAssetTypes);
  const defaultAssetTypes = normalizeConfig({ assetTypes: types }).assetTypes;
  const defaultRespectRobots =
    body.defaultRespectRobots === undefined ? current.defaultRespectRobots : Boolean(body.defaultRespectRobots);
  const defaultDelayMs = clamp(toInt(body.defaultDelayMs, current.defaultDelayMs), 0, 5000);
  const notifyOnComplete =
    body.notifyOnComplete === undefined ? current.notifyOnComplete : Boolean(body.notifyOnComplete);

  db.prepare(
    `UPDATE settings SET display_name = ?, email = ?, timezone = ?, default_max_pages = ?,
       default_max_depth = ?, default_include_assets = ?, default_asset_types = ?,
       default_respect_robots = ?, default_delay_ms = ?, notify_on_complete = ?, updated_at = ?
     WHERE id = 1`,
  ).run(
    displayName,
    email,
    timezone,
    defaultMaxPages,
    defaultMaxDepth,
    defaultIncludeAssets ? 1 : 0,
    defaultAssetTypes.join(','),
    defaultRespectRobots ? 1 : 0,
    defaultDelayMs,
    notifyOnComplete ? 1 : 0,
    nowIso(),
  );

  res.json({ settings: readSettings() });
});

app.post('/api/settings/api-keys', (req, res) => {
  const { provider, label, key } = req.body || {};
  const cleanKey = String(key || '').trim();
  if (!provider) return res.status(400).json({ error: 'Choose a provider for this key.' });
  if (cleanKey.length < 8) return res.status(400).json({ error: 'That key looks too short to be valid.' });
  if (cleanKey.length > 500) return res.status(400).json({ error: 'That key is too long.' });

  const id = uid('key_');
  db.prepare(
    `INSERT INTO api_keys (id, provider, label, masked, secret, created_at)
     VALUES (?,?,?,?,?,?)`,
  ).run(
    id,
    String(provider).slice(0, 40),
    String(label || provider).trim().slice(0, 60) || String(provider),
    maskSecret(cleanKey),
    encryptSecret(cleanKey),
    nowIso(),
  );

  const row = db.prepare('SELECT * FROM api_keys WHERE id = ?').get(id);
  res.status(201).json({ apiKey: maskProvider(row) });
});

app.delete('/api/settings/api-keys/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM api_keys WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'API key not found.' });
  db.prepare('DELETE FROM api_keys WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

/* ----------------------------------- support -------------------------------- */

const TUTORIALS = [
  {
    id: 'first-clone',
    title: 'Run your first clone',
    summary: 'Point Snag at a URL, choose a scope, and get a downloadable archive.',
    minutes: 3,
    steps: [
      'Open Clone configuration and paste the site URL you want to capture.',
      'Set how many pages and how deep the crawler should follow links.',
      'Start the clone — progress updates live on the clone details page.',
      'Download the ZIP once the status reads Completed.',
    ],
  },
  {
    id: 'scope',
    title: 'Choose the right scope',
    summary: 'Keep runs fast and stay within a site’s tolerance for crawlers.',
    minutes: 4,
    steps: [
      'Lower the page limit for a quick structural snapshot.',
      'Raise depth only when you need nested routes.',
      'Keep “Respect robots.txt” on for production sites.',
      'Add a request delay if the site is small or rate limited.',
    ],
  },
  {
    id: 'assets',
    title: 'Capture assets reliably',
    summary: 'Styles, scripts, images, fonts and media are downloaded and relinked.',
    minutes: 5,
    steps: [
      'Enable “Download assets” in the clone configuration.',
      'Pick only the asset types you need to keep archives small.',
      'Assets over 8 MB are skipped and logged as issues.',
      'The captured HTML is rewritten to point at the local copies.',
    ],
  },
  {
    id: 'troubleshoot',
    title: 'Troubleshoot a failed clone',
    summary: 'Read the error log and retry with a narrower scope.',
    minutes: 6,
    steps: [
      'Open the clone details page and check the Errors tab.',
      'HTTP 403 or 429 usually means the site is blocking the crawler.',
      'Timeouts on large pages: reduce the page limit and retry.',
      'Use “Retry clone” to rerun with the same configuration.',
    ],
  },
];

app.get('/api/support/tutorials', (req, res) => {
  res.json({ tutorials: TUTORIALS });
});

app.get('/api/support/tickets', (req, res) => {
  const rows = db
    .prepare(
      `SELECT t.*, p.name AS project_name, p.source_url AS project_url
       FROM support_tickets t LEFT JOIN projects p ON p.id = t.project_id
       ORDER BY t.created_at DESC LIMIT 50`,
    )
    .all();
  res.json({
    tickets: rows.map((t) => ({
      id: t.id,
      projectId: t.project_id,
      projectName: t.project_name,
      projectUrl: t.project_url,
      email: t.email,
      category: t.category,
      subject: t.subject,
      message: t.message,
      status: t.status,
      createdAt: t.created_at,
    })),
  });
});

app.post('/api/support/tickets', (req, res) => {
  const { projectId, category, subject, message, email } = req.body || {};
  const cleanSubject = String(subject || '').trim().slice(0, 140);
  const cleanMessage = String(message || '').trim().slice(0, 4000);
  const cleanCategory = String(category || 'clone-issue').trim().slice(0, 40);

  if (cleanSubject.length < 3) return res.status(400).json({ error: 'Add a short subject for your issue.' });
  if (cleanMessage.length < 10) {
    return res.status(400).json({ error: 'Describe the issue in at least a few words.' });
  }
  if (projectId) {
    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) return res.status(400).json({ error: 'That clone no longer exists.' });
  }

  const id = uid('tkt_');
  db.prepare(
    `INSERT INTO support_tickets (id, project_id, email, category, subject, message, status, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
  ).run(
    id,
    projectId || null,
    String(email || '').trim().slice(0, 160) || null,
    cleanCategory,
    cleanSubject,
    cleanMessage,
    'open',
    nowIso(),
  );

  res.status(201).json({ ticket: { id, status: 'open', subject: cleanSubject, createdAt: nowIso() } });
});

/* ------------------------------ feature requests ---------------------------- */

app.get('/api/feature-requests', (req, res) => {
  const rows = db.prepare('SELECT * FROM feature_requests ORDER BY created_at DESC LIMIT 100').all();
  res.json({
    requests: rows.map((r) => ({
      id: r.id,
      title: r.title,
      area: r.area,
      priority: r.priority,
      description: r.description,
      status: r.status,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/feature-requests', (req, res) => {
  const { title, area, priority, description } = req.body || {};
  const cleanTitle = String(title || '').trim().slice(0, 120);
  const cleanDescription = String(description || '').trim().slice(0, 4000);
  if (cleanTitle.length < 4) return res.status(400).json({ error: 'Give your request a clear title.' });
  if (cleanDescription.length < 10) {
    return res.status(400).json({ error: 'Describe the feature in at least a few words.' });
  }

  const id = uid('fr_');
  db.prepare(
    `INSERT INTO feature_requests (id, title, area, priority, description, status, created_at)
     VALUES (?,?,?,?,?,?,?)`,
  ).run(
    id,
    cleanTitle,
    String(area || 'Crawler').slice(0, 40),
    String(priority || 'nice-to-have').slice(0, 20),
    cleanDescription,
    'submitted',
    nowIso(),
  );

  res.status(201).json({ request: { id, title: cleanTitle, status: 'submitted', createdAt: nowIso() } });
});

/* ------------------------------------ misc ---------------------------------- */

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'snag-api', time: nowIso() });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

app.use((err, req, res, next) => {
  console.error('[snag] request failed:', err?.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[snag] API listening on http://0.0.0.0:${PORT}`);
});
