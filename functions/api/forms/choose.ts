// "Which one is yours?": the link fits several businesses and the owner taps one.
// POST {id, n} -> the request goes on with that business. Only from our own site, and only once: the request must be waiting for this choice.
import type { Env } from '../../../functions-lib/auth';
import { q } from '../../../functions-lib/db';
import { json } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';
import { readForm, MAPS } from '../../../functions-lib/forms';

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil?: (p: Promise<unknown>) => void }) => {
  try {
    const f = await readForm(request, env);
    if ('stop' in f) return f.stop;
    const id = String(f.body.id || ''), n = Number(f.body.n);
    if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(n)) return json({ error: 'Please pick one from the list.' }, 400);
    const r = await q(env, (db) => db.prepare("SELECT options FROM inbox WHERE id = ?1 AND status = 'pick'").bind(id).first<{ options: string }>());
    if (!r) return json({ ok: true, id }); // already chosen (a double tap)
    const link = String((JSON.parse(r.options || '[]') as { link?: string }[])[n]?.link || '');
    if (!MAPS.test(link)) return json({ error: 'Please pick one from the list.' }, 400);
    await q(env, (db) => db.prepare("UPDATE inbox SET status = 'new', link = ?2, tries = 0, options = '', note = '' WHERE id = ?1 AND status = 'pick'").bind(id, link).run());
    const go = startListings(env, id); if (waitUntil) waitUntil(go); else await go;
    return json({ ok: true, id });
  } catch (e) { console.error('choose', e); return json({ error: 'Sorry, that didn’t go through. Please try again in a minute.' }, 500); }
};
