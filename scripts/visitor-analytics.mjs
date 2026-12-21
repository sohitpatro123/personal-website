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

export async function recordVisit(ip, location, now = Date.now()) {
  const day = Math.floor(now / dayMs);
  const legacyKeys = Array.from({ length: 31 }, (_, i) => prefix + (day - i));
  const keys = [historyKey, visitorsKey, migrationKey, ...legacyKeys];
  await redis('pipeline', [
    ['EVAL', appendVisit, keys.length, ...keys, JSON.stringify({ ip, time: new Date(now).toISOString(), location }), ip],
  ]);
}

export async function visitorAnalytics(offset = 0) {
  const [uniqueVisitors, visits, rows] = await redis('pipeline', [
    ['SCARD', visitorsKey],
    ['LLEN', historyKey],
    ['LRANGE', historyKey, offset, offset + pageSize - 1],
  ]);
  return {
    uniqueVisitors, visits, recent: rows.map(row => JSON.parse(row)),
    nextOffset: offset + rows.length < visits ? offset + rows.length : null,
  };
}
