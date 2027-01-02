// Every US city an owner can pick (data/config/us-cities.json). Only for the build and the scripts: the browser loads /data/us-cities.json.
// Sources: our own cities (places.json), GeoNames (CC BY 4.0) for names, map points and population, and USPS names for small towns.
import list from '../../data/config/us-cities.json';
import { STATE, STATES, miles } from './places';
import { cityNames, slugOf, type ServeArea } from './service-area';

export type RawCity = [name: string, lat: number, lng: number, people: number];
export interface UsCity { slug: string; name: string; st: string; lat: number; lng: number; people: number }
/** The city a business is based in when Google shows no address: the city they picked that is closest to Google's map point. */
export interface Home { city: string; st: string; lat: number; lng: number }

const all = new Map<string, UsCity>();
for (const [st, cities] of Object.entries(list as unknown as Record<string, RawCity[]>)) for (const [name, lat, lng, people] of cities) {
  const slug = slugOf(name);
  if (!all.has(`${st}/${slug}`)) all.set(`${st}/${slug}`, { slug, name, st, lat, lng, people });
}
// Towns the site added by itself
for (const st of STATES) for (const c of st.cities) if (!all.has(`${st.slug}/${c.slug}`)) all.set(`${st.slug}/${c.slug}`, { slug: c.slug, name: c.name, st: st.slug, lat: c.lat, lng: c.lng, people: 0 });
// Right spelling for cities that aren't on the site ("McAllen", "St. Louis")
for (const [k, c] of all) cityNames.set(k, c.name);

export const usCity = (st: string, slug: string) => all.get(`${st}/${slug}`) || null;
/** Only real places: a made-up city name sent to the form never reaches a page. */
export const realArea = (a: ServeArea): ServeArea => ({ cities: a.cities.filter((c) => usCity(c.st, c.city)), states: a.states.filter((s) => STATE[s]) });
const NEAR_MILES = 30;
/** Where a business with a hidden address is based: the first city its owner picked when Google's map point is near it, otherwise
 *  the picked city closest to that point.
 *  Google shows that point even when it hides the address. Without one, the first city picked. For a whole state the point is only
 *  roughly right, so the nearest city of some size is used, not the tiny town that happens to lie under it. */
export const homeOf = (a: ServeArea, lat: number, lng: number): Home | null => {
  const picked = a.cities.map((x) => usCity(x.st, x.city)).filter((x): x is UsCity => !!x);
  const far = (c: UsCity) => (lat && lng && c.lat && c.lng ? miles([c.lat, c.lng], [lat, lng]) : Infinity);
  const near = (l: UsCity[]) => l.reduce<UsCity | null>((best, c) => (!best || far(c) < far(best) ? c : best), null);
  const inState = (people: number) => near([...all.values()].filter((x) => a.states.includes(x.st) && x.people >= people));
  const c = picked.length ? (far(picked[0]) <= NEAR_MILES ? picked[0] : near(picked)) : lat && lng ? inState(30000) || inState(0) : null;
  return c ? { city: c.name, st: c.st, lat: c.lat, lng: c.lng } : null;
};
/** Miles from a map point to the nearest place served. 0 when we can't tell, or when the point is in a whole state that is served. */
export function milesAway(a: ServeArea, lat: number, lng: number): number {
  if (!lat || !lng) return 0;
  const near = (c: UsCity) => (c.lat && c.lng ? miles([c.lat, c.lng], [lat, lng]) : Infinity);
  let best = Infinity;
  for (const c of a.cities) { const u = usCity(c.st, c.city); if (u) best = Math.min(best, near(u)); }
  if (a.states.length) for (const u of all.values()) if (a.states.includes(u.st)) best = Math.min(best, near(u));
  return Number.isFinite(best) ? best : 0;
}
/** The city closest to a map point, to name the place. */
export function nearestCity(lat: number, lng: number): UsCity | null {
  let best: UsCity | null = null, d = Infinity;
  if (lat && lng) for (const u of all.values()) { if (!u.people || !u.lat) continue; const m = miles([u.lat, u.lng], [lat, lng]); if (m < d) { d = m; best = u; } }
  return best;
}

/** For the picker. */
export const allUsCities = () => [...all.values()];
