// Starts the listings job as soon as a request comes in, so a listing takes minutes instead of a night.
// At most INSTANT_PER_DAY starts a day (each one uses GitHub minutes and a Cloudflare build, and both are limited on the free plans). Past that,
// or when GitHub can't be reached, nothing is lost: the nightly run picks the request up.
import type { Env } from './auth';
import { allow } from './db';
import { gh } from './github';

export const INSTANT_PER_DAY = 5;
export async function startListings(env: Env): Promise<boolean> {
  if (!env.GITHUB_TOKEN || !env.JOBS_KEY) return false;
  try {
    const g = gh(env), W = '/actions/workflows/listings.yml';
    // A run that hasn't begun yet will take this request along
    const r = (await g.call(`${W}/runs?per_page=5`)) as { workflow_runs: { status: string }[] };
    if (r.workflow_runs.some((x) => x.status !== 'completed' && x.status !== 'in_progress')) return true;
    if (!(await allow(env, 'instant', INSTANT_PER_DAY, 86400))) return false;
    await g.call(`${W}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { fresh: 'yes' } }) });
    return true;
  } catch (e) { console.error('start listings', e); return false; }
}
