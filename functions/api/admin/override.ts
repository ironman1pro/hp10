// Details changed by hand in the admin (data/overrides.json). They win over Google until undone (src/lib/model.ts, applyOverride).
// GET  -> current overrides from GitHub (always fresh, not the last build).
// POST {id, ...every change to keep} -> replaces what's stored for this business. A field that isn't sent goes back to Google's version.
//      {id, remove: true}            -> undoes everything.
// The commit triggers a Cloudflare rebuild, so the change is live a few minutes later.
import type { Env } from '../../../functions-lib/auth';
import { json, fail, editJsonFile, readJsonFile } from '../../../functions-lib/github';
import type { Override } from '../../../src/lib/override';
import { parseArea } from '../../../src/lib/service-area';

const PATH = 'data/overrides.json';
const SERVICES = ['plumbers', 'electricians', 'hvac', 'roofers', 'landscapers', 'house-cleaners', 'painters', 'pest-control', 'garage-doors', 'movers'];
const line = (v: unknown) => String(v ?? '').normalize('NFC').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();

/** The changes, checked one by one, or what's wrong with them. */
export function readChanges(b: Record<string, unknown>): Override | string {
  const o: Override = {}, has = (k: string) => b[k] !== undefined && b[k] !== null;
  if (b.hide === true) { o.hide = true; o.off = b.off === 'block' ? 'block' : 'admin'; }
  if (b.noPhotos === true) o.noPhotos = true;
  if (has('name')) { o.name = line(b.name); if (o.name.length < 2 || o.name.length > 120) return 'Enter the business name (up to 120 characters).'; }
  if (has('phone')) {
    const d = String(b.phone).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    if (d.length !== 10) return 'Phone must be a 10-digit US number.';
    o.phone = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (has('website')) { // '' = show no website
    let w = line(b.website);
    if (w) {
      if (!/^[a-z][a-z0-9+.-]*:/i.test(w)) w = 'https://' + w;
      try { const u = new URL(w); if (!/^https?:$/.test(u.protocol) || !/\.[a-z]{2,}$/i.test(u.hostname) || u.username || w.length > 300) throw 0; w = u.toString(); } catch { return 'That website address doesn\'t look right.'; }
    }
    o.website = w;
  }
  if (has('street')) { o.street = line(b.street); if (o.street.length > 120) return 'The street address is too long.'; } // '' = show no street
  if (has('zip')) { o.zip = line(b.zip); if (!/^\d{5}$/.test(o.zip)) return 'ZIP must be 5 digits.'; }
  if (has('service')) { o.service = String(b.service); if (!SERVICES.includes(o.service)) return 'Pick a service.'; }
  if (has('place')) { o.place = String(b.place); if (!/^[a-z]{2}\/[a-z0-9-]{2,60}$/.test(o.place)) return 'Pick a city.'; }
  if (has('hours')) {
    const w = b.hours as number[][][];
    const ok = Array.isArray(w) && w.length === 7 && w.every((d) => Array.isArray(d) && d.length <= 3 && d.every((s) => Array.isArray(s) && s.length === 2 && s.every(Number.isInteger) && s[0] >= 0 && s[0] < 1440 && s[1] > s[0] && s[1] <= s[0] + 1440));
    if (!ok) return 'Check the opening hours: every open day needs an opening and a closing time.';
    if (!w.some((d) => d.length)) return 'At least one day has to be open.';
    o.hours = w;
  }
  if (has('description')) { const d = String(b.description).trim(); if (d.length > 600) return 'Description must be 600 characters or less.'; if (d) o.description = d; }
  if (b.serviceArea === true) o.serviceArea = true;
  if (b.serviceArea === false) o.serviceArea = false;
  if (has('serves') || has('servesCities') || has('servesStates')) {
    const area = parseArea(has('serves') ? b.serves : { cities: b.servesCities, states: b.servesStates });
    if (typeof area === 'string') return area;
    o.servesCities = area.cities;
    o.servesStates = area.states;
  }
  // Rating and reviews: only for businesses typed in by hand. For the rest they come from Google, always.
  if (String(b.id).startsWith('manual-')) {
    if (has('rating')) { o.rating = Math.round(Number(b.rating) * 10) / 10; if (!(o.rating >= 1 && o.rating <= 5)) return 'Rating must be between 1.0 and 5.0 (from Google).'; }
    if (has('reviews')) { o.reviews = Math.round(Number(b.reviews)); if (!(o.reviews >= 1 && o.reviews < 1e6)) return 'Enter the number of Google reviews.'; }
  }
  return o;
}

export const onRequestGet = async ({ env }: { env: Env }) => {
  try { return json({ overrides: (await readJsonFile<Record<string, Override>>(env, PATH)) || {} }); } catch (e) { return fail(e); }
};

export const onRequestPost = async ({ request, env, data }: { request: Request; env: Env; data: Record<string, unknown> }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const id = String(b.id || '').trim();
    if (!/^[A-Za-z0-9_:.-]{3,200}$/.test(id)) return json({ error: 'Missing or invalid business id.' }, 400);
    const o = b.remove === true ? {} : readChanges({ ...b, id });
    if (typeof o === 'string') return json({ error: o }, 400);
    const clear = !Object.keys(o).length;
    if (!clear) o.at = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
    const overrides = await editJsonFile<Record<string, Override>>(env, PATH, (cur) => {
      const next = { ...(cur || {}) }; if (clear) delete next[id]; else next[id] = { ...(next[id]?.servesText ? { servesText: next[id].servesText } : {}), ...o };
      return Object.fromEntries(Object.entries(next).sort(([a], [z]) => a.localeCompare(z)));
    }, `Admin: ${clear ? 'clear changes for' : 'update'} ${id} (${data.email})`);
    return json({ ok: true, message: 'Saved. The site rebuilds in a few minutes.', overrides });
  } catch (e) { return fail(e); }
};
