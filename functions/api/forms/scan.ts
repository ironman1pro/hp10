// "Scan again": an owner asks for a fresh look at their Google listing. No proof of ownership is needed, because a scan can only
// copy what Google shows; nothing typed by the visitor is used.
//   GET  ?b=<page slug>   -> {left, next, active}: scans left this week, when the next one frees up, and a scan already under way
//   POST {b, email, token} -> {id}. At most SCANS_PER_WEEK per business in any 7 days. Scans that Google didn't answer don't count.
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';
import { oneLine, isEmail, readForm, guard } from '../../../functions-lib/forms';
import { SCANS_PER_WEEK } from '../../../src/config';

const WEEK = 7 * 86400, SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
type Assets = { fetch(r: Request | string): Promise<Response> };
type E = Env & { ASSETS?: Assets };
async function state(env: Env, slug: string) {
  const now = Math.floor(Date.now() / 1000);
  const r = await q(env, (db) => db.prepare("SELECT id, status, created FROM inbox WHERE kind = 'scan' AND hash = ?1 AND status IN ('new', 'live') AND created > ?2 ORDER BY created").bind('scan|' + slug, now - WEEK).all<{ id: string; status: string; created: number }>());
  const rows = r.results, left = Math.max(0, SCANS_PER_WEEK - rows.length);
  return { left, next: left ? 0 : rows[rows.length - SCANS_PER_WEEK].created + WEEK, active: rows.find((x) => x.status === 'new')?.id || '' };
}
export const onRequestGet = async ({ request, env }: { request: Request; env: E }) => {
  const slug = new URL(request.url).searchParams.get('b') || '';
  if (!hasDb(env) || slug.length > 160 || !SLUG.test(slug)) return json({ error: 'Not found.' }, 404);
  try { return json(await state(env, slug)); } catch { return json({ error: 'Please try again in a minute.' }, 500); }
};
export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: E; waitUntil?: (p: Promise<unknown>) => void }) => {
  try {
    const f = await readForm(request, env);
    if ('stop' in f) return f.stop;
    const slug = oneLine(f.body.b, 300);
    if (slug.length > 160 || !SLUG.test(slug)) return json({ error: 'Please pick your business from the list first.' }, 400);
    const email = oneLine(f.body.email, 160).toLowerCase();
    if (!isEmail(email)) return json({ error: 'Please check your email address.', field: 'email' }, 400);
    const no = await guard(request, env, f.body, 'scan', 6);
    if (no) return no;
    // Only businesses that have a page (a static file, or one added since the last build)
    const page = env.ASSETS ? await env.ASSETS.fetch(new Request(`${new URL(request.url).origin}/pro/${slug}/`, { method: 'HEAD', redirect: 'manual' })) : null;
    if (page && page.status !== 200 && !(await q(env, (db) => db.prepare('SELECT 1 AS x FROM pages WHERE slug = ?1').bind(slug).first()))) return json({ error: 'We can’t find that business. Please search for it again.' }, 404);
    const id = crypto.randomUUID(), now = Math.floor(Date.now() / 1000), key = 'scan|' + slug;
    // One statement checks the limit and saves, so two clicks at the same moment can't get past it
    const r = await q(env, (db) => db.prepare(`INSERT INTO inbox (id, kind, status, created, slug, hash, email) SELECT ?1, 'scan', 'new', ?2, ?3, ?4, ?7
      WHERE (SELECT COUNT(*) FROM inbox WHERE kind = 'scan' AND hash = ?4 AND status IN ('new', 'live') AND created > ?5) < ?6
        AND NOT EXISTS (SELECT 1 FROM inbox WHERE kind = 'scan' AND hash = ?4 AND status = 'new')`).bind(id, now, slug, key, now - WEEK, SCANS_PER_WEEK, email).run());
    if (!r.meta?.changes) {
      const s = await state(env, slug);
      if (s.active) return json({ ok: true, id: s.active });
      return json({ error: `This business has used its ${SCANS_PER_WEEK} updates for this week.`, next: s.next }, 429);
    }
    const go = startListings(env, id); if (waitUntil) waitUntil(go); else await go;
    return json({ ok: true, id });
  } catch (e) { console.error('scan form', e); return json({ error: 'Sorry, that didn\'t go through. Please try again in a minute.' }, 500); }
};
