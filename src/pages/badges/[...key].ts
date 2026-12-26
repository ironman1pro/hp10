// Badges in 4 styles (dark.svg, light.svg, seal.svg, seal-light.svg):
//   Top 10 (gold), one per live list:              /badges/tx/austin/plumbers/dark.svg
//   Featured (silver), per city and service of a business with a page that isn't on a Top 10:
//                                                   /badges/featured/tx/austin/plumbers/dark.svg
//   One of its own, for each business that was added one by one: /badges/my/<page>/dark.svg (gold or silver, whatever it is today)
// Featured badges are shared per city and service (not one per business), so the site stays well under
// Cloudflare's file limit.
import type { APIRoute } from 'astro';
import { model } from '../../lib/model';
import { badgeSvg, type BadgeTheme, type BadgeKind } from '../../lib/badge';
import { featuredBadges, ownBadge, badgeOf } from '../../lib/featured';

const titleOf = (l: ReturnType<typeof model>['live'][number]) => (l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title);
const placeOf = (l: ReturnType<typeof model>['live'][number]) => (l.hood ? l.hood.name + ', ' : '') + l.city.name + ', ' + l.state.abbr;

type Props = { title: string; place: string; theme: BadgeTheme; kind: BadgeKind };
export function getStaticPaths() {
  const m = model();
  const themes = ['dark', 'light', 'seal', 'seal-light'] as const;
  const each = (key: string, title: string, place: string, kind: BadgeKind) => themes.map((theme) => ({ params: { key: `${key}/${theme}.svg` }, props: { title, place, theme, kind } }));
  return [
    // Neutral examples for the badge pages
    ...each('example', 'Your Service', 'Your City, ST', 'top'),
    ...each('example-featured', 'Your Service', 'Your City, ST', 'featured'),
    ...[...m.live, ...m.h24].flatMap((l) => each(l.key, titleOf(l), placeOf(l), 'top')),
    ...featuredBadges().flatMap((f) => each(f.key, f.title, f.place, 'featured')),
    ...m.pros.filter(ownBadge).flatMap((b) => { const x = badgeOf(b); return x ? each(`my/${b.slug}`, x.title, x.place, x.rank ? 'top' : 'featured') : []; }),
  ];
}
export const GET: APIRoute = ({ props }) =>
  new Response(badgeSvg({ ...(props as Props), year: new Date().getFullYear() }), { headers: { 'Content-Type': 'image/svg+xml' } });
