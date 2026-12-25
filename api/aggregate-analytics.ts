import type { Request, Response } from 'express';
import pg from 'pg';
import { supabaseCa } from '../server/supabaseCa.js';
import { incrementSql, originAllowed, validateAggregate } from '../server/aggregateAnalytics.js';

// Separate, short-lived pool: no analytics query uses the booking server's pool.
let pool: pg.Pool | undefined;
function getPool() {
  if (!process.env.POSTGRES_URL) return null;
  if (!pool) {
    const url = new URL(process.env.POSTGRES_URL);
    url.searchParams.delete('sslmode'); url.searchParams.delete('pgbouncer');
    pool = new pg.Pool({connectionString:url.toString(),ssl:{ca:supabaseCa,rejectUnauthorized:true},
      max:1, idleTimeoutMillis:3000, connectionTimeoutMillis:1500, statement_timeout:1200, query_timeout:2000});
  }
  return pool;
}
export default async function aggregateAnalytics(req: Request, res: Response) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex');
  if (req.method !== 'POST') {
    res.setHeader('Allow','POST'); return res.status(405).end();
  }
  // Preview traffic may never write to production analytics.
  if (process.env.VERCEL_ENV !== 'production') return res.status(204).end();
  if (!originAllowed(req.headers.host,req.headers.origin,req.headers['sec-fetch-site'])) return res.status(403).end();
  if (req.headers['sec-gpc'] === '1' || req.headers.dnt === '1') return res.status(204).end();
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '') ||
      Number(req.headers['content-length'] || '0') > 512) return res.status(400).end();
  const event = validateAggregate(req.body);
  if (!event) return res.status(400).end();
  try {
    const p = getPool();
    if (!p) return res.status(503).end();
    await p.query(incrementSql,[event.page,event.event,event.channel]);
    return res.status(204).end();
  } catch (_) {
    // Never log request payloads; aggregate failure must not affect a booking or checkout.
    return res.status(503).end();
  }
}
