// GET -> the scrape plan. POST {action: start} -> scrapes the next city now. POST {action: add|remove|up|down|retry, ...} -> edits data/scrape-plan.json with a commit.
import type { Env } from '../../../functions-lib/auth';
import { json, fail, editJsonFile, readJsonFile, gh } from '../../../functions-lib/github';

type Task = { id: string; state: string; city: string; services: string; neighborhoods: boolean; specialties: boolean; depth?: number; tier?: 'big' | 'small'; status: string; added: string; ran?: string; note?: string };
const PATH = 'data/scrape-plan.json';

export const onRequestGet = async ({ env }: { env: Env }) => {
  try { return json({ plan: await readJsonFile<Task[]>(env, PATH) }); } catch (e) { return fail(e); }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const action = String(b.action || '');
    if (action === 'start') {
      // Starts the scrape plan now instead of waiting for the night. It then keeps going, one city after another.
      const g = gh(env);
      const r = (await g.call('/actions/workflows/scrape-plan.yml/runs?per_page=5')) as { workflow_runs: { status: string }[] };
      if (r.workflow_runs.some((x) => x.status !== 'completed')) return json({ error: 'A city is already being scraped. The next one starts by itself when it finishes.' }, 409);
      const plan = await readJsonFile<Task[]>(env, PATH);
      if (!(plan || []).some((t) => t.status === 'pending')) return json({ error: 'Nothing is waiting. Add a city first.' }, 400);
      await g.call('/actions/workflows/scrape-plan.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: {} }) });
      return json({ ok: true, message: 'Started. The first city takes about 1 to 3 hours, then the next one starts by itself.' });
    }
    if (action === 'add') {
      const state = String(b.state || '').trim().toUpperCase(), city = String(b.city || '').trim();
      const services = String(b.services || 'all').trim().toLowerCase();
      const tier = b.tier === 'small' ? 'small' : 'big';
      if (!/^[A-Z]{2}$/.test(state)) return json({ error: 'State must be a 2-letter code like TX.' }, 400);
      if (!/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(city)) return json({ error: 'Enter a city name.' }, 400);
      if (!/^(all|[a-z-]+(,[a-z-]+)*)$/.test(services)) return json({ error: 'Services must be "all" or slugs like plumbers,hvac.' }, 400);
      const plan = await editJsonFile<Task[]>(env, PATH, (cur) => {
        const list = cur || [];
        if (list.some((t) => t.state === state && t.city.toLowerCase() === city.toLowerCase() && (t.status === 'pending' || t.status === 'running'))) throw new Error(`${city}, ${state} is already in the queue.`);
        const n = Math.max(0, ...list.map((t) => parseInt(t.id.slice(1), 10) || 0)) + 1;
        // Always a deep scrape; the tier lets the city go live once it's done
        list.push({ id: 'p' + String(n).padStart(3, '0'), state, city, services, neighborhoods: true, specialties: true, depth: 10, tier, status: 'pending', added: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) });
        return list;
      }, `Admin: add ${city}, ${state} to the scrape plan`);
      return json({ ok: true, message: `Added ${city}, ${state}. It will be deep-scraped on an upcoming night.`, plan });
    }
    // Several cities at once (several cities in a state, or the top cities of whole states), saved in one commit
    if (action === 'add-many') {
      const raw = Array.isArray(b.cities) ? (b.cities as Record<string, unknown>[]) : [];
      const want = raw.map((c) => ({ state: String(c.state || '').trim().toUpperCase(), city: String(c.city || '').trim(), tier: c.tier === 'big' ? 'big' as const : 'small' as const }));
      if (!want.length) return json({ error: 'Pick at least one city.' }, 400);
      if (want.length > 100) return json({ error: 'At most 100 cities at a time.' }, 400);
      const bad = want.find((c) => !/^[A-Z]{2}$/.test(c.state) || !/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(c.city));
      if (bad) return json({ error: `"${bad.city}, ${bad.state}" isn't a valid city name.` }, 400);
      let added: string[] = [], skipped: string[] = [];
      const plan = await editJsonFile<Task[]>(env, PATH, (cur) => {
        const list = cur || [];
        added = []; skipped = [];
        let n = Math.max(0, ...list.map((t) => parseInt(t.id.slice(1), 10) || 0));
        const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
        for (const c of want) {
          const dup = list.some((t) => t.state === c.state && t.city.toLowerCase() === c.city.toLowerCase() && (t.status === 'pending' || t.status === 'running'));
          if (dup) { skipped.push(`${c.city}, ${c.state}`); continue; }
          list.push({ id: 'p' + String(++n).padStart(3, '0'), state: c.state, city: c.city, services: 'all', neighborhoods: true, specialties: true, depth: 10, tier: c.tier, status: 'pending', added: today });
          added.push(`${c.city}, ${c.state}`);
        }
        return list;
      }, `Admin: add ${want.length === 1 ? want[0].city + ', ' + want[0].state : want.length + ' cities'} to the scrape plan`);
      const message = (added.length ? `Added ${added.length} ${added.length === 1 ? 'city' : 'cities'}. One is scraped each night.` : 'Nothing added.') +
        (skipped.length ? ` Already in the queue: ${skipped.join('; ')}.` : '');
      return json({ ok: true, message, added, skipped, plan });
    }
    const id = String(b.id || '');
    if (!/^p\d{3,}$/.test(id)) return json({ error: 'Unknown task.' }, 400);
    const plan = await editJsonFile<Task[]>(env, PATH, (cur) => {
      const list = cur || [], i = list.findIndex((t) => t.id === id);
      if (i < 0) return list;
      if (action === 'remove') list.splice(i, 1);
      else if (action === 'retry') { list[i].status = 'pending'; delete list[i].note; }
      else if (action === 'up' && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
      else if (action === 'down' && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
      return list;
    }, `Admin: ${action} scrape plan task ${id}`);
    return json({ ok: true, plan });
  } catch (e) { return fail(e); }
};
