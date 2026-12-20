// Featured businesses: they have a page on the site (added in the admin) but aren't on a live Top 10 list.
// They get the silver Featured badge, one shared badge per city and service.
import { model, type Business } from './model';
import { STATE } from './places';
import { SERVICES } from '../data/services';

export const featuredKey = (b: Business) => `featured/${b.st}/${b.city}/${b.service}`;

let cache: { key: string; title: string; place: string }[] | null = null;
export function featuredBadges() {
  if (cache) return cache;
  const m = model(), seen = new Map<string, { key: string; title: string; place: string }>();
  for (const b of m.pros) {
    if (m.ranksBy.has(b.id)) continue;
    const st = STATE[b.st], city = st?.cityBy[b.city], svc = SERVICES.find((s) => s.slug === b.service);
    if (!st || !city || !svc) continue;
    const key = featuredKey(b);
    if (!seen.has(key)) seen.set(key, { key, title: svc.title, place: `${city.name}, ${st.abbr}` });
  }
  return (cache = [...seen.values()]);
}
