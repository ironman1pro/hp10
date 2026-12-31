// Service-area listings: businesses that go to customers. The public page shows where they serve, never the street.
import { STATE, STATES } from './places';

export type ServeCity = { city: string; st: string };
export interface ServeArea { cities: ServeCity[]; states: string[] }

const SLUG = /^[a-z0-9-]{2,60}$/;
const ST = /^[a-z]{2}$/;
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export const emptyArea = (): ServeArea => ({ cities: [], states: [] });
export const defaultArea = (b: { city: string; st: string }): ServeArea => ({ cities: b.city && b.st ? [{ city: b.city, st: b.st }] : [], states: [] });

export const cityLabel = (st: string, city: string) => STATE[st]?.cityBy[city]?.name || city.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const stateLabel = (st: string) => STATE[st]?.name || st.toUpperCase();
export const stateAbbr = (st: string) => STATE[st]?.abbr || st.toUpperCase();

/** Read structured service-area data from a form, job or admin save. Returns an error string when it isn't usable. */
export function parseArea(raw: unknown): ServeArea | string {
  let v = raw;
  if (typeof v === 'string') {
    const t = v.trim();
    if (!t) return emptyArea();
    try { v = JSON.parse(t); } catch { return 'Pick the cities or states you serve from the list.'; }
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'Pick the cities or states you serve from the list.';
  const o = v as { cities?: unknown; states?: unknown };
  const cities: ServeCity[] = [], states: string[] = [];
  if (o.states !== undefined) {
    if (!Array.isArray(o.states) || o.states.length > 20) return 'Pick up to 20 states.';
    for (const s of o.states) {
      const st = String(s || '').toLowerCase();
      if (!ST.test(st) || !STATE[st]) return 'Pick a US state.';
      if (!states.includes(st)) states.push(st);
    }
  }
  if (o.cities !== undefined) {
    if (!Array.isArray(o.cities) || o.cities.length > 40) return 'Pick up to 40 cities.';
    for (const c of o.cities) {
      if (!c || typeof c !== 'object') return 'Each city needs a name and a state.';
      const st = String((c as ServeCity).st || '').toLowerCase();
      const city = slugify(String((c as ServeCity).city || ''));
      if (!ST.test(st) || !STATE[st] || !SLUG.test(city)) return 'Each city needs a name and a US state.';
      if (!cities.some((x) => x.st === st && x.city === city)) cities.push({ city, st });
    }
  }
  return { cities, states };
}

export function areaOf(b: { serviceArea?: boolean; servesCities?: ServeCity[]; servesStates?: string[]; city: string; st: string }): ServeArea {
  if (b.serviceArea !== true) return emptyArea();
  const cities = b.servesCities?.length ? b.servesCities : [];
  const states = b.servesStates?.length ? b.servesStates : [];
  return cities.length || states.length ? { cities, states } : defaultArea(b);
}

export function serveLabel(area: ServeArea): string {
  const states = [...new Set(area.states)];
  const cities = area.cities.filter((c) => !states.includes(c.st));
  const parts: string[] = [];
  const by = new Map<string, string[]>();
  for (const c of cities) {
    const names = by.get(c.st) || [];
    const n = cityLabel(c.st, c.city);
    if (!names.includes(n)) names.push(n);
    by.set(c.st, names);
  }
  for (const [st, names] of by) {
    const joined = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
    parts.push(`${joined}, ${stateAbbr(st)}`);
  }
  for (const st of states) parts.push('all of ' + stateLabel(st));
  if (!parts.length) return '';
  if (parts.length === 1) return 'Serving ' + parts[0];
  return 'Serving ' + parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}

export function areaServedLD(area: ServeArea): object | object[] {
  const items = [
    ...area.states.map((st) => ({ '@type': 'State', name: stateLabel(st) })),
    ...area.cities.filter((c) => !area.states.includes(c.st)).map((c) => ({ '@type': 'City', name: `${cityLabel(c.st, c.city)}, ${stateAbbr(c.st)}` })),
  ];
  return items.length === 1 ? items[0] : items;
}

export const servesPlace = (b: { serviceArea?: boolean; servesCities?: ServeCity[]; servesStates?: string[]; city: string; st: string }, st: string, city?: string) => {
  if (b.serviceArea !== true) return false;
  const area = areaOf(b);
  if (area.states.includes(st)) return true;
  return !!city && area.cities.some((c) => c.st === st && c.city === city);
};

/** Places the public and admin pickers offer: every US state, and the cities already on the site. */
export const placeChoices = () => STATES.map((s) => ({ st: s.slug, abbr: s.abbr, name: s.name, cities: s.cities.map((c) => ({ slug: c.slug, name: c.name })) }));
