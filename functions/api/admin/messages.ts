// The admin inbox. GET ?box=new|done|spam|listings -> the latest 100. POST {id, action: done|new|spam|delete}.
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json, fail } from '../../../functions-lib/github';

export async function counts(env: Env) {
  if (!hasDb(env)) return null;
  const r = await q(env, (db) => db.prepare("SELECT kind, status, COUNT(*) AS n FROM inbox GROUP BY kind, status").all<{ kind: string; status: string; n: number }>());
  const n = (k: string, s: string) => r.results.find((x) => x.kind === k && x.status === s)?.n || 0;
  return { messages: n('contact', 'new'), spam: n('contact', 'spam'), listings: n('listing', 'new') + n('scan', 'new'), listed: n('listing', 'live'), scans: n('scan', 'live') };
}
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!hasDb(env)) return json({ items: [], setup: true });
  const box = new URL(request.url).searchParams.get('box') || 'new';
  try {
    const r = await q(env, (db) => (box === 'listings'
      ? db.prepare("SELECT id, kind, status, created, email, link, service, slug, business, hold, CASE WHEN note = '~saved' THEN '' ELSE note END AS note FROM inbox WHERE kind IN ('listing', 'scan') ORDER BY created DESC LIMIT 100")
      : db.prepare("SELECT id, status, created, topic, name, email, business, page, message FROM inbox WHERE kind = 'contact' AND status = ?1 ORDER BY created DESC LIMIT 100").bind(['done', 'spam'].includes(box) ? box : 'new')).all());
    return json({ items: r.results, counts: await counts(env) });
  } catch (e) { return fail(e); }
};
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as { id?: string; action?: string };
    if (!/^[0-9a-f-]{36}$/.test(String(b.id)) || !['done', 'new', 'spam', 'delete'].includes(String(b.action))) return json({ error: 'Unknown message.' }, 400);
    await q(env, (db) => (b.action === 'delete' ? db.prepare('DELETE FROM inbox WHERE id = ?1').bind(b.id)
      : db.prepare("UPDATE inbox SET status = ?2 WHERE id = ?1 AND kind = 'contact'").bind(b.id, b.action)).run());
    return json({ ok: true, counts: await counts(env) });
  } catch (e) { return fail(e); }
};
