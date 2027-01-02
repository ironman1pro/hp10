// POST {link, service?} -> starts the "Add a business" job on GitHub Actions (.github/workflows/add-business.yml).
// The job looks the business up on its Google Maps listing, saves it, stores its photos and gives it a page.
// Takes about 5-10 minutes; the admin's "Recent runs" list shows it.
import type { Env } from '../../../functions-lib/auth';
import { gh, json, fail } from '../../../functions-lib/github';
import { cleanLink } from '../../../src/lib/maps-link';
import { parseArea } from '../../../src/lib/service-area';

const SERVICES = ['plumbers', 'electricians', 'hvac', 'roofers', 'landscapers', 'house-cleaners', 'painters', 'pest-control', 'garage-doors', 'movers'];
// Google Maps links, plus Google's share links (share.google, g.co/kgs, search.app: what the Share button on a
// business's Google profile gives you). The job follows short links to the listing.
const MAPS = /^https:\/\/((www\.)?google\.[a-z.]+\/(maps|search)\b|maps\.google\.com\/|g\.page\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/|share\.google\/|g\.co\/kgs\/|search\.app\/)\S*$/i;

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const link = cleanLink(String(b.link || '')), zip = String(b.zip || '').trim(), service = String(b.service || '');
    const serviceArea = b.serviceArea === true || b.serviceArea === 'on' || b.serviceArea === 'yes' ? 'yes' : '';
    const parsed = serviceArea ? parseArea(b.serves || { cities: [], states: [] }) : { cities: [], states: [] };
    if (typeof parsed === 'string') return json({ error: parsed }, 400);
    if (/^https?:\/\//i.test(link) ? !MAPS.test(link) : link.length < 4) return json({ error: 'Paste the business\'s Google Maps or Google share link (or type its name and city).' }, 400);
    if (link.length > 2000) return json({ error: 'That link is too long.' }, 400);
    if (serviceArea && zip && !/^\d{5}$/.test(zip)) return json({ error: 'The ZIP code must be 5 digits.' }, 400);
    if (service && !SERVICES.includes(service)) return json({ error: 'Pick a service.' }, 400);
    const g = gh(env);
    await g.call('/actions/workflows/add-business.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { link, service, serviceArea, serves: serviceArea ? JSON.stringify(parsed) : '', zip: serviceArea ? zip : '' } }) });
    return json({ ok: true, message: 'Looking it up on Google Maps. Its page goes live in about 15 minutes (see "Recent runs" in the Cities tab).' });
  } catch (e) { return fail(e); }
};
