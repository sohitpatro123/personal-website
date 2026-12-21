import { isIP } from 'node:net';
import { analyticsConfigured, recordVisit } from '../scripts/visitor-analytics.mjs';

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
  const location = ['x-vercel-ip-city', 'x-vercel-ip-country-region', 'x-vercel-ip-country']
    .map(name => locationHeader(headers[name])).filter(Boolean).join(', ');
  try {
    await recordVisit(ip, location);
    return response.status(204).end();
  } catch {
    return response.status(503).end();
  }
}
