// POST {state, city, services, neighborhoods, depth} -> starts the "Scrape a city" GitHub workflow.
import type { Env } from '../../../functions-lib/auth';
import { gh, json, fail } from '../../../functions-lib/github';

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const state = String(b.state || '').trim(), city = String(b.city || '').trim();
    const services = String(b.services || 'all').trim().toLowerCase();
    const depth = Math.round(Number(b.depth || 5));
    if (!/^[A-Za-z]{2}$/.test(state)) return json({ error: 'State must be a 2-letter code like TX.' }, 400);
    if (city && !/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(city)) return json({ error: 'City name has unexpected characters.' }, 400);
    if (!/^(all|[a-z-]+(,[a-z-]+)*)$/.test(services)) return json({ error: 'Services must be "all" or slugs like plumbers,hvac.' }, 400);
    if (!(depth >= 1 && depth <= 20)) return json({ error: 'Depth must be between 1 and 20.' }, 400);
    const g = gh(env);
    await g.call('/actions/workflows/scrape.yml/dispatches', {
      method: 'POST',
      body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { state: state.toUpperCase(), city, services, neighborhoods: b.neighborhoods === false ? 'false' : 'true', specialties: b.specialties === false ? 'false' : 'true', depth: String(depth) } }),
    });
    return json({ ok: true, message: city ? `Scrape started for ${city}, ${state.toUpperCase()}.` : 'Refresh of the oldest city started.' });
  } catch (e) { return fail(e); }
};
