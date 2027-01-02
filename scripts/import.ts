// Turns scraper output in data/raw/ into data/businesses.json.
//
// Reads every .json / .jsonl file in data/raw/ (gosom/google-maps-scraper format).
// The scrape date comes from the file name ("2026-11-01-tx-austin.jsonl"); otherwise today.
// Steps: normalize -> skip closed / incomplete -> map to service, city, neighborhood -> dedupe by place_id (newest wins)
// -> keep existing URL slugs stable -> write.
import fs from 'node:fs';
import path from 'node:path';
import { serviceForCategory, SERVICES } from '../src/data/services';
import { stateByAbbr, STATES, cityByName, hoodFor, type State, type City } from '../src/lib/places';
import { aliasOf } from '../src/data/city-aliases';
import { parseWeek } from '../src/lib/hours';
import { photosFrom } from '../src/lib/photos';
import { HOOD_RADIUS_MILES } from '../src/config';
import type { Business } from '../src/lib/model';
import { dayOf } from '../src/lib/day';
import type { Home } from '../src/lib/us-cities';

const RAW = 'data/raw', OUT = 'data/businesses.json';
const today = dayOf();

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function readEntries(file: string): any[] {
  const text = fs.readFileSync(file, 'utf8').trim();
  if (!text) return [];
  if (text.startsWith('[')) return JSON.parse(text);
  return text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

function phoneFmt(p: string): string | null {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (d.length !== 10) return null;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

// Drop tracking parameters (utm_*, gclid...) from business websites.
function cleanUrl(u: string): string {
  if (!u) return '';
  try {
    const url = new URL(u);
    for (const k of [...url.searchParams.keys()]) if (/^(utm_|gclid|fbclid|msclkid|y_source)/i.test(k)) url.searchParams.delete(k);
    return url.toString();
  } catch { return ''; }
}

// Suburbs and nearby towns: when a scrape finds businesses in a city of a state we cover that isn't set up yet,
// the city is added automatically (no neighborhoods). Its lists only go live once it has 10 businesses per service,
// usually after you scrape it by name.
const ADD_CITIES = true;
const MIN_NEW_CITY = 5; // a town is only added once the data has this many businesses there
const RESERVED = new Set(['pro', 'about', 'how-we-rank', 'contact', 'sitemap', 'admin', 'badges', 'blog', 'images', 'api', ...SERVICES.map((s) => s.slug)]);
const newCities: string[] = [];
const townCount = new Map<string, number>(); // filled by a first pass over the raw files
function addCity(st: State, name: string): City | null {
  // A neighborhood of a big city we haven't scraped yet ("Astoria" is in Queens): wait for that city instead
  if (aliasOf(st.slug, name)) return null;
  const slug = slugify(name);
  if (!slug || RESERVED.has(slug) || st.cityBy[slug]) return st.cityBy[slug] || null;
  const raw = JSON.parse(fs.readFileSync('data/config/places.json', 'utf8'));
  let rs = raw.states.find((x: any) => x.slug === st.slug);
  if (!rs) { rs = { slug: st.slug, name: st.name, abbr: st.abbr, tz: st.tz, extra: true, cities: [] }; raw.states.push(rs); } // first business in this state
  rs.cities.push({ slug, name, areaCode: '', aliases: [], lat: 0, lng: 0, neighborhoods: [], auto: true });
  fs.writeFileSync('data/config/places.json', JSON.stringify(raw, null, 1) + '\n');
  const city = { slug, name, areaCode: '', aliases: [], lat: 0, lng: 0, neighborhoods: [], hoodBy: {}, state: st } as unknown as City;
  st.cities.push(city); st.cityBy[slug] = city;
  newCities.push(`${name}, ${st.abbr}`);
  return city;
}

// Google "About" details worth showing ("Onsite services", "Online estimates", "Veteran-owned"...)
const ABOUT_GROUPS = /service options|highlights|from the business|offerings|payments|planning|crowd/i;
function featuresFrom(e: any): string[] {
  const out: string[] = [];
  for (const g of Array.isArray(e.about) ? e.about : []) {
    if (!ABOUT_GROUPS.test(String(g?.name || g?.id || ''))) continue;
    for (const o of Array.isArray(g.options) ? g.options : []) {
      if (!o?.enabled || !o.name) continue;
      const name = String(o.name).replace(/^Identifies as /i, '').replace(/^\w/, (c) => c.toUpperCase());
      if (!out.includes(name)) out.push(name);
    }
  }
  return out.slice(0, 10);
}

// Businesses added in the admin from a Google Maps link (scripts/add-business.ts). They always keep a page:
// the service picked in the admin wins, a new town is added for them, and no reviews yet is fine.
const ADDED = new Map<string, { service?: string; serviceArea?: boolean; servesCities?: { city: string; st: string }[]; servesStates?: string[]; home?: Home }>(
  (fs.existsSync('data/added-businesses.json') ? JSON.parse(fs.readFileSync('data/added-businesses.json', 'utf8')) : []).map((x: { id: string; service?: string; serviceArea?: boolean; servesCities?: { city: string; st: string }[]; servesStates?: string[]; home?: Home }) => [x.id, x]));

const skipped: Record<string, number> = {};
const unmapped: Record<string, number> = {};
const skip = (why: string) => { skipped[why] = (skipped[why] || 0) + 1; return null; };

function normalize(e: any, checked: string): Omit<Business, 'slug' | 'firstSeen'> | null {
  const id = e.place_id || e.data_id || e.cid;
  if (!id || !e.title) return skip('missing id or name');
  if (/permanently|closed/i.test(e.status || '') && !/open/i.test(e.status || '')) return skip('closed');
  const cats: string[] = [e.category, ...(e.categories || [])].filter(Boolean);
  const pinned = ADDED.get(id);
  const service = pinned?.service || cats.map(serviceForCategory).find(Boolean);
  if (!service) { const c = e.category || '(none)'; unmapped[c] = (unmapped[c] || 0) + 1; return skip('category not a home service'); }

  // Added by an owner who hides the address on Google: the home city comes from data/added-businesses.json. No street, no ZIP.
  const home = pinned?.home && !e.address && !e.complete_address?.state ? pinned.home : null;
  const ca = home ? { city: home.city, state: home.st } : e.complete_address || {};
  const addr: string = e.address || '';
  const st = stateByAbbr(ca.state) || STATES.find((s) => s.name.toLowerCase() === String(ca.state || '').toLowerCase()) ||
    stateByAbbr((addr.match(/,\s*([A-Z]{2})\s+\d{5}/) || [])[1] || '');
  if (!st) return skip('state not covered');
  const cityName = ca.city || (addr.split(',').slice(-2, -1)[0] || '').trim();
  let city = cityByName(st, cityName);
  if (!city && cityName && ADD_CITIES && (pinned || (townCount.get(st.slug + '|' + cityName.toLowerCase().trim()) || 0) >= MIN_NEW_CITY)) city = addCity(st, (pinned && aliasOf(st.slug, cityName)) || cityName);
  if (!city) return skip('city not covered');
  const zip = String(ca.postal_code || (addr.match(/\b(\d{5})(?:-\d{4})?\b(?!.*\d{5})/) || [])[1] || '').slice(0, 5);
  const lat = home ? home.lat : Number(e.latitude) || 0, lng = home ? home.lng : Number(e.longitude ?? e.longtitude) || 0;
  const phone = phoneFmt(e.phone);
  if (!phone) return skip('no phone');
  const rating = Number(e.review_rating) || 0, reviews = Number(e.review_count) || 0;
  if (!pinned && (!rating || reviews < 1)) return skip('no reviews');
  const hood = home ? null : hoodFor(city, zip, lat, lng, HOOD_RADIUS_MILES);

  return {
    id, name: String(e.title).trim(), service, category: e.category || '', categories: [...new Set(cats)],
    st: st.slug, city: city.slug, hood: hood?.slug || null,
    street: (ca.street || addr.split(',')[0] || '').trim(), zip, lat, lng, phone,
    website: cleanUrl(e.web_site || e.website || ''), rating: Math.round(rating * 10) / 10, reviews,
    hours: parseWeek(e.open_hours), mapsUrl: e.link || '', checked,
    ...(home ? { noAddress: true } : {}),
    ...(photosFrom(e).length ? { gphotos: photosFrom(e) } : {}),
    ...(featuresFrom(e).length ? { features: featuresFrom(e) } : {}),
  };
}

// ---------- run ----------
const files = fs.existsSync(RAW) ? fs.readdirSync(RAW).filter((f) => /\.jsonl?$/.test(f)).sort() : [];
const prev: Business[] = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : [];
const prevBy = new Map(prev.map((b) => [b.id, b]));

// First pass: count businesses per town (unique by place id) so only towns with enough businesses get added
{
  const seen = new Set<string>();
  for (const f of files) for (const e of readEntries(path.join(RAW, f))) {
    const id = e.place_id || e.data_id || e.cid; if (!id || seen.has(id)) continue; seen.add(id);
    const ca = e.complete_address || {};
    const st = stateByAbbr(ca.state) || STATES.find((s) => s.name.toLowerCase() === String(ca.state || '').toLowerCase());
    const name = String(ca.city || '').toLowerCase().trim();
    if (st && name) townCount.set(st.slug + '|' + name, (townCount.get(st.slug + '|' + name) || 0) + 1);
  }
}

const byId = new Map<string, Omit<Business, 'slug' | 'firstSeen'>>();
// A business is removed only when Google itself says it is closed (in its newest scrape), never because a search missed it.
const closedOn = new Map<string, string>();
let total = 0;
for (const f of files) {
  const checked = (f.match(/^(\d{4}-\d{2}-\d{2})/) || [])[1] || today;
  for (const e of readEntries(path.join(RAW, f))) {
    total++;
    const cid = e.place_id || e.data_id || e.cid;
    if (cid && /permanently|closed/i.test(e.status || '') && !/open/i.test(e.status || '') && (closedOn.get(cid) || '') < checked) closedOn.set(cid, checked);
    const b = normalize(e, checked);
    if (!b) continue;
    const old = byId.get(b.id);
    if (!old || old.checked <= b.checked) byId.set(b.id, b);
  }
}

for (const [id, d] of closedOn) { const b = byId.get(id); if (b && b.checked <= d) byId.delete(id); }

// The nightly checker's results (data/checks.json, written by scripts/check.ts): fresher details from each business's
// own Google Maps listing. Applied only when newer than the scrape. A business is removed only after two checks
// at least 5 days apart both saw "permanently closed" (the checker sets gone).
{
  type Check = { d: string; gone?: boolean; title?: string; category?: string; categories?: string[]; phone?: string; website?: string;
    rating?: number; reviews?: number; hours?: unknown; addr?: { d: string; st: string; city: string; street: string; zip: string; lat: number; lng: number }; cats?: { d: string; all: string[] } };
  const checks: Record<string, Check> = fs.existsSync('data/checks.json') ? JSON.parse(fs.readFileSync('data/checks.json', 'utf8')) : {};
  let applied = 0, gone = 0;
  for (const [id, c] of Object.entries(checks)) {
    const b = byId.get(id);
    if (!b || !c.d || c.d < b.checked) continue;
    if (c.gone) { byId.delete(id); gone++; continue; }
    if (c.title) b.name = c.title;
    // A new address or new categories, unless a newer scrape already has them
    if (c.addr && c.addr.d >= b.checked) {
      const a = c.addr, st = STATES.find((s) => s.slug === a.st), city = st && (cityByName(st, a.city) || (ADDED.has(id) ? addCity(st, aliasOf(st.slug, a.city) || a.city) : null));
      if (st && city) delete b.noAddress; // Google shows an address now
      if (st && city) Object.assign(b, { st: st.slug, city: city.slug, street: a.street, zip: a.zip, ...(a.lat && a.lng ? { lat: a.lat, lng: a.lng } : {}), hood: hoodFor(city, a.zip, a.lat, a.lng, HOOD_RADIUS_MILES)?.slug || null });
    }
    if (c.cats && c.cats.d >= b.checked && c.cats.all.length) {
      const kinds = c.cats.all.map(serviceForCategory).filter((x): x is string => !!x), pin = ADDED.get(id)?.service;
      if (kinds.length) Object.assign(b, { category: c.cats.all[0], categories: c.cats.all, service: pin && kinds.includes(pin) ? pin : kinds[0] });
    }
    if (c.phone) b.phone = c.phone;
    if (c.website !== undefined) b.website = cleanUrl(c.website);
    if (c.rating) b.rating = Math.round(c.rating * 10) / 10;
    if (c.reviews) b.reviews = c.reviews;
    if (c.hours) b.hours = parseWeek(c.hours as never) || b.hours;
    b.checked = c.d;
    applied++;
  }
  if (applied || gone) console.log(`Checker: ${applied} businesses refreshed, ${gone} removed (closed for good)`);
}

// Stable slugs: a business keeps its URL forever once it has one.
const used = new Set<string>();
const out: Business[] = [];
const sorted = [...byId.values()].sort((a, b) => (prevBy.has(a.id) ? 0 : 1) - (prevBy.has(b.id) ? 0 : 1) || a.id.localeCompare(b.id));
for (const b of sorted) {
  const p = prevBy.get(b.id);
  let slug = p?.slug;
  if (!slug || used.has(slug)) {
    const st = STATES.find((s) => s.slug === b.st)!;
    // name + city + state, without repeating them when the name already ends with them ("Rooter-Man Plumbing Austin TX")
    const cityS = slugify(st.cityBy[b.city].name), stS = st.abbr.toLowerCase();
    let nameS = slugify(b.name).replace(new RegExp(`(-${stS})$`), '');
    nameS = nameS.replace(new RegExp(`(-${cityS})$`), '');
    const base = `${nameS}-${cityS}-${stS}`;
    slug = base;
    for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  }
  used.add(slug);
  const added = ADDED.get(b.id);
  out.push({ ...b, slug, firstSeen: p?.firstSeen || b.checked, ...(added?.serviceArea ? { serviceArea: true, ...(added.servesCities?.length ? { servesCities: added.servesCities } : {}), ...(added.servesStates?.length ? { servesStates: added.servesStates } : {}) } : {}) });
}
out.sort((a, b) => a.st.localeCompare(b.st) || a.city.localeCompare(b.city) || a.service.localeCompare(b.service) || a.slug.localeCompare(b.slug));
fs.writeFileSync(OUT, JSON.stringify(out));

// Remove auto-added towns that don't (or no longer) have enough businesses, unless they have a published list
{
  const placesJson0 = JSON.parse(fs.readFileSync('data/config/places.json', 'utf8'));
  const pub = Object.keys((fs.existsSync('data/publish-state.json') ? JSON.parse(fs.readFileSync('data/publish-state.json', 'utf8')) : { lists: {} }).lists || {});
  let removed = 0;
  for (const st of placesJson0.states) {
    st.cities = st.cities.filter((c: any) => {
      if (!c.auto) return true;
      const n = out.filter((b) => b.st === st.slug && b.city === c.slug).length;
      const keep = n >= MIN_NEW_CITY || pub.some((k) => k.startsWith(`${st.slug}/${c.slug}/`)) || out.some((b) => b.st === st.slug && b.city === c.slug && ADDED.has(b.id));
      if (!keep) removed++;
      return keep;
    });
  }
  if (removed) {
    fs.writeFileSync('data/config/places.json', JSON.stringify(placesJson0, null, 1) + '\n');
    const keepSet = new Set(placesJson0.states.flatMap((s: any) => s.cities.map((c: any) => s.slug + '/' + c.slug)));
    const before = out.length;
    out.splice(0, out.length, ...out.filter((b) => keepSet.has(b.st + '/' + b.city)));
    fs.writeFileSync(OUT, JSON.stringify(out));
    console.log(`  removed ${removed} small auto-added town(s) and ${before - out.length} business(es) in them`);
  }
}

// New cities start without a center point: fill it in from their businesses (used by "Use my current location").
const PLACES = 'data/config/places.json';
const placesJson = JSON.parse(fs.readFileSync(PLACES, 'utf8'));
let filled = 0;
for (const st of placesJson.states) for (const c of st.cities) {
  if (c.lat && c.lng) continue;
  const pts = out.filter((b) => b.st === st.slug && b.city === c.slug && b.lat && b.lng);
  if (!pts.length) continue;
  c.lat = +(pts.reduce((a, b) => a + b.lat, 0) / pts.length).toFixed(3);
  c.lng = +(pts.reduce((a, b) => a + b.lng, 0) / pts.length).toFixed(3);
  filled++;
}
if (filled) { fs.writeFileSync(PLACES, JSON.stringify(placesJson, null, 1) + '\n'); console.log(`Filled in the center point for ${filled} new city(ies).`); }

console.log(`Read ${total} records from ${files.length} file(s). Kept ${out.length} businesses.`);
for (const [k, v] of Object.entries(skipped)) console.log(`  skipped ${v}: ${k}`);
if (newCities.length) console.log(`  added ${newCities.length} new city(ies): ${newCities.join(', ')}`);
const top = Object.entries(unmapped).sort((a, b) => b[1] - a[1]).slice(0, 15);
if (top.length) {
  console.log('  Categories we could not map (add words to `match` in src/data/services.ts if they belong):');
  for (const [c, n] of top) console.log(`    ${n}  ${c}`);
}
