// Called by the Cloudflare cron Worker (workers/listings-cron.js) at 06:23 UTC.
// Starts the listings job when something is waiting, unless a run is already queued or running.
// Needs the same JOBS_KEY as the GitHub job. Does not use the daily instant-start cap.
import type { Env } from '../../../functions-lib/auth';
import { json } from '../../../functions-lib/github';
import { sha } from '../../../functions-lib/forms';
import { startNightly } from '../../../functions-lib/instant';

async function allowed(request: Request, env: Env) {
  if (!env.JOBS_KEY || env.JOBS_KEY.length < 32) return false;
  const [a, b] = await Promise.all([sha(request.headers.get('Authorization') || ''), sha('Bearer ' + env.JOBS_KEY)]);
  let diff = 0; for (let i = 0; i < 64; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!(await allowed(request, env))) return json({ error: 'Not allowed.' }, 401);
  const result = await startNightly(env);
  return json({ ok: result !== 'fail', result }, result === 'fail' ? 502 : 200);
};
