const dayMs = 86_400_000;
const prefix = 'portfolio:visits:';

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
  const key = prefix + day;
  await redis('multi-exec', [
    ['LPUSH', key, JSON.stringify({ ip, time: new Date(now).toISOString(), location })],
    ['EXPIREAT', key, (day + 31) * 86_400],
  ]);
}

export async function visitorAnalytics(now = Date.now()) {
  const day = Math.floor(now / dayMs);
  const cutoff = now - 30 * dayMs;
  const visitors = new Set();
  const recent = [];
  let visits = 0;
  const counts = await redis('pipeline', Array.from({ length: 31 }, (_, i) => ['LLEN', prefix + (day - i)]));
  for (const [i, count] of counts.entries()) {
    const key = prefix + (day - i);
    for (let offset = 0; offset < count; offset += 500) {
      const [rows] = await redis('pipeline', [['LRANGE', key, offset - count, Math.min(offset + 499, count - 1) - count]]);
      for (const row of rows) {
        const visit = JSON.parse(row);
        const time = Date.parse(visit.time);
        if (time < cutoff || time > now) continue;
        visits++;
        visitors.add(visit.ip);
        if (recent.length < 50) recent.push(visit);
      }
    }
  }
  return { uniqueVisitors: visitors.size, visits, recent };
}
