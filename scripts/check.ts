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
import fs from 'node:fs';
import { model } from '../src/lib/model';
import { parseWeek } from '../src/lib/hours';
import { CHECK_DAYS } from '../src/config';
import { PUBLIC_REPO } from './usage.mjs';
import { dayOf } from '../src/lib/day';

const FILE = 'data/checks.json';
const today = dayOf();
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
type Check = { d: string; chg?: string; gone?: boolean; closedSeen?: string; miss?: number; title?: string; category?: string; categories?: string[];
  phone?: string; website?: string; rating?: number; reviews?: number; hours?: unknown };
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
  const askedSet = new Set(asked);
  const got = new Map<string, any>();
  for (const r of rows) if (r.place_id && r.place_id === r.input_id && askedSet.has(r.place_id)) got.set(r.place_id, r);

  const permClosed = (s: unknown) => /^(permanently closed|closed( permanently)?|closed_permanently)$/i.test(String(s || '').trim());
  const closedNow = [...got.values()].filter((r) => permClosed(r.status)).length;
  const found = got.size;
  console.log(`Asked ${asked.length} · found the right business for ${found} · said closed: ${closedNow}`);
  const outcome: Record<string, { s: 'same' | 'updated' | 'missing' | 'odd' | 'closed'; f?: string[] }> = {}; // for "Scan again" (scripts/listing-requests.ts)
  const report = () => fs.writeFileSync('out/check-result.json', JSON.stringify(outcome));
  if (!asked.length || !found) { report(); console.log('Nothing to apply.'); out('CHANGED', 'no'); process.exit(0); }
  // Every result was verified (same place ID). Businesses we couldn't reach keep their data and go first next week.
  // Many "closed" at once means a Google glitch, not real closures: then closures are ignored this week.
  const ignoreClosed = closedNow > Math.max(3, Math.floor(found * 0.02));
  if (ignoreClosed) console.log(`Unusually many "closed" (${closedNow}): ignoring closures this week, everything else is applied.`);

  const n = { same: 0, updated: 0, rating: 0, reviews: 0, phone: 0, hours: 0, name: 0, category: 0, website: 0, odd: 0, missing: 0, strike: 0, removed: 0 };
  const phoneFmt = (p: unknown) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : ''; };
  for (const id of asked) {
    const b = byId.get(id), r = got.get(id), prev = checks[id];
    if (!b) continue;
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
    if (!(rating >= 1 && rating <= 5) || !(reviews >= 1) || reviews < b.reviews * 0.5 || !r.title) { checks[id] = { ...(prev || { d: '' }), miss: (prev?.miss || 0) + 1 }; n.odd++; outcome[id] = { s: 'odd' }; continue; }
    const c: Check = { d: today, rating, reviews, title: String(r.title).trim() };
    const phone = phoneFmt(r.phone); if (phone) c.phone = phone;
    // Categories are not updated: the scraped ones are kept (they decide which lists a business is on)
    if (r.open_hours && typeof r.open_hours === 'object' && Object.keys(r.open_hours).length) c.hours = r.open_hours;
    if (typeof r.web_site === 'string' && r.web_site) c.website = r.web_site;
    checks[id] = c;
    const site = (u: unknown) => String(u || '').split('?')[0].replace(/\/$/, '').toLowerCase();
    const diff = { rating: Math.round(rating * 10) / 10 !== b.rating, reviews: reviews !== b.reviews, phone: !!phone && phone !== b.phone,
      name: c.title !== b.name, category: false,
      hours: !!c.hours && JSON.stringify(parseWeek(c.hours as never)) !== JSON.stringify(b.hours),
      website: !!c.website && site(c.website) !== site(b.website) };
    // A real change (not just new ratings/reviews) moves the page's "changed" date for search engines
    const real = diff.phone || diff.name || diff.hours || diff.website;
    if (real) c.chg = today; else if (prev?.chg) c.chg = prev.chg;
    for (const [k, v] of Object.entries(diff)) if (v) (n as Record<string, number>)[k]++;
    const f = Object.entries(diff).filter(([, v]) => v).map(([k]) => k);
    outcome[id] = { s: f.length ? 'updated' : 'same', f };
    if (f.length) n.updated++; else n.same++;
  }
  report();
  // Forget businesses that are no longer in the data at all
  for (const id of Object.keys(checks)) if (!byId.has(id)) delete checks[id];
  fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(checks).sort(([a], [b]) => a.localeCompare(b)))) + '\n');
  const summary = `Checked ${found} of ${asked.length}: ${n.same} unchanged, ${n.updated} updated (rating ${n.rating}, reviews ${n.reviews}, phone ${n.phone}, hours ${n.hours}, website ${n.website}, name ${n.name}, category ${n.category}) · ` +
    `${n.missing} couldn't be reached and ${n.odd} unclear (kept as is, first next week) · closed: ${n.strike} noted, ${n.removed} removed`;
  console.log(summary);
  out('CHANGED', 'yes'); out('SUMMARY', summary);
} else console.log('Usage: check.ts pick [--count N] | apply');
