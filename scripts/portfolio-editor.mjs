import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { publishPortfolio } from './publish-portfolio.mjs';
import { analyticsConfigured, visitorAnalytics, visitHistoryCsv } from './visitor-analytics.mjs';

const port = 4322;
const host = `127.0.0.1:${port}`;
const origin = `http://${host}`;
const workspace = new URL('../', import.meta.url);
try {
  process.loadEnvFile(fileURLToPath(new URL('.env.local', workspace)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const dataFile = new URL('src/data/portfolio.json', workspace);
const buildMarker = new URL('.astro/portfolio-last-build', workspace);
const bodyLimit = 96_000;
let updating = false;

async function lastBuiltAt() {
  try {
    return (await stat(buildMarker)).mtime.toISOString();
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function savePortfolio(data) {
  const temporaryFile = new URL(`src/data/.portfolio-${randomUUID()}.tmp`, workspace);
  try {
    await writeFile(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
    await rename(temporaryFile, dataFile);
  } finally {
    await rm(temporaryFile, { force: true });
  }
}

function buildPortfolio() {
  return new Promise((resolve) => {
    const build = spawn(process.execPath, [fileURLToPath(new URL('node_modules/astro/astro.js', workspace)), 'build'], {
      cwd: workspace,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
      stdio: 'inherit',
    });
    build.once('error', (error) => {
      console.error(error);
      resolve(false);
    });
    build.once('exit', (code) => resolve(code === 0));
  });
}

async function readForm(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > bodyLimit) return null;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const sections = ['profile', 'education', 'experience', 'projects', 'honors', 'toolkit', 'contacts', 'portfolioFacts'];
const editor = await readFile(new URL('editor.html', import.meta.url));
const favicon = await readFile(new URL('public/favicon-code.png', workspace));
let version = randomUUID();

function field(value, limit = 160, required = false) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > limit || (required && !text)) throw new Error('Check the required fields and text lengths.');
  return text;
}

function optionalField(value, limit) {
  const text = field(value, limit);
  return /^n\/?a$/i.test(text) ? '' : text;
}

function linkFor(link, contact = false) {
  const label = field(link.label, 60, true);
  const href = field(link.href, 2048, true);
  const url = URL.parse(href);
  if (!url || url.username || url.password || !['http:', 'https:'].includes(url.protocol)) {
    if (contact && /^mailto:[^\s?@]+@[^\s?@]+\.[^\s?@]+$/i.test(href)) return { label, href };
    if (contact && /^tel:\+?\d{7,15}$/.test(href)) return { label, href };
    throw new Error(contact ? 'Enter a complete web address, email address, or phone number.' : 'Use a complete web address beginning with https:// or http://.');
  }
  const kind = ['github', 'devpost', 'other'].includes(link.kind) ? link.kind : undefined;
  return { label, href: url.href, kind };
}

function recordFor(section, value, original) {
  if (section === 'profile') {
    return { name: field(value.name, 100, true), summary: field(value.summary, 1500, true) };
  }
  if (section === 'contacts') return linkFor(value, true);
  if (['toolkit', 'honors', 'portfolioFacts'].includes(section)) return field(value, 1500, true);

  const descriptionText = typeof value.description === 'string'
    ? value.description
    : [field(value.summary, 4000), field(value.details, 8000).split(/\r?\n/).filter(Boolean).map(line => '• ' + line).join('\n')].filter(Boolean).join('\n');
  const description = optionalField(descriptionText, 8000).split(/\r?\n/);
  const bulletMarker = /^\s*[-•]\s+/;
  const entry = {
    ...original,
    id: original?.id ?? 'entry-' + randomUUID(),
    title: field(value.title, 160, true),
    summary: description.filter(line => !bulletMarker.test(line)).join('\n').trim(),
  };
  for (const key of ['organization', 'role', 'date', 'location']) {
    entry[key] = optionalField(value[key]) || undefined;
  }
  if (['experience', 'projects'].includes(section) && typeof value.techStack === 'string') {
    const tools = optionalField(value.techStack, 2000).split(/[,\n]/)
      .map(tool => optionalField(tool)).filter(Boolean);
    entry.techStack = tools.length ? [...new Set(tools)] : undefined;
  }
  const details = description.filter(line => bulletMarker.test(line)).map(line => line.replace(bulletMarker, '').trim()).filter(Boolean);
  entry.details = details.length ? details : undefined;
  entry.links = value.links.map(link => linkFor(link));
  return entry;
}

function update(data, { section, index, position, value, action }) {
  if (!sections.includes(section)) throw new Error('Choose a section.');
  if (section === 'profile') {
    data.profile = recordFor(section, value);
    return;
  }
  const list = data[section];
  if (!Number.isInteger(index) || index < -1 || index >= list.length) throw new Error('Choose an entry.');
  if (action === 'delete') {
    if (index < 0) throw new Error('Choose an entry to delete.');
    if (list.length === 1 && section !== 'honors') throw new Error('Keep at least one item in this section.');
    list.splice(index, 1);
    return;
  }
  const record = recordFor(section, value, list[index]);
  const lastPosition = list.length - (index < 0 ? 0 : 1);
  const destination = position ?? (index < 0 ? lastPosition : index);
  if (!Number.isInteger(destination) || destination < 0 || destination > lastPosition) {
    throw new Error('Choose a valid display position.');
  }
  if (index >= 0) list.splice(index, 1);
  list.splice(destination, 0, record);
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  response.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (status, result) => {
    response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
  };
  if (request.headers.host !== host) return send(403, {});
  if (request.method === 'GET' && request.url === '/favicon-code.png') {
    response.writeHead(200, { 'Content-Type': 'image/png' }).end(favicon);
    return;
  }
  if (request.method === 'GET' && request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(editor);
    return;
  }
  if (request.method === 'GET' && /^\/analytics\.csv(?:\?|$)/.test(request.url)) {
    if (!analyticsConfigured()) return send(503, { error: 'Analytics storage is not configured.' });
    const query = new URLSearchParams(request.url.split('?')[1]);
    let timeZone;
    try {
      timeZone = new Intl.DateTimeFormat('en', { timeZone: query.get('timeZone') ?? undefined }).resolvedOptions().timeZone;
    } catch {
      return send(400, { error: 'Unknown time zone.' });
    }
    try {
      const csv = await visitHistoryCsv(query.get('excludeCodex') === '1', timeZone);
      response.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="portfolio-visit-history.csv"',
      }).end(csv);
    } catch {
      send(503, { error: 'Could not export visit history.' });
    }
    return;
  }
  const analyticsRequest = request.method === 'GET' && /^\/analytics(?:\?|$)/.test(request.url);
  if (analyticsRequest) {
    if (!analyticsConfigured()) return send(200, { configured: false });
    const query = new URLSearchParams(request.url.split('?')[1]);
    const offset = Number(query.get('offset') ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > Number.MAX_SAFE_INTEGER - 50) return send(400, { error: 'Invalid offset.' });
    try {
      const limit = query.get('summary') === '1' ? 0 : undefined;
      return send(200, { configured: true, ...await visitorAnalytics(offset, query.get('excludeCodex') === '1', limit) });
    } catch {
      return send(503, { error: 'Visitor analytics are unavailable. Check the storage connection and refresh.' });
    }
  }
  if (request.url !== '/portfolio') return send(404, {});
  try {
    if (request.method === 'GET') {
      return send(200, { version, data: JSON.parse(await readFile(dataFile, 'utf8')), lastBuiltAt: await lastBuiltAt() });
    }
    if (request.method !== 'POST' || request.headers.origin !== origin ||
        request.headers['content-type'] !== 'application/json') return send(403, {});
    const body = await readForm(request).catch(() => null);
    if (!body) return send(400, { error: 'Invalid or oversized entry.' });
    if (updating) return send(409, { error: 'Another save is in progress. Try again shortly.' });
    if (body.version !== version) return send(409, { error: 'The portfolio changed. Reload before editing.' });
    updating = true;
    try {
      const data = JSON.parse(await readFile(dataFile, 'utf8'));
      if (body.action !== 'rebuild') {
        try {
          update(data, body);
        } catch (error) {
          return send(400, { error: error.message });
        }
        await savePortfolio(data);
        version = randomUUID();
      }
      const built = await buildPortfolio();
      let publishError = null;
      if (built) {
        try {
          await publishPortfolio(workspace, data);
        } catch (error) {
          console.error(error);
          publishError = error.code || error.killed
            ? 'Git could not publish the update. Check GitHub access and the editor terminal, then retry.'
            : error.message;
        }
      }
      send(200, { version, data, built, publishError, lastBuiltAt: await lastBuiltAt() });
    } finally {
      updating = false;
    }
  } catch (error) {
    console.error(error);
    send(500, { error: 'Could not access portfolio data. Check the editor terminal.' });
  }
});

server.listen(port, '127.0.0.1', () => console.log('Portfolio editor: ' + origin + '/'));
