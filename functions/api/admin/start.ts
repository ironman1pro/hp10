// Start the listings job for requests that are still waiting. POST {} -> {message}.
// Does not start a second run when one is already queued.
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json, fail } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';

export const onRequestPost = async ({ env }: { env: Env }) => {
  try {
    if (!hasDb(env)) return json({ error: 'The forms database is not connected.' }, 503);
    const n = await q(env, (db) => db.prepare("SELECT COUNT(*) AS n FROM inbox WHERE kind IN ('listing', 'scan') AND status = 'new'").first<{ n: number }>());
    if (!n?.n) return json({ ok: true, message: 'Nothing is waiting.' });
    const why = await startListings(env);
    if (why === 'fail') return json({ error: 'Could not start the job. Waiting requests stay in line; the next try is within the hour.' }, 502);
    return json({ ok: true, message: 'Looking up the waiting requests now. This usually takes about 5 minutes.' });
  } catch (e) { return fail(e); }
};
