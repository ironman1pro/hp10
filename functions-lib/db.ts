// The forms database (Cloudflare D1, binding name DB). Holds contact messages and free listing requests, nothing else.
// The tables create themselves the first time they're needed, so there is no setup step beyond adding the binding.
import type { Env } from './auth';

export interface D1Result<T = Record<string, unknown>> { results: T[]; meta?: { changes?: number } }
export interface D1Statement { bind(...v: unknown[]): D1Statement; all<T = Record<string, unknown>>(): Promise<D1Result<T>>; first<T = Record<string, unknown>>(): Promise<T | null>; run(): Promise<D1Result> }
export interface D1 { prepare(sql: string): D1Statement; batch(s: D1Statement[]): Promise<D1Result[]> }

export const KEEP_DAYS = 180; // messages and requests are deleted after this
const TABLES = [
  `CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, topic TEXT, name TEXT, email TEXT,
    business TEXT, page TEXT, message TEXT, link TEXT, service TEXT, slug TEXT, note TEXT, tries INTEGER NOT NULL DEFAULT 0, hash TEXT, serviceArea INTEGER, serves TEXT, hold TEXT, code TEXT, place TEXT, phone TEXT, options TEXT, approved INTEGER)`,
  'CREATE INDEX IF NOT EXISTS inbox_list ON inbox (kind, status, created)',
  'CREATE INDEX IF NOT EXISTS inbox_hash ON inbox (hash)',
  // Finished pages of new and updated businesses, shown by functions/new/[slug].ts until the next build of the site includes them
  'CREATE TABLE IF NOT EXISTS pages (slug TEXT PRIMARY KEY, html TEXT NOT NULL, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL)',
];
export const hasDb = (env: Env) => !!env.DB;

/** Columns added after the first version. Older databases get them once; ones that are already there are skipped. */
const ADDED = ['serviceArea INTEGER', 'serves TEXT', 'hold TEXT', 'code TEXT', 'place TEXT', 'phone TEXT', 'options TEXT', 'approved INTEGER'];
async function migrate(db: D1) {
  for (const c of ADDED) {
    try { await db.prepare('ALTER TABLE inbox ADD COLUMN ' + c).run(); }
    catch (e) { if (!/duplicate column/i.test(String(e))) throw e; }
  }
}

/** Run a query; the very first time (no tables yet) create them and run it again. */
export async function q<T>(env: Env, work: (db: D1) => Promise<T>): Promise<T> {
  if (!env.DB) throw new Error('The forms database is not connected (binding DB in Cloudflare Pages settings).');
  try { return await work(env.DB); } catch (e) {
    if (/no such column|no column named/i.test(String(e))) { await migrate(env.DB); return work(env.DB); }
    if (!/no such table/i.test(String(e))) throw e;
    await env.DB.batch(TABLES.map((t) => env.DB!.prepare(t)));
    await migrate(env.DB);
    return work(env.DB);
  }
}

/** Counts one hit on `key` and says whether it is still within `max` per `seconds`. One statement, so parallel requests can't slip past. */
export async function allow(env: Env, key: string, max: number, seconds: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const r = await q(env, (db) => db.prepare(
    'INSERT INTO hits (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT (k) DO UPDATE SET n = CASE WHEN exp < ?3 THEN 1 ELSE n + 1 END, exp = CASE WHEN exp < ?3 THEN ?2 ELSE exp END RETURNING n',
  ).bind(key, now + seconds, now).first<{ n: number }>());
  return (r?.n ?? 1) <= max;
}

/** Deletes what is past its date. Called once a day by the listing job, so nothing piles up. */
export async function cleanup(env: Env) {
  const now = Math.floor(Date.now() / 1000);
  await q(env, (db) => db.batch([
    db.prepare("DELETE FROM inbox WHERE created < ?1 AND status <> 'blocked'").bind(now - KEEP_DAYS * 86400),
    db.prepare("DELETE FROM inbox WHERE status = 'spam' AND created < ?1").bind(now - 30 * 86400),
    db.prepare('DELETE FROM pages WHERE t < ?1').bind(now - 14 * 86400),
    db.prepare('DELETE FROM hits WHERE exp < ?1').bind(now),
  ]));
}
