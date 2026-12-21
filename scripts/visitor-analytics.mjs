const dayMs = 86_400_000;
const prefix = 'portfolio:visits:';
const historyKey = prefix + 'history';
const visitorsKey = prefix + 'unique';
const migrationKey = prefix + 'legacy-imported';
const durationKey = prefix + 'active-seconds';
const pageSize = 50;
const appendVisit = `
  if redis.call('EXISTS', KEYS[3]) == 0 then
    for i = 5, #KEYS do
      local oldVisits = redis.call('LRANGE', KEYS[i], 0, -1)
      for _, row in ipairs(oldVisits) do
        local visit = cjson.decode(row)
        redis.call('RPUSH', KEYS[1], row)
        redis.call('SADD', KEYS[2], visit.ip)
      end
    end
    redis.call('SET', KEYS[3], '1')
  end
  if ARGV[3] ~= '' and redis.call('HSETNX', KEYS[4], ARGV[3], -1) == 0 then
    return 0
  end
  redis.call('LPUSH', KEYS[1], ARGV[1])
  redis.call('SADD', KEYS[2], ARGV[2])
  return 1
`;

function storageCredentials() {
  const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, KV_REST_API_URL, KV_REST_API_TOKEN } = process.env;
  if (UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN) {
    return { url: UPSTASH_REDIS_REST_URL, token: UPSTASH_REDIS_REST_TOKEN };
  }
  if (KV_REST_API_URL && KV_REST_API_TOKEN) {
    return { url: KV_REST_API_URL, token: KV_REST_API_TOKEN };
  }
  return null;
}

export function analyticsConfigured() {
  return storageCredentials() !== null;
}

async function redis(operation, commands) {
  const credentials = storageCredentials();
  if (!credentials) throw new Error('Analytics storage is not configured.');
  const endpoint = new URL('/' + operation, credentials.url);
  if (endpoint.protocol !== 'https:') throw new Error('Analytics storage must use HTTPS.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + credentials.token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Analytics storage is unavailable.');
  const results = await response.json();
  if (!Array.isArray(results) || results.some(item => item.error)) {
    throw new Error('Analytics storage could not complete the request.');
  }
  return results.map(item => item.result);
}

export async function recordVisit(ip, location, attributes) {
  const now = Date.now();
  const day = Math.floor(now / dayMs);
  const legacyKeys = Array.from({ length: 31 }, (_, i) => prefix + (day - i));
  const keys = [historyKey, visitorsKey, migrationKey, durationKey, ...legacyKeys];
  await redis('pipeline', [
    ['EVAL', appendVisit, keys.length, ...keys, JSON.stringify({ ...attributes, ip, time: new Date(now).toISOString(), location }), ip, attributes.visitId ?? ''],
  ]);
}

export async function updateVisitDuration(visitId, seconds) {
  await redis('pipeline', [['EVAL', `
    local previous = redis.call('HGET', KEYS[1], ARGV[1])
    if previous and tonumber(ARGV[2]) > tonumber(previous) then
      redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
    end
    return 1
  `, 1, durationKey, visitId, seconds]]);
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const dimensions = ['device', 'os', 'browser', 'country', 'region', 'city'];

function visitCategories(visit) {
  const parts = (visit.location ?? '').split(', ');
  const lastPart = parts.at(-1);
  const legacyCountry = /^[A-Z]{2}$/.test(lastPart) ? parts.pop() : '';
  const legacyRegion = parts.length > 1 || /^[A-Z0-9]{1,3}$/.test(parts[0]) ? parts.pop() : '';
  const code = visit.country ?? legacyCountry;
  const regionCode = visit.region ?? legacyRegion;
  const cityName = visit.city ?? parts.join(', ');
  return [
    visit.device ? visit.device[0].toUpperCase() + visit.device.slice(1) : '',
    visit.os,
    visit.browser,
    /^[A-Z]{2}$/.test(code) ? countryNames.of(code) : '',
    regionCode && [regionCode, code].filter(Boolean).join(', '),
    cityName && [cityName, regionCode, code].filter(Boolean).join(', '),
  ];
}

function durationStats() {
  let count = 0;
  let total = 0;
  let longest = -Infinity;
  let shortest = Infinity;
  return {
    add(seconds) {
      count++;
      total += seconds;
      longest = Math.max(longest, seconds);
      shortest = Math.min(shortest, seconds);
    },
    summary() {
      return count ? { average: total / count, longest, shortest } : null;
    },
  };
}

export async function visitorAnalytics(offset = 0, excludeCodex = false, limit = pageSize) {
  const [count] = await redis('pipeline', [['LLEN', historyKey]]);
  const unique = new Set();
  const activeByIp = new Map();
  const perVisit = durationStats();
  const tallies = dimensions.map(() => new Map());
  const recent = [];
  let visits = 0;
  let codexVisits = 0;
  for (let index = 0; index < count; index += 500) {
    // Negative indexes keep the snapshot stable if a new visit is prepended.
    const [rows] = await redis('pipeline', [
      ['LRANGE', historyKey, index - count, Math.min(index + 499, count - 1) - count],
    ]);
    const batch = rows.map(row => JSON.parse(row));
    const visitIds = batch.map(visit => visit.visitId).filter(Boolean);
    const [durations] = visitIds.length
      ? await redis('pipeline', [['HMGET', durationKey, ...visitIds]]) : [[]];
    let durationIndex = 0;
    for (const visit of batch) {
      const duration = visit.visitId ? durations[durationIndex++] : null;
      if (visit.source === 'codex') {
        codexVisits++;
        if (excludeCodex) continue;
      }
      const activeSeconds = duration == null || Number(duration) < 0 ? null : Number(duration);
      if (activeSeconds !== null) {
        perVisit.add(activeSeconds);
        activeByIp.set(visit.ip, (activeByIp.get(visit.ip) ?? 0) + activeSeconds);
      }
      if (visits >= offset && recent.length < limit) {
        const { visitId, ...details } = visit;
        recent.push({ ...details, activeSeconds });
      }
      visits++;
      unique.add(visit.ip);
      visitCategories(visit).forEach((category, index) => {
        const label = category || 'Unknown';
        const tally = tallies[index];
        tally.set(label, (tally.get(label) ?? 0) + 1);
      });
    }
  }
  const breakdowns = Object.fromEntries(dimensions.map((dimension, index) => [
    dimension, [...tallies[index]].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)),
  ]));
  for (const visit of recent) visit.totalActiveSeconds = activeByIp.get(visit.ip) ?? null;
  const perVisitor = durationStats();
  for (const seconds of activeByIp.values()) perVisitor.add(seconds);
  const activeTime = { perVisit: perVisit.summary(), perVisitor: perVisitor.summary() };
  return { uniqueVisitors: unique.size, visits, codexVisits, breakdowns, activeTime, recent,
    nextOffset: limit > 0 && offset + recent.length < visits ? offset + recent.length : null };
}

export async function visitHistoryCsv(excludeCodex, timeZone) {
  const { recent } = await visitorAnalytics(0, excludeCodex, Infinity);
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, timeZoneName: 'longGeneric', year: 'numeric', month: 'short',
    day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit',
  });
  const quote = value => {
    const text = String(value ?? '');
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + [
    ['Visit time', 'Visit time (UTC)', 'IP address', 'Location', 'Source', 'Device', 'OS', 'Browser',
      'Active seconds this visit', 'Total active seconds by IP'],
    ...recent.map(visit => [format.format(new Date(visit.time)), visit.time, visit.ip, visit.location,
      visit.source === 'codex' ? 'Codex' : 'Unmarked', visit.device, visit.os, visit.browser,
      visit.activeSeconds, visit.totalActiveSeconds]),
  ].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
