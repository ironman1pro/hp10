// The admin inbox. GET ?box=new|done|spam|listings|review -> the latest 100. POST {id, action: done|new|spam|delete}.
// New businesses that wait for a person (box=review): POST {id, action: approve|reject|block}.
//   approve -> back in line, and this time it goes live without the checks. block -> this business and its phone number never go live by themselves.
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json, fail } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';

export async function counts(env: Env) {
  if (!hasDb(env)) return null;
  const r = await q(env, (db) => db.prepare("SELECT kind, status, COUNT(*) AS n FROM inbox GROUP BY kind, status").all<{ kind: string; status: string; n: number }>());
  const n = (k: string, s: string) => r.results.find((x) => x.kind === k && x.status === s)?.n || 0;
  return { messages: n('contact', 'new'), spam: n('contact', 'spam'), review: n('listing', 'review'), listings: n('listing', 'new') + n('scan', 'new'), listed: n('listing', 'live'), scans: n('scan', 'live') };
}
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!hasDb(env)) return json({ items: [], setup: true });
  const box = new URL(request.url).searchParams.get('box') || 'new';
  try {
    const r = await q(env, (db) => (box === 'review'
      ? db.prepare("SELECT id, kind, status, created, email, link, service, serves, business, phone, note FROM inbox WHERE kind = 'listing' AND status = 'review' ORDER BY created LIMIT 100")
      : box === 'listings'
      ? db.prepare("SELECT id, kind, status, created, email, link, service, slug, business, hold, code, CASE WHEN note = '~saved' THEN '' ELSE note END AS note FROM inbox WHERE kind IN ('listing', 'scan') ORDER BY created DESC LIMIT 100")
      : db.prepare("SELECT id, status, created, topic, name, email, business, page, message FROM inbox WHERE kind = 'contact' AND status = ?1 ORDER BY created DESC LIMIT 100").bind(['done', 'spam'].includes(box) ? box : 'new')).all());
    return json({ items: r.results, counts: await counts(env) });
  } catch (e) { return fail(e); }
};
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as { id?: string; action?: string };
    if (!/^[0-9a-f-]{36}$/.test(String(b.id)) || !['done', 'new', 'spam', 'delete', 'approve', 'reject', 'block'].includes(String(b.action))) return json({ error: 'Unknown message.' }, 400);
    if (['approve', 'reject', 'block'].includes(b.action!)) {
      const set = { approve: "status = 'new', approved = 1, tries = 0, note = ''", reject: "status = 'rejected', code = 'rejected', note = 'We couldn’t confirm this listing. If you think that’s a mistake, please contact us.'", block: "status = 'blocked'" }[b.action as 'approve'];
      await q(env, (db) => db.prepare(`UPDATE inbox SET ${set} WHERE id = ?1 AND kind = 'listing' AND status = 'review'`).bind(b.id).run());
      if (b.action === 'approve') await startListings(env, b.id);
      return json({ ok: true, counts: await counts(env) });
    }
    await q(env, (db) => (b.action === 'delete' ? db.prepare('DELETE FROM inbox WHERE id = ?1').bind(b.id)
      : db.prepare("UPDATE inbox SET status = ?2 WHERE id = ?1 AND kind = 'contact'").bind(b.id, b.action)).run());
    return json({ ok: true, counts: await counts(env) });
  } catch (e) { return fail(e); }
};
