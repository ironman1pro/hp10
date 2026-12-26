// The free listing form.
//   POST {link, email, service, token}  -> saves a Google Maps link and starts the job (scripts/listing-requests.ts) that looks it up on
//                                   Google and gives it a page. Nothing typed by the visitor ever appears on the site.
//   GET  ?id=<request id>        -> {kind, status, stage, slug, business, note, tries, created}: how a new listing or a scan is doing (never the email). The id is random and only the sender has it.
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';
import { oneLine, isEmail, sha, readForm, guard, MAPS } from '../../../functions-lib/forms';

const SERVICES = ['plumbers', 'electricians', 'hvac', 'roofers', 'landscapers', 'house-cleaners', 'painters', 'pest-control', 'garage-doors', 'movers'];

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil?: (p: Promise<unknown>) => void }) => {
  try {
    const f = await readForm(request, env);
    if ('stop' in f) return f.stop;
    const link = oneLine(f.body.link, 2000), service = String(f.body.service || ''), email = oneLine(f.body.email, 160).toLowerCase();
    if (!MAPS.test(link)) return json({ error: 'Please paste the link to the business on Google Maps. In Google Maps, open the business and tap Share, then Copy link.', field: 'link' }, 400);
    if (service && !SERVICES.includes(service)) return json({ error: 'Please pick a service from the list.', field: 'service' }, 400);
    if (!isEmail(email)) return json({ error: 'Please check your email address.', field: 'email' }, 400);
    const no = await guard(request, env, f.body, 'listing', 3);
    if (no) return no;
    const hash = await sha('listing|' + link), now = Math.floor(Date.now() / 1000);
    // Same link already waiting or added lately: show that request instead of queueing it again
    const same = await q(env, (db) => db.prepare("SELECT id FROM inbox WHERE hash = ?1 AND kind = 'listing' AND status IN ('new', 'live') AND created > ?2 LIMIT 1").bind(hash, now - 30 * 86400).first<{ id: string }>());
    if (same) return json({ ok: true, id: same.id });
    const id = crypto.randomUUID();
    await q(env, (db) => db.prepare("INSERT INTO inbox (id, kind, status, created, link, service, hash, email) VALUES (?1, 'listing', 'new', ?2, ?3, ?4, ?5, ?6)").bind(id, now, link, service, hash, email).run());
    // Starts after the answer is sent, so the sender never waits for GitHub
    const go = startListings(env); if (waitUntil) waitUntil(go); else await go;
    return json({ ok: true, id });
  } catch (e) { console.error('listing form', e); return json({ error: 'Sorry, that didn\'t go through. Please try again in a minute.' }, 500); }
};

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!hasDb(env) || !/^[0-9a-f-]{36}$/.test(id)) return json({ error: 'Not found.' }, 404);
  try {
    const r = await q(env, (db) => db.prepare("SELECT kind, status, slug, business, note, tries, created FROM inbox WHERE id = ?1 AND kind IN ('listing', 'scan')").bind(id).first());
    if (!r) return json({ error: 'Not found.' }, 404);
    // '~saved' (functions/api/jobs/listings.ts): the details are in, the site is rebuilding
    const saved = r.note === '~saved';
    return json({ ...r, note: saved ? '' : r.note, stage: r.status !== 'new' ? 'done' : saved ? 'building' : 'looking' });
  } catch { return json({ error: 'Please try again in a minute.' }, 500); }
};
