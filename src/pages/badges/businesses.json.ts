// Businesses for the badge finder: [slug, name, place, badge key, title, rank].
// Rank 0 = Featured: a business with a page that isn't on a Top 10 list (added in the admin). It gets the silver badge.
import type { APIRoute } from 'astro';
import { model } from '../../lib/model';
import { STATE } from '../../lib/places';
import { SERVICES } from '../../data/services';
import { featuredKey } from '../../lib/featured';

export const GET: APIRoute = () => {
  const m = model();
  const rows = m.pros.map((b) => {
    const r = m.ranksBy.get(b.id)?.[0];
    if (!r) {
      const st = STATE[b.st], city = st?.cityBy[b.city], svc = SERVICES.find((s) => s.slug === b.service);
      return st && city && svc ? [b.slug, b.name, `${city.name}, ${st.abbr}`, featuredKey(b), svc.title, 0] : null;
    }
    const l = r.list;
    const title = l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title;
    return [b.slug, b.name, (l.hood ? l.hood.name + ', ' : '') + l.city.name + ', ' + l.state.abbr, l.key, title, r.rank];
  }).filter(Boolean);
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
};
