// The site model: ranks businesses into Top 10 lists and decides what is live.
// Used by the Astro pages and by the scripts (publish, report), so both always agree.
import fs from 'node:fs';
import path from 'node:path';
import { SAMPLE_DATA, GOOGLE_PHOTOS, PHOTO_BASE, HOODS_LIVE, HOOD_RADIUS_MILES, RULES } from '../config';
import { SERVICES, SERVICE, SPECIALTIES, serviceForCategory, specialtiesFor, specialtyOnly, type Service, type Specialty } from '../data/services';
import { STATES, STATE, miles, hoodFor, type State, type City, type Hood } from './places';
import { is247, opensWeekend, type Week } from './hours';
import type { Override } from './override';
import type { ServeCity } from './service-area';
import './us-cities'; // right spelling for served cities that have no page here
export type { Override } from './override';
export type { ServeCity } from './service-area';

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
  features?: string[]; // Google "About" details that are switched on: "Onsite services", "Veteran-owned"...
  gphotos?: string[]; // Stored photo URLs (R2, base without the size; gsize() adds it), owner photos first, max 5 (scripts/photos.ts)
  gw?: number[]; // original width of each stored photo, when recorded (photos stored before Dec 2026 have none)
  serviceArea?: boolean; // goes to customers: public pages show city and state only. Full street, ZIP and map point stay stored.
  servesCities?: ServeCity[]; // cities they serve, as { city, st } slugs
  servesText?: string; // own wording for the service area (data/overrides.json)
  servesStates?: string[]; // whole states they serve, as state slugs
  noAddress?: boolean; // Google shows no address: the city is what the owner told us, so it gets its own page but never ranks
}

/** True when this listing must not show a street address, ZIP, map pin or directions. */
export const servesArea = (b: { serviceArea?: boolean }) => b.serviceArea === true;

/** The whole local market, not only the Top 10 (city lists): medians and shares in %. */
export interface Market { all: Business[]; rating: number; reviews: number; top: number; h24: number; weekend: number }

export interface List {
  market?: Market;
  key: string; // "tx/austin/plumbers", "tx/austin/zilker/plumbers" or "tx/austin/plumbers/24-hour"
  kind: 'city' | 'hood' | 'h24' | 'spec';
  spec?: Specialty; // for kind 'spec'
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

// ---------- accuracy checks ----------
/** The business's main Google category must be the trade itself (no storage units as movers, no supply stores as electricians). */
export const rightType = (b: { service: string; category: string }) => serviceForCategory(b.category) === b.service;
/** Close enough to the city it is listed in (businesses without a map point are kept). */
export const nearCity = (b: { lat: number; lng: number }, city: City) =>
  !b.lat || !b.lng || !city.lat || !city.lng || miles([b.lat, b.lng], [city.lat, city.lng]) <= RULES.maxMiles;
const GENERIC_SITES = /(^|\.)(facebook|instagram|google|business\.site|yelp|linktr\.ee|wixsite|square\.site|godaddysites|nextdoor|angi|homeadvisor|thumbtack|bbb|yellowpages|sites\.google)\b/;
const STOP = new Set(['llc', 'inc', 'co', 'company', 'corp', 'corporation', 'ltd', 'the', 'and', ...STATES.map((x) => x.abbr.toLowerCase())]);
/** Keys that identify the same business across locations: phone, website, brand name (without "of Dallas", "- North" ...). */
function sameKeys(b: Business, city: City): string[] {
  const keys = ['p:' + b.phone.replace(/\D/g, '')];
  try { const h = new URL(b.website).hostname.replace(/^www\./, ''); if (h && !GENERIC_SITES.test(h)) keys.push('w:' + h); } catch { /* no website */ }
  const cityWords = new Set(city.name.toLowerCase().split(/\s+/));
  const brand = b.name.toLowerCase().split(/\s[-\u2013|]\s|\s\(|,|\sof\s/)[0].replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/).filter((w) => w && !STOP.has(w) && !cityWords.has(w)).join(' ');
  if (brand.length >= 5) keys.push('n:' + brand);
  return keys;
}
/** One spot per business: drop later entries that share a phone, website or brand with a better-ranked one. */
function oneEach(sorted: Business[], city: City): Business[] {
  const seen = new Set<string>(), out: Business[] = [];
  for (const b of sorted) { const k = sameKeys(b, city); if (k.some((x) => seen.has(x))) continue; k.forEach((x) => seen.add(x)); out.push(b); }
  return out;
}
export const median = (v: number[]) => { const a = [...v].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
function marketOf(all: Business[]): Market | undefined {
  const timed = all.filter((b) => b.hours); // shares of opening hours count only businesses that list hours
  if (all.length < 20 || timed.length < 10) return undefined;
  const pct = (n: number, of: number) => (100 * n) / of;
  return { all, rating: median(all.map((b) => b.rating)), reviews: median(all.map((b) => b.reviews)), top: pct(all.filter((b) => b.rating >= 4.8).length, all.length),
    h24: pct(timed.filter((b) => is247(b.hours)).length, timed.length), weekend: pct(timed.filter((b) => opensWeekend(b.hours)).length, timed.length) };
}
/** Candidates (after the checks) -> the Top 10 (only businesses with enough reviews). */
function top10(sorted: Business[], city: City) {
  const all = oneEach(sorted, city);
  return { all, found: all.length, items: all.filter((b) => b.reviews >= RULES.minReviews).slice(0, 10),
    merged: sorted.length - all.length, few: all.filter((b) => b.reviews < RULES.minReviews).length };
}
/** All 10 on the list are strong (quality exception for 30-39 candidates). */
const strong = (items: Business[]) => items.length >= 10 && items.every((b) => b.rating >= RULES.strongRating && b.reviews >= RULES.strongReviews);
/** Minimum candidates for a list to go live. */
export function minFor(l: { kind: List['kind']; city: City }): number {
  if (l.kind === 'hood') return RULES.hood;
  if (l.kind === 'spec') return RULES.spec;
  if (l.kind === 'h24') return RULES.h24;
  return l.city.tier === 'small' ? RULES.smallCity : RULES.bigCity;
}

const ROOT = process.cwd();
const readJson = <T>(p: string, fallback: T): T => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T; } catch { return fallback; }
};

export type RankHistory = Record<string, { d: string; ids: string[] }[]>;

const GOOGLE_CATEGORY: Record<string, string> = { plumbers: 'Plumber', electricians: 'Electrician', hvac: 'HVAC contractor', roofers: 'Roofing contractor', landscapers: 'Landscaper',
  'house-cleaners': 'House cleaning service', painters: 'Painter', 'pest-control': 'Pest control service', 'garage-doors': 'Garage door supplier', movers: 'Moving company' };
/** The business as the site shows it. Its page address (slug) never changes, so links keep working. */
export function applyOverride(b: Business, o: Override): Business {
  const out = { ...b };
  for (const k of ['name', 'phone', 'website', 'street', 'zip', 'hours', 'description', 'photo', 'servesText'] as const) if (o[k] !== undefined) (out as Record<string, unknown>)[k] = o[k];
  if (b.id.startsWith('manual-')) { if (o.rating) out.rating = o.rating; if (o.reviews) out.reviews = o.reviews; }
  if (o.service && SERVICE[o.service] && o.service !== b.service) {
    out.service = o.service;
    out.category = b.categories.find((c) => serviceForCategory(c) === o.service) || GOOGLE_CATEGORY[o.service];
    out.categories = [out.category, ...b.categories.filter((c) => c !== out.category)];
  }
  const [s, c] = (o.place || '').split('/'), city = STATE[s]?.cityBy[c];
  if (city && (s !== b.st || c !== b.city)) Object.assign(out, { st: s, city: c, lat: 0, lng: 0 }); // the old map point no longer fits
  if (city || o.zip !== undefined) out.hood = hoodFor(STATE[out.st].cityBy[out.city], out.zip, out.lat, out.lng, HOOD_RADIUS_MILES)?.slug || null;
  if (o.serviceArea === true) out.serviceArea = true;
  else if (o.serviceArea === false) { delete out.serviceArea; delete out.servesCities; delete out.servesStates; }
  if (o.servesCities) out.servesCities = o.servesCities;
  if (o.servesStates) out.servesStates = o.servesStates;
  return out;
}
export interface PublishState { lists: Record<string, string> }

function build() {
  const raw = readJson<Business[]>('data/businesses.json', []);
  // Businesses added by hand in the admin join like scraped ones (rating and reviews as entered from Google)
  const SV = GOOGLE_CATEGORY;
  for (const x of readJson<{ id: string; name: string; service: string; st: string; city: string; street: string; zip: string; phone: string; website?: string; rating: number; reviews: number; mapsUrl?: string; added: string; serviceArea?: boolean; servesCities?: ServeCity[]; servesStates?: string[] }[]>('data/manual-businesses.json', [])) {
    if (raw.some((r) => r.id === x.id)) continue;
    raw.push({ id: x.id, slug: x.id.replace(/^manual-/, ''), name: x.name, service: x.service, category: SV[x.service] || '', categories: [SV[x.service] || ''],
      st: x.st, city: x.city, hood: null, street: x.street, zip: x.zip, lat: 0, lng: 0, phone: x.phone, website: x.website || '',
      rating: x.rating, reviews: x.reviews, hours: null, mapsUrl: x.mapsUrl || '', checked: x.added, firstSeen: x.added,
      ...(x.serviceArea ? { serviceArea: true, servesCities: x.servesCities, servesStates: x.servesStates } : {}) });
  }
  const overrides = readJson<Record<string, Override>>('data/overrides.json', {});
  const publish = readJson<PublishState>('data/publish-state.json', { lists: {} });
  const rankHistory = readJson<RankHistory>('data/rank-history.json', {}); // from scripts/rank-history.ts
  const photos = readJson<Record<string, { v: string; n: number; w?: number[] }>>('data/photos.json', {}); // from scripts/photos.ts

  // Added in the admin from a Google Maps link (data/added-businesses.json): always get a page, ranked or not
  const addedRows = readJson<{ id: string; added: string; serviceArea?: boolean; servesCities?: ServeCity[]; servesStates?: string[] }[]>('data/added-businesses.json', []);
  const added = new Map(addedRows.map((x) => [x.id, x.added || '']));
  const addedBy = new Map(addedRows.map((x) => [x.id, x]));
  const addedArea = new Set(addedRows.filter((x) => x.serviceArea).map((x) => x.id));
  const addedPages: Business[] = [];
  const businesses: Business[] = [];
  const quality = { checked: 0, wrongType: 0, far: 0, merged: 0, few: 0 };
  for (const b0 of raw) {
    const o = overrides[b0.id];
    if (o?.hide) continue;
    if (!STATE[b0.st]?.cityBy[b0.city]) continue;
    const b = applyOverride(b0, o || {});
    // Owner or admin marked it as a service-area business. An admin "show the address" override wins.
    if (o?.serviceArea === undefined && addedArea.has(b.id)) {
      const a = addedBy.get(b.id);
      b.serviceArea = true;
      // Cities picked in the admin win over the ones the owner sent
      if (!o?.servesCities && a?.servesCities?.length) b.servesCities = a.servesCities;
      if (!o?.servesStates && a?.servesStates?.length) b.servesStates = a.servesStates;
    }
    if (b.noAddress) b.serviceArea = true; // there is no street to show
    if (b.serviceArea && !b.servesCities?.length && !b.servesStates?.length) b.servesCities = [{ city: b.city, st: b.st }];
    // Photos: only the ones stored in R2 (Google's own photo links stop working soon after a scrape)
    const ph = photos[b.id];
    if (o?.noPhotos || !GOOGLE_PHOTOS || !ph?.n) { delete b.gphotos; delete b.gw; }
    else {
      b.gphotos = Array.from({ length: ph.n }, (_, i) => `${PHOTO_BASE}/p/${b.id}/${ph.v}/${i + 1}`);
      if (ph.w?.length === ph.n) b.gw = ph.w; else delete b.gw;
    }
    if (!STATE[b.st]?.cityBy[b.city] || !SERVICE[b.service]) continue;
    if (added.has(b.id) || o?.service || o?.place) addedPages.push(b); // moved by hand: it keeps its page, ranked or not
    if (b.noAddress) continue; // the city isn't confirmed by Google, so it can't compete for a Top 10
    quality.checked++;
    if (!rightType(b)) { quality.wrongType++; continue; }
    if (!nearCity(b, STATE[b.st].cityBy[b.city])) { quality.far++; continue; }
    if (!b.reviews) continue; // a business with no reviews yet can't be ranked (added ones still get their page)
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
  // Neighborhood lists use every business of the trade in the state within RULES.hoodMiles (pros travel to customers)
  const byTrade = new Map<string, Business[]>();
  for (const b of businesses) if (b.lat && b.lng) { const k = b.st + '|' + b.service; let g = byTrade.get(k); if (!g) byTrade.set(k, (g = [])); g.push(b); }
  const nearHood = (st: State, svc: Service, h: Hood) => {
    const near: [Business, number][] = [];
    for (const b of byTrade.get(st.slug + '|' + svc.slug) || []) { const mi = miles([b.lat, b.lng], [h.lat, h.lng]); if (mi <= RULES.hoodMiles) near.push([b, rankScore(b) + RULES.hoodNearBonus * (RULES.hoodMiles - mi)]); }
    return near.sort((x, y) => y[1] - x[1] || y[0].reviews - x[0].reviews).map((x) => x[0]);
  };
  for (const st of STATES) for (const city of st.cities) {
    const areas: (Hood | null)[] = [null, ...(city.tier ? city.neighborhoods : [])];
    for (const svc of SERVICES) for (const hood of areas) {
      const key = hood ? `${st.slug}/${city.slug}/${hood.slug}/${svc.slug}` : `${st.slug}/${city.slug}/${svc.slug}`;
      // Specialty-only businesses (e.g. duct cleaners) stay off the main Top 10s
      const { all, found, items, merged, few } = top10((hood ? nearHood(st, svc, hood) : (groups.get(key) || []).sort(byScore)).filter((b) => !specialtyOnly(b.category)), city);
      if (!hood && city.tier) { quality.merged += merged; quality.few += few; }
      const checked = items.reduce((m, b) => (b.checked < m ? b.checked : m), items[0]?.checked || '');
      lists.push({ ...(hood ? {} : { market: marketOf(all) }), key, kind: hood ? 'hood' : 'city', svc, state: st, city, hood, found, items, checked,
        published: SAMPLE_DATA ? checked || null : publish.lists[key] || null });
    }
  }
  // Specialty lists: businesses of a service that list a matching Google category (drain cleaning, AC repair...)
  for (const st of STATES) for (const city of st.cities) for (const svc of SERVICES) for (const sp of SPECIALTIES[svc.slug] || []) {
    const key = `${st.slug}/${city.slug}/${svc.slug}/${sp.slug}`;
    const { found, items } = top10((groups.get(`${st.slug}/${city.slug}/${svc.slug}`) || []).filter((b) => specialtiesFor(b.service, b.categories).includes(sp)).sort(byScore), city);
    const checked = items.reduce((m, b) => (b.checked < m ? b.checked : m), items[0]?.checked || '');
    lists.push({ key, kind: 'spec', spec: sp, svc, state: st, city, hood: null, found, items, checked,
      published: SAMPLE_DATA ? checked || null : publish.lists[key] || null });
  }
  const listBy = Object.fromEntries(lists.map((l) => [l.key, l]));
  const listBy0 = listBy;
  // Can go live: a deep-scraped city (has a tier), 10 on the list, enough candidates (or the quality exception for city lists).
  const allowed = (l: List) => !!l.city.tier && l.items.length >= 10 && (l.kind !== 'hood' || HOODS_LIVE);
  // A neighborhood list must also be its own list: enough businesses that aren't on the city's Top 10
  const ownList = (l: List) => {
    if (l.kind !== 'hood' && l.kind !== 'spec') return true;
    const city = new Set((listBy0[`${l.state.slug}/${l.city.slug}/${l.svc.slug}`]?.items || []).map((b) => b.id));
    return l.items.filter((b) => !city.has(b.id)).length >= (l.kind === 'hood' ? RULES.hoodDifferent : RULES.specDifferent);
  };
  const eligible = (l: List) => allowed(l) && ownList(l) && (l.found >= minFor(l) || (l.kind === 'city' && l.found >= RULES.strongMin && strong(l.items)));
  // Once live, a list stays live while it keeps the floor, so pages don't come and go.
  const stays = (l: List) => allowed(l) && l.found >= RULES.floor;
  const live0 = lists.filter((l) => l.published && (SAMPLE_DATA ? l.items.length >= 10 : stays(l)));
  const live0Keys = new Set(live0.map((l) => l.key));
  // A specialty list only shows while its city list is live
  const live = live0.filter((l) => l.kind !== 'spec' || live0Keys.has(`${l.state.slug}/${l.city.slug}/${l.svc.slug}`));

  // Business pages: only businesses on at least one live list. One URL each.
  const ranksBy = new Map<string, { list: List; rank: number }[]>();
  for (const l of live) l.items.forEach((b, i) => {
    let r = ranksBy.get(b.id); if (!r) ranksBy.set(b.id, (r = []));
    r.push({ list: l, rank: i + 1 });
  });
  const ord0 = { city: 0, h24: 1, spec: 2, hood: 3 } as const; // city rank first: it matters most
  for (const r of ranksBy.values()) r.sort((a, b) => ord0[a.list.kind] - ord0[b.list.kind] || a.rank - b.rank);
  const pros = businesses.filter((b) => ranksBy.has(b.id));

  const liveSet = new Set(live.map((l) => l.key));

  // 24-hour lists: the best businesses open 24/7 in a city, for emergency services.
  // h24All = every one that qualifies (10 open 24/7, RULES.h24 compared). Only published ones are live (publish-state),
  // so the weekly check never adds new pages; new ones are published with a new city (scripts/publish.ts --city).
  // A published one stays while it still has 10 businesses open 24/7.
  const h24All: List[] = [], h24: List[] = [];
  for (const l of live) {
    if (l.kind !== 'city' || !l.svc.emerg) continue;
    const { found, items } = top10((groups.get(l.key) || []).filter((b) => is247(b.hours) && !specialtyOnly(b.category)).sort(byScore), l.city);
    if (items.length < 10) continue;
    const h = { ...l, key: l.key + '/24-hour', kind: 'h24' as const, found, items, checked: items.reduce((m, b) => (b.checked < m ? b.checked : m), items[0].checked) };
    if (found >= RULES.h24) h24All.push(h);
    if (SAMPLE_DATA ? found >= RULES.h24 : !!publish.lists[h.key]) h24.push(h);
  }
  for (const l of h24) listBy[l.key] = l;
  // Businesses on a 24-hour list also get a page (and that rank shows under "Where it ranks")
  const order = ord0;
  for (const l of h24) l.items.forEach((b, i) => {
    let r = ranksBy.get(b.id); if (!r) ranksBy.set(b.id, (r = []));
    r.push({ list: l, rank: i + 1 });
    r.sort((a, c) => order[a.list.kind] - order[c.list.kind] || a.rank - c.rank);
  });
  const pros2 = businesses.filter((b) => ranksBy.has(b.id));
  const onSite = new Set(pros2.map((b) => b.id));
  for (const b of addedPages) if (!onSite.has(b.id)) pros2.push(b);
  return { businesses, lists, listBy, live, liveSet, eligible, stays, ranksBy, pros: pros2, added, publish, h24, h24All, rankHistory, quality };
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

// ---------- "changed" dates for sitemaps and dateModified ----------
// Only real changes move these dates, so search engines spend their visits on pages that actually changed:
// a list changes when it goes live, when its top 10 (or their order) changes, or when one of its businesses gets a new
// name, phone, hours, website or category. New ratings and review counts alone don't count.
let DETAIL: Record<string, { chg?: string }> | null = null; // from data/checks.json
let BY_HAND: Record<string, Override> | null = null;
/** When this business's details (name, phone, hours, address, website, service) last changed, on Google or by hand in the admin. */
export const detailChanged = (b: { id: string }) => latest([(DETAIL ??= readJson<Record<string, { chg?: string }>>('data/checks.json', {}))[b.id]?.chg || '',
  (BY_HAND ??= readJson<Record<string, Override>>('data/overrides.json', {}))[b.id]?.at || '']);
/** When the list went live or its top 10 last changed. */
export function rankChanged(l: List): string {
  const snaps = model().rankHistory[l.key] || [];
  return latest([l.published || '', snaps.length ? snaps[snaps.length - 1].d : '']);
}
/** Last real change on a list page. */
export const listChanged = (l: List) => latest([rankChanged(l), ...l.items.map(detailChanged)]);
/** When this business's own rank on a list last changed (or the list went live). Others swapping places doesn't count. */
function ownRankChanged(l: List, id: string): string {
  const snaps = model().rankHistory[l.key] || [];
  for (let i = snaps.length - 1; i > 0; i--) if (snaps[i].ids.indexOf(id) !== snaps[i - 1].ids.indexOf(id)) return latest([l.published || '', snaps[i].d]);
  return latest([l.published || '', snaps.length && snaps[0].ids.includes(id) ? snaps[0].d : '']);
}
/** Last real change on a business page: its details, its rank on one of its lists, or the day it was added in the admin. */
export const proChanged = (b: Business) => latest([detailChanged(b), model().added.get(b.id) || '', ...(model().ranksBy.get(b.id) || []).map((r) => ownRankChanged(r.list, b.id))]);

// ---------- 24-hour lists ----------
export const h24List = (city: City, svc: Service) => model().h24.find((l) => l.city === city && l.svc === svc) || null;

// ---------- rank history ("New", "↑2", "#1 since Oct 2026") ----------
const DAY = 86400000;
/** Compare a list with how it looked about a month ago. Empty until there is a month of history. */
export function rankChanges(l: List): Map<string, { label: string; cls: string }> {
  const out = new Map<string, { label: string; cls: string }>();
  const snaps = model().rankHistory[l.key] || [];
  if (!snaps.length || !l.checked) return out;
  const now = Date.parse(l.checked);
  const base = [...snaps].reverse().find((s) => Date.parse(s.d) <= now - 28 * DAY);
  if (base) {
    l.items.forEach((b, i) => {
      const before = base.ids.indexOf(b.id);
      if (before < 0) out.set(b.id, { label: 'New this month', cls: 'tag-new' });
      else if (before > i) out.set(b.id, { label: `\u2191 ${before - i} this month`, cls: 'tag-up' });
    });
  }
  // How long the current #1 has held the top spot (only shown after 30+ days)
  const top = l.items[0]?.id;
  if (top) {
    let since = '';
    for (let i = snaps.length - 1; i >= 0 && snaps[i].ids[0] === top; i--) since = snaps[i].d;
    if (since && now - Date.parse(since) >= 30 * DAY) {
      const [y, m] = since.split('-').map(Number);
      out.set(top, { label: `#1 since ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m - 1]} ${y}`, cls: 'tag-crown' });
    }
  }
  return out;
}

// ---------- specialty lists ----------
export const liveSpecs = (city: City, svc?: Service) =>
  model().live.filter((l) => l.kind === 'spec' && l.city === city && (!svc || l.svc === svc));
