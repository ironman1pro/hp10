// Businesses for the badge page search: name, place, best list, rank.
import type { APIRoute } from 'astro';
import { model } from '../../lib/model';

export const GET: APIRoute = () => {
  const m = model();
  const rows = m.pros.map((b) => {
    const r = m.ranksBy.get(b.id)![0], l = r.list;
    const title = l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title;
    return [b.slug, b.name, (l.hood ? l.hood.name + ', ' : '') + l.city.name + ', ' + l.state.abbr, l.key, title, r.rank];
  });
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
};
