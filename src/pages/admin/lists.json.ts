import type { APIRoute } from 'astro';
import { model } from '../../lib/model';
import { STATES } from '../../lib/places';

// Every live list with its 10 businesses, for the admin "Listings" browser. Served under /admin/ (login needed).
export const GET: APIRoute = () => {
  const m = model();
  const title = (l: (typeof m.live)[number]) => (l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title + (l.hood ? ' near ' + l.hood.name : ''));
  const cities = STATES.flatMap((st) => st.cities.filter((c) => c.tier).map((c) => ({
    id: `${st.slug}/${c.slug}`, name: `${c.name}, ${st.abbr}`,
    lists: [...m.live, ...m.h24].filter((l) => l.city === c)
      .sort((a, b) => ({ city: 0, h24: 1, spec: 2, hood: 3 })[a.kind] - ({ city: 0, h24: 1, spec: 2, hood: 3 })[b.kind] || title(a).localeCompare(title(b)))
      .map((l) => ({ key: l.key, title: title(l), kind: l.kind, items: l.items.map((b) => [b.id, b.name, b.rating, b.reviews, b.phone, b.slug]) })),
  })));
  return new Response(JSON.stringify(cities), { headers: { 'Content-Type': 'application/json' } });
};
