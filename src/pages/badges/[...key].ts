// One badge per live list, dark and light: /badges/tx/austin/plumbers/dark.svg
import type { APIRoute } from 'astro';
import { model } from '../../lib/model';
import { badgeSvg } from '../../lib/badge';

const titleOf = (l: ReturnType<typeof model>['live'][number]) => (l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title);
const placeOf = (l: ReturnType<typeof model>['live'][number]) => (l.hood ? l.hood.name + ', ' : '') + l.city.name + ', ' + l.state.abbr;

export function getStaticPaths() {
  const m = model();
  return [...m.live, ...m.h24].flatMap((l) => (['dark', 'light'] as const).map((theme) => ({
    params: { key: `${l.key}/${theme}.svg` },
    props: { title: titleOf(l), place: placeOf(l), theme },
  })));
}
export const GET: APIRoute = ({ props }) =>
  new Response(badgeSvg({ ...(props as { title: string; place: string; theme: 'dark' | 'light' }), year: new Date().getFullYear() }), { headers: { 'Content-Type': 'image/svg+xml' } });
