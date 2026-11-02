// The site model: ranks businesses into Top 10 lists and decides what is live.
// Used by the Astro pages and by the scripts (publish, report), so both always agree.
import fs from 'node:fs';
import path from 'node:path';
import { SAMPLE_DATA, GOOGLE_PHOTOS } from '../config';
import { SERVICES, SERVICE, serviceForCategory, type Service } from '../data/services';
import { STATES, STATE, type State, type City, type Hood } from './places';
import type { Week } from './hours';

export interface Business {
  id: string; // Google place_id
  slug: string;
  name: string;
  service: string;
  category: string;
  categories: string[];
  st: string;
  city: string;
  hood: string | null;
  street: string;
  zip: string;
  lat: number;
  lng: number;
  phone: string;
  website: string;
  rating: number;
  reviews: number;
  hours: Week | null;
  mapsUrl: string;
  checked: string; // YYYY-MM-DD, last scrape
  firstSeen: string;
  description?: string; // only from overrides (our own words)
  photo?: string; // only from overrides (the business's own photo)
  gphotos?: string[]; // Google Maps photo links (base URL, size added when shown), owner photos first, max 5
}

export interface List {
  key: string; // "tx/austin/plumbers" or "tx/austin/zilker/plumbers"
  kind: 'city' | 'hood';
  svc: Service;
  state: State;
  city: City;
  hood: Hood | null;
  found: number; // how many businesses qualify
  items: Business[]; // top 10
  checked: string; // oldest last-checked date among the 10
  published: string | null;
}

export const score = (b: { rating: number; reviews: number }) => (b.rating * b.reviews + 4.3 * 60) / (b.reviews + 60);

/** Specialist rule: each other trade a business lists on Google (another of our 10 services) lowers its score a little. */
export const TRADE_PENALTY = 0.03, TRADE_PENALTY_MAX = 0.09;
/** Other services this business also offers, from its Google categories (e.g. a plumber that also lists HVAC). */
export const otherTrades = (b: { service: string; categories: string[] }) =>
  [...new Set(b.categories.map(serviceForCategory).filter((s): s is string => !!s && s !== b.service))];
export const tradePenalty = (b: { service: string; categories: string[] }) => Math.min(TRADE_PENALTY_MAX, TRADE_PENALTY * otherTrades(b).length);
/** The score lists are ranked by. */
export const rankScore = (b: Business) => score(b) - tradePenalty(b);
const byScore = (a: Business, b: Business) => rankScore(b) - rankScore(a) || b.reviews - a.reviews || a.name.localeCompare(b.name);

const ROOT = process.cwd();
const readJson = <T>(p: string, fallback: T): T => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T; } catch { return fallback; }
};

export interface Override { hide?: boolean; phone?: string; description?: string; photo?: string; noPhotos?: boolean }
export interface PublishState { lists: Record<string, string> }

function build() {
  const raw = readJson<Business[]>('data/businesses.json', []);
  const overrides = readJson<Record<string, Override>>('data/overrides.json', {});
  const publish = readJson<PublishState>('data/publish-state.json', { lists: {} });
  const broken = new Set(readJson<string[]>('data/broken-photos.json', [])); // from scripts/check-photos.ts

  const businesses: Business[] = [];
  for (const b0 of raw) {
    const o = overrides[b0.id];
    if (o?.hide) continue;
    const b = { ...b0 };
    if (o?.phone) b.phone = o.phone;
    if (o?.description) b.description = o.description;
    if (o?.photo) b.photo = o.photo;
    if (b.gphotos) b.gphotos = b.gphotos.filter((u) => !broken.has(u));
    if (o?.noPhotos || !GOOGLE_PHOTOS || !b.gphotos?.length) delete b.gphotos;
    if (!STATE[b.st]?.cityBy[b.city] || !SERVICE[b.service]) continue;
    businesses.push(b);
  }

  // Group into candidate lists
  const groups = new Map<string, Business[]>();
  const add = (k: string, b: Business) => { let g = groups.get(k); if (!g) groups.set(k, (g = [])); g.push(b); };
  for (const b of businesses) {
    add(`${b.st}/${b.city}/${b.service}`, b);
    if (b.hood && STATE[b.st].cityBy[b.city].hoodBy[b.hood]) add(`${b.st}/${b.city}/${b.hood}/${b.service}`, b);
  }

  const lists: List[] = [];
  for (const st of STATES) for (const city of st.cities) {
    const areas: (Hood | null)[] = [null, ...city.neighborhoods];
    for (const svc of SERVICES) for (const hood of areas) {
      const key = hood ? `${st.slug}/${city.slug}/${hood.slug}/${svc.slug}` : `${st.slug}/${city.slug}/${svc.slug}`;
      const all = (groups.get(key) || []).sort(byScore);
      const items = all.slice(0, 10);
      const checked = items.reduce((m, b) => (b.checked < m ? b.checked : m), items[0]?.checked || '');
      lists.push({ key, kind: hood ? 'hood' : 'city', svc, state: st, city, hood, found: all.length, items, checked,
        published: SAMPLE_DATA ? checked || null : publish.lists[key] || null });
    }
  }
  const listBy = Object.fromEntries(lists.map((l) => [l.key, l]));
  const eligible = (l: List) => l.items.length >= 10;
  const live = lists.filter((l) => eligible(l) && l.published);

  // Business pages: only businesses on at least one live list. One URL each.
  const ranksBy = new Map<string, { list: List; rank: number }[]>();
  for (const l of live) l.items.forEach((b, i) => {
    let r = ranksBy.get(b.id); if (!r) ranksBy.set(b.id, (r = []));
    r.push({ list: l, rank: i + 1 });
  });
  for (const r of ranksBy.values()) r.sort((a, b) => (a.list.kind === 'hood' ? 0 : 1) - (b.list.kind === 'hood' ? 0 : 1));
  const pros = businesses.filter((b) => ranksBy.has(b.id));

  const liveSet = new Set(live.map((l) => l.key));
  return { businesses, lists, listBy, live, liveSet, eligible, ranksBy, pros, publish };
}

let M: ReturnType<typeof build> | null = null;
export const model = () => (M ??= build());

// ---------- what is live ----------
export const liveList = (key: string) => (model().liveSet.has(key) ? model().listBy[key] : null);
export const cityList = (st: State, city: City, svc: Service) => liveList(`${st.slug}/${city.slug}/${svc.slug}`);
export const hoodList = (st: State, city: City, hood: Hood, svc: Service) => liveList(`${st.slug}/${city.slug}/${hood.slug}/${svc.slug}`);

export const liveCities = (st: State) => st.cities.filter((c) => SERVICES.some((s) => cityList(st, c, s)));
export const liveStates = () => STATES.filter((s) => liveCities(s).length);
export const liveServicesInCity = (city: City) => SERVICES.filter((s) => cityList(city.state, city, s));
export const liveHoods = (city: City, svc?: Service) =>
  city.neighborhoods.filter((h) => (svc ? [svc] : SERVICES).some((s) => hoodList(city.state, city, h, s)));
export const liveServicesInHood = (h: Hood) => SERVICES.filter((s) => hoodList(h.city.state, h.city, h, s));
export const liveCitiesForService = (st: State, svc: Service) => st.cities.filter((c) => cityList(st, c, svc));
export const liveServices = () => SERVICES.filter((s) => STATES.some((st) => liveCitiesForService(st, s).length));

export const latest = (dates: string[]) => dates.filter(Boolean).sort().pop() || '';
