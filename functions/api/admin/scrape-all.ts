// POST {services, neighborhoods, depth} -> starts the "Scrape all cities" GitHub workflow.
import type { Env } from '../../../functions-lib/auth';
import { gh, json, fail } from '../../../functions-lib/github';

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const services = String(b.services || 'all').trim().toLowerCase();
    const depth = Math.round(Number(b.depth || 5));
    if (!/^(all|[a-z-]+(,[a-z-]+)*)$/.test(services)) return json({ error: 'Services must be "all" or slugs like plumbers,hvac.' }, 400);
    if (!(depth >= 1 && depth <= 20)) return json({ error: 'Depth must be between 1 and 20.' }, 400);
    const g = gh(env);
    await g.call('/actions/workflows/scrape-all.yml/dispatches', {
      method: 'POST',
      body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { services, neighborhoods: b.neighborhoods === true ? 'true' : 'false', specialties: b.specialties === false ? 'false' : 'true', depth: String(depth) } }),
    });
    return json({ ok: true, message: 'Scraping every city started. It runs 5 cities at a time and publishes all city lists when done (about 1–2 hours).' });
  } catch (e) { return fail(e); }
};
