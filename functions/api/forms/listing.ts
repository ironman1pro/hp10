// The "Add your business" form.
//   POST {link, email, service, serviceArea, serves, token} -> {id}. Saves a Google Maps link and starts the job that looks it up
//        (scripts/listing-requests.ts) and gives it a page. Nothing typed by the visitor ever appears on the site.
//   GET  ?id=<request id> -> how it is going (never the email, never why it is being checked). The id is random and only the sender has it.
//        status: new | live | rejected | pick (several businesses fit: options) | review (checked by hand)
import type { Env } from '../../../functions-lib/auth';
import { q, hasDb } from '../../../functions-lib/db';
import { json } from '../../../functions-lib/github';
import { startListings } from '../../../functions-lib/instant';
import { oneLine, isEmail, sha, readForm, guard, MAPS, cleanLink } from '../../../functions-lib/forms';
import { parseArea } from '../../../src/lib/service-area';

const SERVICES = ['plumbers', 'electricians', 'hvac', 'roofers', 'landscapers', 'house-cleaners', 'painters', 'pest-control', 'garage-doors', 'movers'];
const PER_DAY = 10; // per visitor; 300 a day for the whole site (functions-lib/forms.ts)

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil?: (p: Promise<unknown>) => void }) => {
  const start = async (id: string) => { const go = startListings(env, id); if (waitUntil) waitUntil(go); else await go; }; // after the answer: the sender never waits for GitHub
  try {
    const f = await readForm(request, env);
    if ('stop' in f) return f.stop;
    const link = cleanLink(oneLine(f.body.link, 2000)), service = String(f.body.service || ''), email = oneLine(f.body.email, 160).toLowerCase();
    const serviceArea = ['true', 'on', '1', 'yes'].includes(String(f.body.serviceArea)) ? 1 : 0;
    if (!MAPS.test(link)) return json({ error: 'That isn’t a Google Maps link. Open your business in Google Maps, tap Share, then Copy link.', field: 'link' }, 400);
    const area = serviceArea ? parseArea(f.body.serves) : { cities: [], states: [] };
    if (typeof area === 'string') return json({ error: area, field: 'serves' }, 400);
    // Most businesses that go to customers hide their address on Google: then this is how we know where they are (homeOf in src/lib/us-cities.ts)
    if (serviceArea && !area.cities.length && !area.states.length) return json({ error: 'Please add at least one city or state.', field: 'serves' }, 400);
    if (service && !SERVICES.includes(service)) return json({ error: 'Please pick a service from the list.', field: 'service' }, 400);
    if (!isEmail(email)) return json({ error: 'Please check your email address.', field: 'email' }, 400);
    const no = await guard(request, env, f.body, 'listing', PER_DAY);
    if (no) return no;
    const serves = serviceArea ? JSON.stringify(area) : '', hash = await sha('listing|' + link), now = Math.floor(Date.now() / 1000);
    // The same link again: show that request. One that waits takes over the new choices (people send again to correct something)
    const same = await q(env, (db) => db.prepare("SELECT id, status, serves, service FROM inbox WHERE hash = ?1 AND kind = 'listing' AND status IN ('new', 'review', 'live') AND created > ?2 ORDER BY created DESC LIMIT 1").bind(hash, now - 30 * 86400).first<{ id: string; status: string; serves: string | null; service: string | null }>());
    if (same && (same.status !== 'live' || ((same.serves || '') === serves && (same.service || '') === service))) {
      if (same.status === 'new') {
        await q(env, (db) => db.prepare("UPDATE inbox SET serviceArea = ?2, serves = ?3, service = ?4 WHERE id = ?1 AND status = 'new'").bind(same.id, serviceArea, serves, service).run());
        await start(same.id);
      }
      return json({ ok: true, id: same.id });
    }
    const id = crypto.randomUUID();
    await q(env, (db) => db.prepare("INSERT INTO inbox (id, kind, status, created, link, service, hash, email, serviceArea, serves) VALUES (?1, 'listing', 'new', ?2, ?3, ?4, ?5, ?6, ?7, ?8)").bind(id, now, link, service, hash, email, serviceArea, serves).run());
    await start(id);
    return json({ ok: true, id });
  } catch (e) { console.error('listing form', e); return json({ error: 'Sorry, that didn’t go through. Please try again in a minute.' }, 500); }
};

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!hasDb(env) || !/^[0-9a-f-]{36}$/.test(id)) return json({ error: 'Not found.' }, 404);
  try {
    const r = await q(env, (db) => db.prepare("SELECT kind, status, slug, business, note, tries, created, hold, code, options FROM inbox WHERE id = ?1 AND kind IN ('listing', 'scan')").bind(id).first<Record<string, string | number | null>>());
    if (!r) return json({ error: 'Not found.' }, 404);
    const saved = r.note === '~saved'; // the details are in, the page is being made (functions/api/jobs/listings.ts)
    const status = r.status === 'blocked' ? 'rejected' : r.status;
    let options: unknown[] = [];
    if (status === 'pick') try { options = (JSON.parse(String(r.options || '[]')) as Record<string, unknown>[]).map(({ name, place, rating, reviews }) => ({ name, place, rating, reviews })); } catch { /* none */ }
    return json({ kind: r.kind, status, slug: r.slug, business: r.business, tries: r.tries, created: r.created, options,
      code: status === 'rejected' ? (r.status === 'blocked' ? 'blocked' : r.code || '') : '', hold: status === 'new' ? r.hold || '' : '',
      note: saved || status === 'review' || status === 'pick' ? '' : r.status === 'blocked' ? 'This business can’t be listed. If you think that’s a mistake, please contact us.' : r.note || '', stage: status !== 'new' ? 'done' : saved ? 'building' : 'looking' });
  } catch { return json({ error: 'Please try again in a minute.' }, 500); }
};
