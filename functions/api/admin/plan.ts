// GET -> the scrape plan. POST {action: add|remove|up|down|retry, ...} -> edits data/scrape-plan.json with a commit.
import type { Env } from '../../../functions-lib/auth';
import { json, fail, editJsonFile, readJsonFile } from '../../../functions-lib/github';

type Task = { id: string; state: string; city: string; services: string; neighborhoods: boolean; specialties: boolean; depth?: number; tier?: 'big' | 'small'; status: string; added: string; ran?: string; note?: string };
const PATH = 'data/scrape-plan.json';

export const onRequestGet = async ({ env }: { env: Env }) => {
  try { return json({ plan: await readJsonFile<Task[]>(env, PATH) }); } catch (e) { return fail(e); }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const action = String(b.action || '');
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
        list.push({ id: 'p' + String(n).padStart(3, '0'), state, city, services, neighborhoods: true, specialties: true, depth: 10, tier, status: 'pending', added: new Date().toISOString().slice(0, 10) });
        return list;
      }, `Admin: add ${city}, ${state} to the scrape plan`);
      return json({ ok: true, message: `Added ${city}, ${state}. It will be deep-scraped on an upcoming night.`, plan });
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
