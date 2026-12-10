import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import db, { DATA_DIR, nowIso, uid } from './db.js';

const USER_AGENT = 'SnagCloneBot/1.0 (+https://snag.app/bot)';
const PAGE_TIMEOUT_MS = 20000;
const ASSET_TIMEOUT_MS = 20000;
const MAX_PAGE_BYTES = 6 * 1024 * 1024;
const MAX_ASSET_BYTES = 8 * 1024 * 1024;
const CONCURRENCY = 4;

export const ASSET_TYPES = ['images', 'styles', 'scripts', 'fonts', 'media', 'other'];

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const toInt = (v, fallback) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};

export function normalizeConfig(input = {}) {
  const types = Array.isArray(input.assetTypes)
    ? input.assetTypes.filter((t) => ASSET_TYPES.includes(t))
    : [];
  return {
    maxPages: clamp(toInt(input.maxPages, 12), 1, 50),
    maxDepth: clamp(toInt(input.maxDepth, 2), 0, 4),
    includeAssets: input.includeAssets !== false,
    assetTypes: types.length ? types : ['images', 'styles', 'scripts', 'fonts', 'media'],
    respectRobots: input.respectRobots !== false,
    delayMs: clamp(toInt(input.delayMs, 250), 0, 5000),
    maxAssets: clamp(toInt(input.maxAssets, 60), 0, 200),
  };
}

export function projectFilesDir(projectId) {
  const dir = path.join(DATA_DIR, 'projects', projectId);
  fs.mkdirSync(path.join(dir, 'pages'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  return dir;
}

function describe(err) {
  const cause = err?.cause?.code || err?.cause?.message;
  return [err?.message || 'Unknown error', cause].filter(Boolean).join(' — ').slice(0, 500);
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function fileNameFor(rawUrl, fallbackExt = 'bin') {
  let pathname = '';
  try {
    pathname = new URL(rawUrl).pathname;
  } catch {
    pathname = '';
  }
  const base = pathname.split('/').filter(Boolean).pop() || 'index';
  const clean = slugify(decodeURIComponent(base)) || 'file';
  if (/\.[a-z0-9]{2,5}$/i.test(clean)) return clean;
  const ext = fallbackExt === 'html' ? 'html' : fallbackExt;
  return `${clean}.${ext}`;
}

function normalizePageUrl(href) {
  try {
    const u = new URL(href);
    u.hash = '';
    if (u.pathname !== '/' && u.pathname.endsWith('/')) u.pathname = u.pathname.slice(0, -1);
    return u.href;
  } catch {
    return href;
  }
}

function classifyAsset(tag, url) {
  let ext = '';
  try {
    ext = (new URL(url).pathname.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
  } catch {
    ext = '';
  }
  if (tag === 'script') return 'scripts';
  if (tag === 'style') return 'styles';
  if (['woff', 'woff2', 'ttf', 'otf', 'eot'].includes(ext)) return 'fonts';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'ico', 'bmp'].includes(ext)) return 'images';
  if (['mp4', 'webm', 'ogg', 'mp3', 'wav', 'm4a', 'mov'].includes(ext)) return 'media';
  if (tag === 'img' || tag === 'image') return 'images';
  return 'other';
}

async function fetchWithTimeout(url, { accept, timeout = PAGE_TIMEOUT_MS } = {}) {
  const res = await fetch(url, {
    headers: {
      'user-agent': USER_AGENT,
      accept: accept || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': 'en-US,en;q=0.9',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  return { res, buf, finalUrl: res.url || url };
}

async function loadRobots(origin) {
  try {
    const { res, buf } = await fetchWithTimeout(`${origin}/robots.txt`, {
      accept: 'text/plain',
      timeout: 8000,
    });
    if (!res.ok) return null;
    const rules = [];
    let applies = false;
    for (const rawLine of buf.toString('utf8').split('\n')) {
      const line = rawLine.trim().toLowerCase();
      if (line.startsWith('user-agent:')) {
        applies = line.slice(11).trim() === '*';
      } else if (applies && line.startsWith('disallow:')) {
        const rule = line.slice(9).trim();
        if (rule) rules.push(rule);
      }
    }
    return rules;
  } catch {
    return null;
  }
}

function robotsAllows(rules, pathname) {
  if (!rules || !rules.length) return true;
  return !rules.some((rule) => (rule === '/' ? true : pathname.startsWith(rule)));
}

async function mapLimit(items, limit, fn) {
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    for (;;) {
      const index = cursor++;
      if (index >= items.length) return;
      await fn(items[index]);
    }
  });
  await Promise.all(workers);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const running = new Set();

export function startClone(projectId) {
  if (running.has(projectId)) return;
  running.add(projectId);
  runClone(projectId)
    .catch((err) => {
      markFailed(projectId, describe(err));
    })
    .finally(() => running.delete(projectId));
}

function markFailed(projectId, reason) {
  const counts = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM pages WHERE project_id = @id) AS pages,
              (SELECT COUNT(*) FROM assets WHERE project_id = @id AND status = 'saved') AS assets,
              (SELECT COUNT(*) FROM errors WHERE project_id = @id) AS errors,
              (SELECT COALESCE(SUM(size_bytes), 0) FROM assets WHERE project_id = @id) AS bytes`,
    )
    .get({ id: projectId });
  db.prepare(
    `UPDATE projects SET status = 'failed', phase = 'Failed', progress = 100,
       failure_reason = ?, pages_count = ?, assets_count = ?, errors_count = ?,
       size_bytes = ?, current_url = NULL, queued_pages = 0, finished_at = ? WHERE id = ?`,
  ).run(reason, counts.pages, counts.assets, counts.errors, counts.bytes, nowIso(), projectId);
}

export async function runClone(projectId) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return;

  const cfg = normalizeConfig(JSON.parse(project.settings || '{}'));
  const dir = projectFilesDir(projectId);
  const root = new URL(project.source_url);
  const origin = root.origin;

  db.prepare(
    `UPDATE projects SET status = 'processing', progress = 3, phase = 'Fetching source page',
       started_at = COALESCE(started_at, ?), finished_at = NULL, failure_reason = NULL,
       pages_count = 0, assets_count = 0, errors_count = 0, size_bytes = 0,
       current_url = ?, queued_pages = 1, assets_total = 0 WHERE id = ?`,
  ).run(nowIso(), root.href, projectId);

  let errorCount = 0;
  const recordError = (stage, message, url) => {
    errorCount += 1;
    db.prepare(
      'INSERT INTO errors (id, project_id, stage, message, url, created_at) VALUES (?,?,?,?,?,?)',
    ).run(uid('err_'), projectId, stage, String(message).slice(0, 500), url || null, nowIso());
  };

  const robots = cfg.respectRobots ? await loadRobots(origin) : null;
  const queue = [{ url: root.href, depth: 0 }];
  const seenPages = new Set([normalizePageUrl(root.href)]);
  const assetCandidates = new Map();
  const savedAssets = new Map();
  const pageFiles = [];
  let pagesFetched = 0;
  let assetsSaved = 0;
  let totalBytes = 0;
  let rootFailure = null;

  const addAsset = (rawUrl, tag, pageUrl) => {
    if (!rawUrl || typeof rawUrl !== 'string') return;
    if (rawUrl.startsWith('data:') || rawUrl.startsWith('javascript:')) return;
    let abs;
    try {
      abs = new URL(rawUrl, pageUrl);
    } catch {
      return;
    }
    if (!/^https?:$/.test(abs.protocol)) return;
    abs.hash = '';
    const url = abs.href;
    if (assetCandidates.has(url)) return;
    if (assetCandidates.size >= cfg.maxAssets) return;
    const type = classifyAsset(tag, url);
    if (!cfg.assetTypes.includes(type)) return;
    assetCandidates.set(url, { type });
  };

  const collectAssets = ($, pageUrl) => {
    $('img[src]').each((_, el) => addAsset($(el).attr('src'), 'img', pageUrl));
    $('script[src]').each((_, el) => addAsset($(el).attr('src'), 'script', pageUrl));
    $('link[rel~="stylesheet"][href]').each((_, el) => addAsset($(el).attr('href'), 'style', pageUrl));
    $('link[rel~="icon"][href]').each((_, el) => addAsset($(el).attr('href'), 'img', pageUrl));
    $('video[src]').each((_, el) => addAsset($(el).attr('src'), 'media', pageUrl));
    $('audio[src]').each((_, el) => addAsset($(el).attr('src'), 'media', pageUrl));
    $('source[src]').each((_, el) => addAsset($(el).attr('src'), 'media', pageUrl));
  };

  try {
    while (queue.length && pagesFetched < cfg.maxPages) {
      const item = queue.shift();
      db.prepare('UPDATE projects SET current_url = ?, queued_pages = ?, phase = ? WHERE id = ?').run(
        item.url,
        queue.length,
        pagesFetched === 0 ? 'Fetching source page' : `Capturing page ${pagesFetched + 1}`,
        projectId,
      );
      try {
        const { res, buf, finalUrl } = await fetchWithTimeout(item.url);
        if (!res.ok) {
          recordError('page', `HTTP ${res.status} ${res.statusText || ''}`.trim(), item.url);
          continue;
        }
        const contentType = res.headers.get('content-type') || '';
        if (contentType && !/html|xml/i.test(contentType)) {
          recordError('page', `Unsupported content type: ${contentType.split(';')[0]}`, item.url);
          continue;
        }
        if (buf.length > MAX_PAGE_BYTES) {
          recordError('page', `Page larger than ${MAX_PAGE_BYTES / 1024 / 1024} MB`, item.url);
          continue;
        }

        const html = buf.toString('utf8');
        const $ = cheerio.load(html);
        const title = ($('title').first().text() || '').trim();
        const index = pagesFetched + 1;
        const relPath = `pages/${String(index).padStart(3, '0')}-${fileNameFor(item.url, 'html')}`;
        const absPath = path.join(dir, relPath);
        fs.writeFileSync(absPath, html);
        totalBytes += buf.length;

        db.prepare(
          `INSERT INTO pages (id, project_id, url, path, status_code, title, size_bytes, depth, file_path, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
        ).run(
          uid('pg_'),
          projectId,
          item.url,
          new URL(item.url).pathname,
          res.status,
          title.slice(0, 200),
          buf.length,
          item.depth,
          relPath,
          nowIso(),
        );

        pageFiles.push({ filePath: absPath, url: finalUrl });
        pagesFetched += 1;

        if (item.depth < cfg.maxDepth) {
          $('a[href]').each((_, el) => {
            const href = $(el).attr('href');
            if (!href) return;
            let abs;
            try {
              abs = new URL(href, item.url);
            } catch {
              return;
            }
            if (abs.origin !== origin || !/^https?:$/.test(abs.protocol)) return;
            abs.hash = '';
            if (robots && !robotsAllows(robots, abs.pathname)) return;
            const key = normalizePageUrl(abs.href);
            if (seenPages.has(key)) return;
            if (seenPages.size >= cfg.maxPages * 6) return;
            seenPages.add(key);
            queue.push({ url: abs.href, depth: item.depth + 1 });
          });
        }

        if (cfg.includeAssets) collectAssets($, finalUrl);

        const expectedPages = Math.min(cfg.maxPages, pagesFetched + queue.length);
        db.prepare(
          'UPDATE projects SET pages_count = ?, progress = ?, phase = ?, queued_pages = ? WHERE id = ?',
        ).run(
          pagesFetched,
          Math.min(60, 5 + Math.round(55 * (expectedPages ? pagesFetched / expectedPages : 1))),
          `Captured ${pagesFetched} page${pagesFetched === 1 ? '' : 's'}`,
          queue.length,
          projectId,
        );
      } catch (err) {
        recordError('page', describe(err), item.url);
        if (pagesFetched === 0) rootFailure = describe(err);
      }
      if (cfg.delayMs) await sleep(cfg.delayMs);
    }

    if (pagesFetched === 0) {
      throw new Error(rootFailure || 'No pages could be captured from that URL');
    }

    if (cfg.includeAssets && assetCandidates.size) {
      const list = [...assetCandidates.entries()].map(([url, meta], i) => ({ url, ...meta, i }));
      let processed = 0;
      db.prepare(
        'UPDATE projects SET progress = ?, phase = ?, assets_total = ?, queued_pages = 0, current_url = ? WHERE id = ?',
      ).run(
        62,
        `Downloading ${list.length} asset${list.length === 1 ? '' : 's'}`,
        list.length,
        list[0].url,
        projectId,
      );

      await mapLimit(list, CONCURRENCY, async (asset) => {
        try {
          db.prepare('UPDATE projects SET current_url = ? WHERE id = ?').run(asset.url, projectId);
          const { res, buf } = await fetchWithTimeout(asset.url, {
            accept: '*/*',
            timeout: ASSET_TIMEOUT_MS,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          if (buf.length > MAX_ASSET_BYTES) {
            throw new Error(`Asset larger than ${MAX_ASSET_BYTES / 1024 / 1024} MB`);
          }
          const relPath = `assets/${String(asset.i + 1).padStart(3, '0')}-${fileNameFor(asset.url, asset.type)}`;
          fs.writeFileSync(path.join(dir, relPath), buf);
          savedAssets.set(asset.url, { rel: relPath, size: buf.length });
          assetsSaved += 1;
          totalBytes += buf.length;
          db.prepare(
            `INSERT INTO assets (id, project_id, url, type, status, size_bytes, file_path, created_at)
             VALUES (?,?,?,?,?,?,?,?)`,
          ).run(uid('as_'), projectId, asset.url, asset.type, 'saved', buf.length, relPath, nowIso());
        } catch (err) {
          recordError('asset', describe(err), asset.url);
          db.prepare(
            `INSERT INTO assets (id, project_id, url, type, status, size_bytes, file_path, error, created_at)
             VALUES (?,?,?,?,?,?,?,?,?)`,
          ).run(uid('as_'), projectId, asset.url, asset.type, 'failed', 0, null, describe(err), nowIso());
        } finally {
          processed += 1;
          db.prepare('UPDATE projects SET progress = ?, assets_count = ?, assets_total = ? WHERE id = ?').run(
            62 + Math.round(33 * (processed / list.length)),
            assetsSaved,
            list.length,
            projectId,
          );
        }
      });
    }

    db.prepare(
      'UPDATE projects SET progress = ?, phase = ?, current_url = NULL, queued_pages = 0 WHERE id = ?',
    ).run(97, 'Bundling archive', projectId);

    // Point the captured HTML at the local copies so the archive opens standalone.
    if (savedAssets.size) {
      db.prepare('UPDATE projects SET progress = ?, phase = ? WHERE id = ?').run(
        98,
        'Rewriting captured markup',
        projectId,
      );
      for (const page of pageFiles) {
        try {
          const $ = cheerio.load(fs.readFileSync(page.filePath, 'utf8'));
          let changed = false;
          $('[src], [href], [poster]').each((_, el) => {
            for (const attr of ['src', 'href', 'poster']) {
              const value = $(el).attr(attr);
              if (!value) continue;
              let abs;
              try {
                abs = new URL(value, page.url);
              } catch {
                continue;
              }
              abs.hash = '';
              const hit = savedAssets.get(abs.href);
              if (hit) {
                $(el).attr(attr, path.posix.relative('pages', hit.rel));
                changed = true;
              }
            }
          });
          if (changed) fs.writeFileSync(page.filePath, $.html());
        } catch {
          // A page that cannot be rewritten stays as captured.
        }
      }
    }

    const summary = `Captured ${pagesFetched} page${pagesFetched === 1 ? '' : 's'} and ${assetsSaved} asset${
      assetsSaved === 1 ? '' : 's'
    } from ${origin}${errorCount ? ` · ${errorCount} issue${errorCount === 1 ? '' : 's'} logged` : ''}`;

    db.prepare(
      `UPDATE projects SET status = 'completed', progress = 100, phase = 'Clone ready', summary = ?,
         pages_count = ?, assets_count = ?, errors_count = ?, size_bytes = ?, current_url = NULL,
         queued_pages = 0, assets_total = ?, finished_at = ? WHERE id = ?`,
    ).run(summary, pagesFetched, assetsSaved, errorCount, totalBytes, assetsSaved, nowIso(), projectId);
  } catch (err) {
    recordError('clone', describe(err), project.source_url);
    markFailed(projectId, describe(err));
  }
}
