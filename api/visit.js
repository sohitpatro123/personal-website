import { isIP } from 'node:net';
import Bowser from 'bowser';
import { analyticsConfigured, recordVisit, updateVisitDuration } from '../scripts/visitor-analytics.mjs';

function locationHeader(value) {
  if (typeof value !== 'string') return '';
  try { return decodeURIComponent(value).slice(0, 100); } catch { return ''; }
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).end();
  const headers = request.headers;
  if (process.env.VERCEL_ENV !== 'production' || !analyticsConfigured() ||
      headers.origin !== `https://${headers.host}` || headers['sec-fetch-site'] !== 'same-origin' ||
      headers['sec-gpc'] === '1' || headers.dnt === '1') return response.status(204).end();

  const ip = headers['x-vercel-forwarded-for'];
  if (typeof ip !== 'string' || !isIP(ip)) return response.status(204).end();
  const visitId = headers['x-portfolio-visit'];
  const validId = typeof visitId === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(visitId);
  const duration = headers['x-portfolio-active-seconds'];
  if (duration !== undefined) {
    if (!validId || typeof duration !== 'string' || !/^\d{1,6}$/.test(duration) || Number(duration) > 86400) {
      return response.status(400).end();
    }
    try {
      await updateVisitDuration(visitId, Number(duration));
      return response.status(204).end();
    } catch {
      return response.status(503).end();
    }
  }
  const city = locationHeader(headers['x-vercel-ip-city']);
  const region = locationHeader(headers['x-vercel-ip-country-region']);
  const country = locationHeader(headers['x-vercel-ip-country']);
  const location = [city, region, country].filter(Boolean).join(', ');
  const userAgent = headers['user-agent'];
  const client = typeof userAgent === 'string' && userAgent.trim()
    ? Bowser.parse(userAgent.slice(0, 1024)) : null;
  try {
    await recordVisit(ip, location, {
      city, region, country,
      device: client?.platform.type,
      os: client?.os.name,
      browser: client?.browser.name,
      visitId: validId ? visitId : undefined,
      source: headers['x-portfolio-review'] === 'codex' ? 'codex' : undefined,
    });
    return response.status(204).end();
  } catch {
    return response.status(503).end();
  }
}
