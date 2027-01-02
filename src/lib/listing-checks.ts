// When does a new business need a person to look first? Only when something doesn't add up. Few or no reviews is fine.
// Used by scripts/add-business.ts for requests from the public form.
import fs from 'node:fs';
import { nameFit } from './maps-link';
import { milesAway } from './us-cities';
import { serveLabel, type ServeArea } from './service-area';
import { blocked, type Override } from './override';
import { serviceForCategory } from '../data/services';

/** Farther than this from every place they say they serve: someone should look. Real businesses on the site are nearly all well within it. */
export const FAR_MILES = 200;
/** Names less alike than this are different businesses ("Joe's Plumbing" and "Joe's Plumbing & Heating" are the same). */
const SAME_NAME = 0.6;
type Known = { id: string; name: string; phone: string };
type Held = { place?: string; phone?: string };
const digits = (p: string) => String(p || '').replace(/\D/g, '').slice(-10);
const json = <T>(f: string, fb: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return fb; } };
export interface World { known: Known[]; overrides: Record<string, Override>; held: Held[] }
/** Every business we have data on, what was blocked in the admin, and blocked requests (out/blocked.json, sent along by the site). */
export const world = (): World => ({ known: json('data/businesses.json', []), overrides: json('data/overrides.json', {}), held: json('out/blocked.json', []) });

/** The reason, in words for the admin (the sender never sees it), or '' when all is well. */
export function doubts(b: { id: string; name: string; phone: string; lat: number; lng: number; area: ServeArea | null }, w: World = world()): string {
  const phone = digits(b.phone);
  if (blocked(w.overrides[b.id]) || w.held.some((x) => x.place === b.id)) return 'This business was blocked before.';
  const offIds = new Set(Object.entries(w.overrides).filter(([, o]) => blocked(o)).map(([id]) => id));
  if (w.held.some((x) => x.phone === phone) || w.known.some((x) => offIds.has(x.id) && digits(x.phone) === phone)) return 'Its phone number belongs to a business that was blocked before.';
  const other = w.known.find((x) => x.id !== b.id && digits(x.phone) === phone && nameFit(x.name, b.name) < SAME_NAME);
  if (other) return `Same phone number as “${other.name}”.`;
  const mi = b.area ? milesAway(b.area, b.lat, b.lng) : 0;
  if (b.area && mi > FAR_MILES) return `Google shows it about ${Math.round(mi / 10) * 10} miles from where they say they work (${serveLabel(b.area).replace(/^Serving /, '')}).`;
  return '';
}

export interface Option { name: string; place: string; rating: number; reviews: number; link: string }
/** The businesses an unclear link could mean, best known first. Only ones we could list. */
export function optionsFrom(rows: Record<string, any>[]): Option[] {
  const seen = new Set<string>();
  return rows.filter((r) => r.place_id && r.title && /^https:\/\/www\.google\.com\/maps\/place\//.test(r.link || '') && !seen.has(r.place_id) && !!seen.add(r.place_id) &&
    [r.category, ...(r.categories || [])].filter(Boolean).some((c: string) => serviceForCategory(c)))
    .map((r) => ({ name: String(r.title).trim().slice(0, 120), place: String(r.complete_address?.city ? `${r.complete_address.city}${r.complete_address.state ? ', ' + r.complete_address.state : ''}` : r.category || '').slice(0, 80),
      rating: Math.round((Number(r.review_rating) || 0) * 10) / 10, reviews: Number(r.review_count) || 0, link: String(r.link).slice(0, 1500) }))
    .sort((a, b) => b.reviews - a.reviews).slice(0, 6);
}
