// "Update from Google now" in the admin: the same job as an owner's update (functions/api/forms/scan.ts), without using up the owner's
// updates of the week. POST {slug} -> {message}. It shows up under Inbox, Listings and scans.
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json, fail } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    if (!hasDb(env)) return json({ error: 'The forms database is not connected.' }, 503);
    const slug = String(((await request.json()) as { slug?: string }).slug || '');
    if (slug.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return json({ error: 'This business has no page yet.' }, 400);
    const r = await q(env, (db) => db.prepare(`INSERT INTO inbox (id, kind, status, created, slug, hash) SELECT ?1, 'scan', 'new', ?2, ?3, ?4
      WHERE NOT EXISTS (SELECT 1 FROM inbox WHERE kind = 'scan' AND slug = ?3 AND status = 'new')`).bind(crypto.randomUUID(), Math.floor(Date.now() / 1000), slug, 'admin-scan|' + slug).run());
    if (!r.meta?.changes) return json({ ok: true, message: 'An update for this business is already under way.' });
    const why = await startListings(env);
    return json({ ok: true, message: why === 'started' ? 'Updating from Google. Takes about 15 minutes.' : why === 'cap' ? 'In line. The daily limit of instant starts is used up, so it runs tonight.' : 'In line. The job could not be started just now, so it runs tonight.' });
  } catch (e) { return fail(e); }
};
