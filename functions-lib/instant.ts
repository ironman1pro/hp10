// Starts the listings job as soon as a request comes in, so a listing takes minutes instead of a night.
// At most INSTANT_PER_DAY starts in 24 hours (each one uses GitHub minutes and a Cloudflare build, and both are limited on the free plans). Past that,
// or when GitHub can't be reached, nothing is lost: the nightly run picks the request up.
import type { Env } from './auth';
import { allow, q } from './db';
import { gh } from './github';

export const INSTANT_PER_DAY = 16;
export type StartWhy = 'started' | 'cap' | 'fail';
const W = '/actions/workflows/listings.yml';
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function mark(env: Env, id: string | undefined, hold: string) {
  if (!env.DB) return;
  if (id) await q(env, (db) => db.prepare("UPDATE inbox SET hold = ?2 WHERE id = ?1 AND status = 'new'").bind(id, hold).run());
  else await q(env, (db) => db.prepare("UPDATE inbox SET hold = ?1 WHERE kind IN ('listing', 'scan') AND status = 'new'").bind(hold).run());
}

async function busy(env: Env) {
  const g = gh(env);
  const r = (await g.call(`${W}/runs?per_page=10`)) as { workflow_runs: { status: string }[] };
  // A run that hasn't begun yet will take this request along. One already running will not.
  return r.workflow_runs.some((x) => x.status !== 'completed' && x.status !== 'in_progress');
}

/** Start the listings job now, unless the daily cap is used up. Retries a failed GitHub call a couple of times. */
export async function startListings(env: Env, id?: string): Promise<StartWhy> {
  if (!env.GITHUB_TOKEN || !env.JOBS_KEY) { await mark(env, id, 'fail'); return 'fail'; }
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      if (await busy(env)) { await mark(env, id, ''); return 'started'; }
      last = undefined;
      break;
    } catch (e) {
      last = e;
      if (i < 2) await pause(400 * (i + 1));
    }
  }
  if (last) { console.error('start listings', last); await mark(env, id, 'fail'); return 'fail'; }
  if (!(await allow(env, 'instant', INSTANT_PER_DAY, 86400))) { await mark(env, id, 'cap'); return 'cap'; }
  for (let i = 0; i < 3; i++) {
    try {
      const g = gh(env);
      await g.call(`${W}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { fresh: 'yes' } }) });
      await mark(env, id, '');
      return 'started';
    } catch (e) {
      last = e;
      if (i < 2) await pause(400 * (i + 1));
    }
  }
  console.error('start listings', last);
  await mark(env, id, 'fail');
  return 'fail';
}

/** Nightly start. Does not use the instant cap. Skips when nothing is waiting, or a listings run is already queued or running. */
export async function startNightly(env: Env): Promise<'started' | 'busy' | 'empty' | 'fail'> {
  if (!env.GITHUB_TOKEN || !env.JOBS_KEY || !env.DB) return 'fail';
  try {
    const n = await q(env, (db) => db.prepare("SELECT COUNT(*) AS n FROM inbox WHERE kind IN ('listing', 'scan') AND status = 'new'").first<{ n: number }>());
    if (!n?.n) return 'empty';
    const g = gh(env);
    const r = (await g.call(`${W}/runs?per_page=10`)) as { workflow_runs: { status: string }[] };
    if (r.workflow_runs.some((x) => x.status !== 'completed')) return 'busy';
    await g.call(`${W}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { fresh: 'no' } }) });
    await q(env, (db) => db.prepare("UPDATE inbox SET hold = '' WHERE kind IN ('listing', 'scan') AND status = 'new'").run());
    return 'started';
  } catch (e) { console.error('nightly listings', e); return 'fail'; }
}
