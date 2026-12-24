// Only for the nightly GitHub job (scripts/listing-requests.ts). Needs the shared key JOBS_KEY (Cloudflare secret + GitHub secret).
//   GET                 -> up to 20 waiting requests (new listings and scans of listed businesses), oldest first (and deletes expired records)
//   GET ?fresh=1        -> only ones never looked up yet (the run started by the form; second tries are for the night)
//   POST {results: []}  -> what became of them: [{id, status: live|rejected|retry, slug, business, note}].
//                          status 'saved' = added, but the site is still rebuilding: only its page address and name are stored
import type { Env } from '../../../functions-lib/auth';
import { q, cleanup, hasDb } from '../../../functions-lib/db';
import { json } from '../../../functions-lib/github';
import { sha } from '../../../functions-lib/forms';

const BATCH = 20, MAX_TRIES = 3;
async function allowed(request: Request, env: Env) {
  if (!hasDb(env) || !env.JOBS_KEY || env.JOBS_KEY.length < 32) return false;
  const [a, b] = await Promise.all([sha(request.headers.get('Authorization') || ''), sha('Bearer ' + env.JOBS_KEY)]);
  let diff = 0; for (let i = 0; i < 64; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!(await allowed(request, env))) return json({ error: 'Not allowed.' }, 401);
  await cleanup(env);
  const max = new URL(request.url).searchParams.get('fresh') === '1' ? 0 : MAX_TRIES;
  const r = await q(env, (db) => db.prepare("SELECT id, kind, link, service, slug FROM inbox WHERE kind IN ('listing', 'scan') AND status = 'new' AND tries <= ?2 ORDER BY created LIMIT ?1").bind(BATCH, max).all());
  return json({ requests: r.results });
};
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!(await allowed(request, env))) return json({ error: 'Not allowed.' }, 401);
  const b = (await request.json().catch(() => ({}))) as { results?: { id: string; status: string; slug?: string; business?: string; note?: string }[] };
  const list = (Array.isArray(b.results) ? b.results : []).slice(0, BATCH).filter((x) => /^[0-9a-f-]{36}$/.test(String(x.id)));
  if (!list.length) return json({ ok: true, saved: 0 });
  await q(env, (db) => db.batch(list.map((x) => (x.status === 'live' || x.status === 'rejected'
    ? db.prepare("UPDATE inbox SET status = ?2, slug = COALESCE(NULLIF(?3, ''), slug), business = ?4, note = ?5 WHERE id = ?1 AND kind IN ('listing', 'scan')").bind(x.id, x.status, String(x.slug || '').slice(0, 200), String(x.business || '').slice(0, 160), String(x.note || '').slice(0, 300))
    : x.status === 'saved'
    ? db.prepare("UPDATE inbox SET slug = ?2, business = ?3 WHERE id = ?1 AND kind = 'listing' AND status = 'new'").bind(x.id, String(x.slug || '').slice(0, 200), String(x.business || '').slice(0, 160))
    // Google didn't answer: try again tomorrow, at most 3 times
    : db.prepare("UPDATE inbox SET tries = tries + 1, status = CASE WHEN tries + 1 >= ?2 THEN 'rejected' ELSE 'new' END, note = ?3 WHERE id = ?1 AND kind IN ('listing', 'scan')").bind(x.id, MAX_TRIES, String(x.note || '').slice(0, 300))))));
  return json({ ok: true, saved: list.length });
};
