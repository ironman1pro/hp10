// The nightly checker: looks up businesses on the site on their own Google Maps listing and keeps their details fresh.
//   npx tsx scripts/check.ts pick [--count N]   -> queries.txt + out/asked.json (the slice due tonight, oldest check first)
//   npx tsx scripts/check.ts apply              -> reads out/results.json, updates data/checks.json (import applies it)
//
// Safety rules (a check can only change a business when it clearly found that exact business):
// - Only results whose Google place ID matches the business are used. Anything else counts as a failed check.
// - A failed or odd check (no rating, reviews dropping by half, no phone...) changes nothing for that business.
// - Businesses that couldn't be reached (after the retries in the workflow) keep their data and go first next week.
// - If "closed" shows up on more than 2%, it's a Google glitch, not closures: closures are ignored that week.
// - "Permanently closed" must be seen twice, at least 5 days apart, before a business is removed.
//   "Temporarily closed" never removes anyone.
// - The weekly run follows a new street or ZIP in the same city. A new city or a new service moves a business to other lists, so that only
//   happens when its owner asks for an update (SCAN=1, from scripts/listing-requests.ts). It then keeps its page and link, on a list or not.
// - Details set by hand in the admin (data/overrides.json) always win. They are never reported as updated.
import fs from 'node:fs';
import { model } from '../src/lib/model';
import { parseWeek } from '../src/lib/hours';
import { CHECK_DAYS } from '../src/config';
import { PUBLIC_REPO } from './usage.mjs';
import { dayOf } from '../src/lib/day';
import { STATES, stateByAbbr, cityByName } from '../src/lib/places';
import { serviceForCategory } from '../src/data/services';
import type { Business, Override } from '../src/lib/model';

const FILE = 'data/checks.json';
const today = dayOf();
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
type Check = { d: string; chg?: string; gone?: boolean; closedSeen?: string; miss?: number; title?: string; category?: string; categories?: string[];
  phone?: string; website?: string; rating?: number; reviews?: number; hours?: unknown;
  addr?: { d: string; st: string; city: string; street: string; zip: string; lat: number; lng: number }; cats?: { d: string; all: string[] } };
const SCAN = process.env.SCAN === '1';
const checks: Record<string, Check> = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const out = (k: string, v: string | number) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

const m = model();
// Businesses on the site that Google knows by place ID (hand-added ones are skipped)
const pros = m.pros.filter((b) => b.id.startsWith('ChIJ') && b.mapsUrl);
const lastCheck = (id: string, scraped: string) => (checks[id]?.d && checks[id].d > scraped ? checks[id].d : scraped);

if (process.argv[2] === 'pick') {
  // Normally every business (1/CHECK_DAYS.length of them, with one run a week). If that would run out of this month's
  // free GitHub minutes, check fewer (spread what's left over the remaining runs), so the checker never hits the limit.
  const used = (JSON.parse(fs.existsSync('data/usage.json') ? fs.readFileSync('data/usage.json', 'utf8') : '{}') as Record<string, number>)[today.slice(0, 7)] || 0;
  const d = new Date(), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  let runsLeft = 0;
  for (let day = d.getUTCDate(); day <= last; day++) if (CHECK_DAYS.includes(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day)).getUTCDay())) runsLeft++;
  const perRun = (1900 - used) / Math.max(1, runsLeft) - 4; // minus ~4 for overhead
  const affordable = PUBLIC_REPO ? Infinity : Math.max(0, Math.floor((perRun - 3) * 50)); // ~50 businesses a minute (16 at a time), ~3 minutes of setup
  const wanted = Math.ceil(pros.length / CHECK_DAYS.length);
  const count = Number(arg('--count')) || Math.min(wanted, affordable);
  if (!arg('--count') && affordable < wanted) console.log(`Saving GitHub minutes: ${used} used this month, ${runsLeft} runs left, so ${count} this run instead of ${wanted}.`);
  const due = [...pros].sort((a, b) => lastCheck(a.id, a.checked).localeCompare(lastCheck(b.id, b.checked)) || a.id.localeCompare(b.id)).slice(0, count);
  fs.mkdirSync('out', { recursive: true });
  fs.writeFileSync('queries.txt', due.map((b) => `${b.mapsUrl} #!# ${b.id}`).join('\n') + '\n');
  fs.writeFileSync('out/asked.json', JSON.stringify(due.map((b) => b.id)));
  console.log(`${due.length} of ${pros.length} businesses to check in this run`);
  out('COUNT', due.length);
} else if (process.argv[2] === 'apply') {
  const asked: string[] = JSON.parse(fs.readFileSync('out/asked.json', 'utf8'));
  const text = fs.existsSync('out/results.json') ? fs.readFileSync('out/results.json', 'utf8') : '';
  const rows = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const byId = new Map(m.businesses.map((b) => [b.id, b]));
  // What Google said last time (the model has the admin's own changes in it, and comparing with those would see a change every week)
  const google = new Map((JSON.parse(fs.readFileSync('data/businesses.json', 'utf8')) as Business[]).map((b) => [b.id, b]));
  const mine: Record<string, Override> = fs.existsSync('data/overrides.json') ? JSON.parse(fs.readFileSync('data/overrides.json', 'utf8')) : {};
  const ADDED = 'data/added-businesses.json';
  let added: { id: string; name: string; service?: string; link: string; added: string }[] = fs.existsSync(ADDED) ? JSON.parse(fs.readFileSync(ADDED, 'utf8')) : [];
  const addedWas = JSON.stringify(added);
  const askedSet = new Set(asked);
  const got = new Map<string, any>();
  for (const r of rows) if (r.place_id && r.place_id === r.input_id && askedSet.has(r.place_id)) got.set(r.place_id, r);

  const permClosed = (s: unknown) => /^(permanently closed|closed( permanently)?|closed_permanently)$/i.test(String(s || '').trim());
  const closedNow = [...got.values()].filter((r) => permClosed(r.status)).length;
  const found = got.size;
  console.log(`Asked ${asked.length} · found the right business for ${found} · said closed: ${closedNow}`);
  const outcome: Record<string, { s: 'same' | 'updated' | 'missing' | 'odd' | 'closed'; f?: string[]; hand?: string[] }> = {}; // for "Scan again" (scripts/listing-requests.ts)
  const report = () => fs.writeFileSync('out/check-result.json', JSON.stringify(outcome));
  if (!asked.length || !found) { report(); console.log('Nothing to apply.'); out('CHANGED', 'no'); process.exit(0); }
  // Every result was verified (same place ID). Businesses we couldn't reach keep their data and go first next week.
  // Many "closed" at once means a Google glitch, not real closures: then closures are ignored this week.
  const ignoreClosed = closedNow > Math.max(3, Math.floor(found * 0.02));
  if (ignoreClosed) console.log(`Unusually many "closed" (${closedNow}): ignoring closures this week, everything else is applied.`);

  const n = { same: 0, updated: 0, rating: 0, reviews: 0, phone: 0, hours: 0, name: 0, address: 0, service: 0, website: 0, odd: 0, missing: 0, strike: 0, removed: 0 };
  const phoneFmt = (p: unknown) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : ''; };
  for (const id of asked) {
    const b0 = byId.get(id), r = got.get(id), prev = checks[id];
    if (!b0) continue;
    const b = google.get(id) || b0;
    if (!r) { checks[id] = { ...(prev || { d: '' }), miss: (prev?.miss || 0) + 1 }; n.missing++; outcome[id] = { s: 'missing' }; continue; }
    // Closed for good: first sighting is only noted; removed when seen again 5+ days later
    if (permClosed(r.status) && ignoreClosed) { n.odd++; outcome[id] = { s: 'odd' }; continue; } // keep as is this week
    if (permClosed(r.status)) {
      outcome[id] = { s: 'closed' };
      if (prev?.closedSeen && daysBetween(prev.closedSeen, today) >= 5) { checks[id] = { d: today, gone: true, closedSeen: prev.closedSeen }; n.removed++; }
      else { checks[id] = { ...(prev || { d: '' }), closedSeen: prev?.closedSeen || today, miss: 0 }; n.strike++; }
      continue;
    }
    const rating = Number(r.review_rating) || 0, reviews = Number(r.review_count) || 0;
    // Odd data (a half-loaded page): keep what we have
    const unreviewed = !rating && !reviews && !b.reviews && !!r.title; // still no reviews: nothing odd, so its hours and details stay up to date
    if (!unreviewed && (!(rating >= 1 && rating <= 5) || !(reviews >= 1) || reviews < b.reviews * 0.5 || !r.title)) { checks[id] = { ...(prev || { d: '' }), miss: (prev?.miss || 0) + 1 }; n.odd++; outcome[id] = { s: 'odd' }; continue; }
    const c: Check = { d: today, rating, reviews, title: String(r.title).trim() };
    const phone = phoneFmt(r.phone); if (phone) c.phone = phone;
    if (r.open_hours && typeof r.open_hours === 'object' && Object.keys(r.open_hours).length) c.hours = r.open_hours;
    if (typeof r.web_site === 'string' && r.web_site) c.website = r.web_site;
    // Address: only when Google shows a whole one
    const ca = r.complete_address || {}, line = String(r.address || '');
    const st = stateByAbbr(ca.state) || STATES.find((s) => s.name.toLowerCase() === String(ca.state || '').toLowerCase());
    const cityName = String(ca.city || '').trim(), zip = String(ca.postal_code || '').slice(0, 5), street = String(ca.street || (SCAN ? line.split(',')[0] : '')).trim();
    const here = !!st && st.slug === b.st && cityByName(st, cityName)?.slug === b.city;
    const at = (v: unknown) => (secret ? Math.round((Number(v) || 0) * 100) / 100 : Number(v) || 0);
    const flat = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '');
    let address = false, service = false;
    const secret = !!b0.serviceArea && !b.street; // its owner hides the address, so none was ever saved: only a move to another city counts
    if (prev?.addr) c.addr = prev.addr;
    if (prev?.cats) c.cats = prev.cats;
    if (st && cityName && street && /^\d{5}$/.test(zip) && (here || SCAN)) {
      address = !here || (!secret && (flat(street) !== flat(b.street) || zip !== b.zip));
      if (address) c.addr = { d: today, st: st.slug, city: cityName, street: secret ? '' : street, zip: secret ? '' : zip, lat: at(r.latitude), lng: at(r.longitude ?? r.longtitude) };
    }
    // Service: from its Google categories, with the same rule as a scrape
    const all = [...new Set([r.category, ...(r.categories || [])].filter(Boolean).map(String))];
    const kinds = all.map(serviceForCategory).filter((x): x is string => !!x), pin = added.find((x) => x.id === id);
    if (SCAN && kinds.length) {
      const now = pin?.service && kinds.includes(pin.service) ? pin.service : kinds[0];
      service = now !== b.service;
      if (all.join('|') !== b.categories.join('|') || all[0] !== b.category) c.cats = { d: today, all };
      if (pin?.service && pin.service !== now) delete pin.service;
    }
    // It moves to other lists: keep its page and link, even when it doesn't rank there
    if ((service || (address && !here)) && !pin) added.push({ id, name: c.title!, link: b.mapsUrl, added: today });
    checks[id] = c;
    const site = (u: unknown) => String(u || '').split('?')[0].replace(/\/$/, '').toLowerCase();
    const diff = { rating: Math.round(rating * 10) / 10 !== b.rating, reviews: reviews !== b.reviews, phone: !!phone && phone !== b.phone,
      name: c.title !== b.name, address, service,
      hours: !!c.hours && JSON.stringify(parseWeek(c.hours as never)) !== JSON.stringify(b.hours),
      website: !!c.website && site(c.website) !== site(b.website) };
    // Set by hand in the admin: the page keeps that, whatever Google says
    const o = mine[id] || {}, byHand = { name: o.name !== undefined, phone: o.phone !== undefined, hours: o.hours !== undefined, website: o.website !== undefined,
      address: o.street !== undefined || o.zip !== undefined || o.place !== undefined, service: o.service !== undefined };
    for (const [k, v] of Object.entries(byHand)) if (v) (diff as Record<string, boolean>)[k] = false;
    const hand = Object.entries(byHand).filter(([, v]) => v).map(([k]) => k);
    // A real change (not just new ratings/reviews) moves the page's "changed" date for search engines
    const real = diff.phone || diff.name || diff.hours || diff.website || diff.address || diff.service;
    if (real) c.chg = today; else if (prev?.chg) c.chg = prev.chg;
    for (const [k, v] of Object.entries(diff)) if (v) (n as Record<string, number>)[k]++;
    const f = Object.entries(diff).filter(([, v]) => v).map(([k]) => k);
    outcome[id] = { s: f.length ? 'updated' : 'same', f, hand };
    if (f.length) n.updated++; else n.same++;
  }
  report();
  if (JSON.stringify(added) !== addedWas) fs.writeFileSync(ADDED, JSON.stringify(added, null, 1) + '\n');
  // Forget businesses that are no longer in the data at all
  for (const id of Object.keys(checks)) if (!byId.has(id)) delete checks[id];
  fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(checks).sort(([a], [b]) => a.localeCompare(b)))) + '\n');
  const summary = `Checked ${found} of ${asked.length}: ${n.same} unchanged, ${n.updated} updated (rating ${n.rating}, reviews ${n.reviews}, phone ${n.phone}, hours ${n.hours}, website ${n.website}, name ${n.name}, address ${n.address}, service ${n.service}) · ` +
    `${n.missing} couldn't be reached and ${n.odd} unclear (kept as is, first next week) · closed: ${n.strike} noted, ${n.removed} removed`;
  console.log(summary);
  out('CHANGED', 'yes'); out('SUMMARY', summary);
} else console.log('Usage: check.ts pick [--count N] | apply');
