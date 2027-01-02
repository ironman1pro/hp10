// The home city of a business that hides its address on Google, from the ZIP code its owner gives.
// Only the city is kept (with the middle of the city as its map point). The ZIP itself is never stored in the repo or shown.
import { createRequire } from 'node:module';
import { stateByAbbr, miles } from '../src/lib/places';

type Zip = { zip: string; latitude: number; longitude: number; city: string; state: string };
const zips = createRequire(import.meta.url)('zipcodes') as { lookup(z: string): Zip | undefined; lookupByName(city: string, state: string): Zip[] };
export interface Home { city: string; st: string; lat: number; lng: number }
/** A ZIP further than this from Google's map point is a mistake. Wide, because Google puts the point in the middle of the area served. */
export const MAX_MILES = 250;

export function homeFrom(zip: string): Home | null {
  const z = /^\d{5}$/.test(zip) ? zips.lookup(zip) : undefined, st = z && stateByAbbr(z.state);
  if (!z || !st) return null;
  const all = zips.lookupByName(z.city, z.state).filter((x) => x.latitude && x.longitude), pts = all.length ? all : [z];
  const mid = (k: 'latitude' | 'longitude') => +(pts.reduce((a, x) => a + x[k], 0) / pts.length).toFixed(3);
  return { city: z.city, st: st.slug, lat: mid('latitude'), lng: mid('longitude') };
}
export const tooFar = (h: Home, lat: number, lng: number) => !!lat && !!lng && miles([h.lat, h.lng], [lat, lng]) > MAX_MILES;
