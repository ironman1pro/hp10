// One badge per live list in 3 styles: /badges/tx/austin/plumbers/dark.svg, light.svg, seal.svg
import type { APIRoute } from 'astro';
import { model } from '../../lib/model';
import { badgeSvg, type BadgeTheme } from '../../lib/badge';

const titleOf = (l: ReturnType<typeof model>['live'][number]) => (l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title);
const placeOf = (l: ReturnType<typeof model>['live'][number]) => (l.hood ? l.hood.name + ', ' : '') + l.city.name + ', ' + l.state.abbr;

export function getStaticPaths() {
  const m = model();
  const themes = ['dark', 'light', 'seal'] as const;
  return [
    // Neutral example for the badge page
    ...themes.map((theme) => ({ params: { key: `example/${theme}.svg` }, props: { title: 'Your Service', place: 'Your City, ST', theme } })),
    ...[...m.live, ...m.h24].flatMap((l) => themes.map((theme) => ({
      params: { key: `${l.key}/${theme}.svg` },
      props: { title: titleOf(l), place: placeOf(l), theme },
    }))),
  ];
}
export const GET: APIRoute = ({ props }) =>
  new Response(badgeSvg({ ...(props as { title: string; place: string; theme: BadgeTheme }), year: new Date().getFullYear() }), { headers: { 'Content-Type': 'image/svg+xml' } });
