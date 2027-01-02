// Starts the listings job (.github/workflows/listings.yml) as soon as a request comes in.
// There is no daily cap here: a run costs nothing (public repo) and no longer needs a Cloudflare build of its own (scripts/build-now.mjs
// decides when the site is rebuilt). Floods are stopped earlier, by the spam check and the limits in functions-lib/forms.ts.
// When GitHub can't be reached nothing is lost: the job also looks for waiting requests by itself every hour.
import type { Env } from './auth';
import { q } from './db';
import { gh } from './github';

export type StartWhy = 'started' | 'fail';
const W = '/actions/workflows/listings.yml';
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function tries<T>(work: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) try { return await work(); } catch (e) { if (i >= 2) throw e; await pause(400 * (i + 1)); }
}
async function mark(env: Env, id: string | undefined, hold: string) {
  if (!env.DB) return;
  if (id) await q(env, (db) => db.prepare("UPDATE inbox SET hold = ?2 WHERE id = ?1 AND status = 'new'").bind(id, hold).run());
  else await q(env, (db) => db.prepare("UPDATE inbox SET hold = ?1 WHERE kind IN ('listing', 'scan') AND status = 'new'").bind(hold).run());
}
const runs = async (env: Env) => ((await gh(env).call(`${W}/runs?per_page=10`)) as { workflow_runs: { status: string }[] }).workflow_runs.map((x) => x.status).filter((s) => s !== 'completed');
async function dispatch(env: Env, fresh: string) {
  const g = gh(env);
  await g.call(`${W}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { fresh } }) });
}

/** Start the job now. A run that hasn't begun yet takes this request along; one already running doesn't, so then a second one is started. */
export async function startListings(env: Env, id?: string): Promise<StartWhy> {
  try {
    if (!env.GITHUB_TOKEN || !env.JOBS_KEY) throw new Error('GITHUB_TOKEN or JOBS_KEY is not set');
    if (!(await tries(() => runs(env))).some((s) => s !== 'in_progress')) await tries(() => dispatch(env, 'yes'));
    await mark(env, id, '');
    return 'started';
  } catch (e) {
    console.error('start listings', e);
    await mark(env, id, 'fail');
    return 'fail';
  }
}

/** Scheduled start (workers/listings-cron.js). Skips when nothing is waiting, or a run is already queued or running. */
export async function startNightly(env: Env): Promise<'started' | 'busy' | 'empty' | 'fail'> {
  if (!env.GITHUB_TOKEN || !env.JOBS_KEY || !env.DB) return 'fail';
  try {
    const n = await q(env, (db) => db.prepare("SELECT COUNT(*) AS n FROM inbox WHERE kind IN ('listing', 'scan') AND status = 'new'").first<{ n: number }>());
    if (!n?.n) return 'empty';
    if ((await runs(env)).length) return 'busy';
    await dispatch(env, 'no');
    await mark(env, undefined, '');
    return 'started';
  } catch (e) { console.error('nightly listings', e); return 'fail'; }
}
