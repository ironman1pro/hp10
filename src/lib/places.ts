// States, cities and neighborhoods from data/config/places.json.
// To add a city: add it to that file (name, slug, area code, center lat/lng). Neighborhoods are optional.
import placesJson from '../../data/config/places.json';
import { SERVICES } from '../data/services';
import { US_STATES } from '../data/states';
import { CITY_ALIASES, aliasOf } from '../data/city-aliases';

export interface Hood { slug: string; name: string; zips: string[]; lat: number; lng: number; city: City }
export interface City { auto?: boolean; tier?: 'big' | 'small'; slug: string; name: string; areaCode: string; aliases: string[]; lat: number; lng: number; neighborhoods: Hood[]; state: State; hoodBy: Record<string, Hood> }
export interface State { extra?: boolean; slug: string; name: string; abbr: string; tz: string; cities: City[]; cityBy: Record<string, City> }

type RawHood = Omit<Hood, 'city'>;
type RawCity = Omit<City, 'state' | 'hoodBy' | 'neighborhoods'> & { neighborhoods?: RawHood[] };
type RawState = Omit<State, 'cities' | 'cityBy'> & { cities: RawCity[] };

const raw = (placesJson as { states: RawState[] }).states;
/** The states set up in places.json, then every other US state (extra: true) for businesses that only have their own page. */
const all: RawState[] = [...raw, ...US_STATES.filter(([a]) => !raw.some((s) => s.abbr === a)).map(([abbr, name, tz]) => ({ slug: abbr.toLowerCase(), name, abbr, tz, extra: true, cities: [] }))];
export const STATES: State[] = all.map((rs) => {
  const st = { ...rs, cities: [], cityBy: {} } as unknown as State;
  for (const rc of rs.cities) {
    const city = { ...rc, aliases: [...new Set([...(rc.aliases || []), ...(CITY_ALIASES[rs.slug]?.[rc.name] || [])])], neighborhoods: [], hoodBy: {}, state: st } as unknown as City;
    for (const rh of rc.neighborhoods || []) {
      const h = { ...rh, city } as Hood;
      city.neighborhoods.push(h);
      city.hoodBy[h.slug] = h;
    }
    st.cities.push(city);
    st.cityBy[city.slug] = city;
  }
  return st;
});
export const STATE: Record<string, State> = Object.fromEntries(STATES.map((s) => [s.slug, s]));
export const stateByAbbr = (abbr: string) => STATES.find((s) => s.abbr.toLowerCase() === (abbr || '').toLowerCase().trim()) || null;

/** A city of the state by name. Other names from src/data/city-aliases.ts count too ("Astoria" is Queens). */
export function cityByName(st: State, name: string): City | null {
  const n = (name || '').toLowerCase().trim();
  const exact = st.cities.find((c) => c.name.toLowerCase() === n);
  if (exact && !exact.auto) return exact;
  const owner = aliasOf(st.slug, name);
  return (owner && st.cities.find((c) => c.name === owner)) || exact || null;
}

export function miles(a: [number, number], b: [number, number]) {
  const R = 3958.8, r = (x: number) => (x * Math.PI) / 180;
  const dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Neighborhood for a business: ZIP match first (closest one if several share the ZIP), then nearest center within `radius` miles. */
export function hoodFor(city: City, zip: string, lat: number, lng: number, radius: number): Hood | null {
  const hs = city.neighborhoods;
  if (!hs.length) return null;
  const dist = (h: Hood) => (lat && lng ? miles([lat, lng], [h.lat, h.lng]) : Infinity);
  const byZip = hs.filter((h) => h.zips.includes(zip));
  if (byZip.length === 1) return byZip[0];
  if (byZip.length > 1) return byZip.slice().sort((a, b) => dist(a) - dist(b))[0];
  let best: Hood | null = null, bd = Infinity;
  for (const h of hs) { const d = dist(h); if (d < bd) { bd = d; best = h; } }
  return bd <= radius ? best : null;
}

// Slugs share URL levels with services and fixed pages, so they must never collide.
const RESERVED = new Set(['pro', 'about', 'how-we-rank', 'contact', 'sitemap', 'admin', 'badges', 'add-business', 'update-business', 'free-listing', 'new', 'saved', 'api', 'images', 'search-index.json', '_astro', 'fonts', ...SERVICES.map((s) => s.slug)]);
for (const st of STATES) {
  if (RESERVED.has(st.slug)) throw new Error(`State slug "${st.slug}" collides with a reserved or service slug`);
  for (const c of st.cities) {
    if (RESERVED.has(c.slug)) throw new Error(`City slug "${st.slug}/${c.slug}" collides with a service slug`);
    for (const h of c.neighborhoods) if (RESERVED.has(h.slug)) throw new Error(`Neighborhood slug "${st.slug}/${c.slug}/${h.slug}" collides with a service slug`);
  }
}
