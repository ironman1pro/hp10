// Businesses added by hand in the admin (data/manual-businesses.json). They join the lists like scraped ones.
// GET -> the list. POST {action:'add', ...fields} | {action:'remove', id} -> edits the file with a commit (site rebuilds).
import type { Env } from '../../../functions-lib/auth';
import { json, fail, editJsonFile, readJsonFile } from '../../../functions-lib/github';
import { parseArea, defaultArea, type ServeCity } from '../../../src/lib/service-area';

type Manual = { id: string; name: string; service: string; st: string; city: string; street: string; zip: string; phone: string;
  website?: string; rating: number; reviews: number; mapsUrl?: string; added: string; serviceArea?: boolean; servesCities?: ServeCity[]; servesStates?: string[] };
const PATH = 'data/manual-businesses.json';
const SERVICES = ['plumbers', 'electricians', 'hvac', 'roofers', 'landscapers', 'house-cleaners', 'painters', 'pest-control', 'garage-doors', 'movers'];
const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const onRequestGet = async ({ env }: { env: Env }) => {
  try { return json({ manual: await readJsonFile<Manual[]>(env, PATH) }); } catch (e) { return fail(e); }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    if (b.action === 'remove') {
      const id = String(b.id || '');
      const manual = await editJsonFile<Manual[]>(env, PATH, (cur) => (cur || []).filter((x) => x.id !== id), `Admin: remove manual business ${id}`);
      return json({ ok: true, message: 'Removed. The site rebuilds in a few minutes.', manual });
    }
    const name = String(b.name || '').trim(), service = String(b.service || ''), st = String(b.st || '').toLowerCase(), city = String(b.city || '');
    const digits = String(b.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    const rating = Number(b.rating), reviews = Math.round(Number(b.reviews));
    if (name.length < 2 || name.length > 120) return json({ error: 'Enter the business name.' }, 400);
    if (!SERVICES.includes(service)) return json({ error: 'Pick a service.' }, 400);
    if (!/^[a-z]{2}$/.test(st) || !/^[a-z0-9-]{2,60}$/.test(city)) return json({ error: 'Pick a city.' }, 400);
    if (digits.length !== 10) return json({ error: 'Phone must be a 10-digit US number.' }, 400);
    if (!(rating >= 1 && rating <= 5)) return json({ error: 'Rating must be between 1.0 and 5.0 (from Google).' }, 400);
    if (!(reviews >= 1 && reviews < 1e6)) return json({ error: 'Enter the number of Google reviews.' }, 400);
    const zip = String(b.zip || '').trim();
    if (zip && !/^\d{5}$/.test(zip)) return json({ error: 'ZIP must be 5 digits.' }, 400);
    const website = String(b.website || '').trim(), mapsUrl = String(b.mapsUrl || '').trim();
    if (website && !/^https?:\/\/\S+$/.test(website)) return json({ error: 'Website must start with http:// or https://' }, 400);
    if (mapsUrl && !/^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)\S*$/.test(mapsUrl)) return json({ error: 'Google Maps link must be a google.com/maps or maps.app.goo.gl link.' }, 400);
    const m: Manual = { id: `manual-${slug(name)}-${city}-${st}`, name, service, st, city, street: String(b.street || '').trim().slice(0, 120), zip,
      phone: `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`, rating: Math.round(rating * 10) / 10, reviews,
      ...(website ? { website } : {}), ...(mapsUrl ? { mapsUrl } : {}),
      added: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) };
    if (b.serviceArea === true || b.serviceArea === 'on') {
      const parsed = parseArea(b.serves || { cities: [], states: [] });
      if (typeof parsed === 'string') return json({ error: parsed }, 400);
      const area = parsed.cities.length || parsed.states.length ? parsed : defaultArea({ city, st });
      Object.assign(m, { serviceArea: true, servesCities: area.cities, servesStates: area.states });
    }
    const manual = await editJsonFile<Manual[]>(env, PATH, (cur) => [...(cur || []).filter((x) => x.id !== m.id), m], `Admin: add ${name} (${service}, ${city})`);
    return json({ ok: true, message: `Added ${name}. It shows on the lists it ranks on after the rebuild (a few minutes).`, manual });
  } catch (e) { return fail(e); }
};
