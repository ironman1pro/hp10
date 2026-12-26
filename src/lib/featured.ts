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
    // One that was added and then reached a Top 10 keeps its featured badge too: it may already be on its website
    if (m.ranksBy.has(b.id) && !m.added.has(b.id)) continue;
    const st = STATE[b.st], city = st?.cityBy[b.city], svc = SERVICES.find((s) => s.slug === b.service);
    if (!st || !city || !svc) continue;
    const key = featuredKey(b);
    if (!seen.has(key)) seen.set(key, { key, title: svc.title, place: `${city.name}, ${st.abbr}` });
  }
  return (cache = [...seen.values()]);
}

/** What a business's badge says today: its best Top 10, or Featured. */
export function badgeOf(b: Business): { title: string; place: string; rank: number; list: string } | null {
  const l = model().ranksBy.get(b.id)?.[0]?.list, st = STATE[b.st], city = st?.cityBy[b.city], svc = SERVICES.find((s) => s.slug === b.service);
  if (l) return { rank: model().ranksBy.get(b.id)![0].rank, list: l.key, place: `${l.hood ? l.hood.name + ', ' : ''}${l.city.name}, ${l.state.abbr}`,
    title: l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title };
  return st && city && svc ? { rank: 0, list: '', title: svc.title, place: `${city.name}, ${st.abbr}` } : null;
}
/** Businesses that were added one by one have a badge file of their own (/badges/my/<page>/dark.svg). It's redrawn with every build, so the
 *  badge on their website turns from Featured into Top 10, and back, by itself. The rest share one badge per list (Cloudflare's file limit). */
export const ownBadge = (b: Business) => model().added.has(b.id);
export const badgeKey = (b: Business) => (ownBadge(b) ? `my/${b.slug}` : badgeOf(b)?.list || featuredKey(b));
