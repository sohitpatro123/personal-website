const dayMs = 86_400_000;
const prefix = 'portfolio:visits:';
const historyKey = prefix + 'history';
const visitorsKey = prefix + 'unique';
const migrationKey = prefix + 'legacy-imported';
const pageSize = 50;
const appendVisit = `
  if redis.call('EXISTS', KEYS[3]) == 0 then
    for i = 4, #KEYS do
      local oldVisits = redis.call('LRANGE', KEYS[i], 0, -1)
      for _, row in ipairs(oldVisits) do
        local visit = cjson.decode(row)
        redis.call('RPUSH', KEYS[1], row)
        redis.call('SADD', KEYS[2], visit.ip)
      end
    end
    redis.call('SET', KEYS[3], '1')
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
  const keys = [historyKey, visitorsKey, migrationKey, ...legacyKeys];
  await redis('pipeline', [
    ['EVAL', appendVisit, keys.length, ...keys, JSON.stringify({ ...attributes, ip, time: new Date(now).toISOString(), location }), ip],
  ]);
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

export async function visitorAnalytics(offset = 0, excludeCodex = false) {
  const [count] = await redis('pipeline', [['LLEN', historyKey]]);
  const unique = new Set();
  const tallies = dimensions.map(() => new Map());
  const recent = [];
  let visits = 0;
  let codexVisits = 0;
  for (let index = 0; index < count; index += 500) {
    // Negative indexes keep the snapshot stable if a new visit is prepended.
    const [rows] = await redis('pipeline', [
      ['LRANGE', historyKey, index - count, Math.min(index + 499, count - 1) - count],
    ]);
    for (const row of rows) {
      const visit = JSON.parse(row);
      if (visit.source === 'codex') {
        codexVisits++;
        if (excludeCodex) continue;
      }
      if (visits >= offset && recent.length < pageSize) recent.push(visit);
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
  return { uniqueVisitors: unique.size, visits, codexVisits, breakdowns, recent,
    nextOffset: offset + recent.length < visits ? offset + recent.length : null };
}
