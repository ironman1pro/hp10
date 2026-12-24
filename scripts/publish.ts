// Publishes list pages. Lists only go live in two ways:
//   npm run publish-lists -- --city "TX/San Antonio"   -> every list of a newly scraped city that passes the launch rules
//                                                         (city, neighborhood, specialty and 24-hour lists). Used by the
//                                                         city scrape jobs. Run it twice: the second run picks up the
//                                                         24-hour lists of city lists the first run made live.
//   npm run publish-lists -- --count 25                -> by hand: the next 25 waiting lists, any city ("Publish lists" job)
//   npm run publish-lists -- --count 0                 -> only city lists that pass (used by "Scrape all cities")
//   npm run publish-lists -- --release                 -> a new city that was scraped but had to wait for its turn (nightly)
// New cities follow the weekly limit set in the admin, whichever way this is called (src/lib/city-pace.ts).
// The weekly check never publishes: it only keeps the live lists up to date.
// A list passes the launch rules in RULES (src/config.ts, see README). Writes data/publish-state.json and data/new-urls.txt.
import fs from 'node:fs';
import { LISTS_PER_DAY, SAMPLE_DATA, SITE_URL, CITY_LISTS_RIGHT_AWAY } from '../src/config';
import { citiesPerWeek } from '../src/lib/settings';
import { cityKey, firstLive, slotOpen, nextOpenDay, paceText } from '../src/lib/city-pace';
import { model, type List } from '../src/lib/model';
import { stateByAbbr, STATES, cityByName } from '../src/lib/places';
import { dayOf } from '../src/lib/day';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const today = dayOf(), PER_WEEK = citiesPerWeek();

if (SAMPLE_DATA) {
  console.log('SAMPLE_DATA is on in src/config.ts, so every list is shown and the queue is not used. Nothing to publish.');
  fs.writeFileSync('data/new-urls.txt', '');
  process.exit(0);
}

const m = model();
const state = m.publish;
const parentOk = (l: List) => l.kind !== 'spec' || !!state.lists[`${l.state.slug}/${l.city.slug}/${l.svc.slug}`] || CITY_LISTS_RIGHT_AWAY;
const waiting: List[] = m.lists.filter((l) => m.eligible(l) && !state.lists[l.key] && parentOk(l));
let batch: List[];

const cityArg = arg('--city'), release = process.argv.includes('--release');
if (release) {
  // The new city that has waited longest: its data is in, it passes the launch rules, and a turn is open now
  const live = firstLive(state.lists);
  const ready = [...waiting, ...m.h24All.filter((l) => !state.lists[l.key])].filter((l) => !live[cityKey(l.key)]);
  const since = (k: string) => ready.filter((l) => cityKey(l.key) === k).reduce((a, l) => (l.checked < a ? l.checked : a), '9999');
  const first = [...new Set(ready.map((l) => cityKey(l.key)))].sort((a, b) => since(a).localeCompare(since(b)) || a.localeCompare(b))[0];
  batch = first && slotOpen(state.lists, today, PER_WEEK) ? ready.filter((l) => cityKey(l.key) === first) : [];
} else if (cityArg) {
  // One city: everything that passes, right away
  const [stPart, cityPart] = cityArg.split('/');
  const st = stateByAbbr(stPart) || STATES.find((s) => s.slug === stPart.toLowerCase());
  const city = st && (cityByName(st, cityPart) || st.cityBy[cityPart]);
  if (!st || !city) { console.log(`Unknown city "${cityArg}". Nothing published.`); process.exit(0); }
  batch = [...waiting, ...m.h24All.filter((l) => !state.lists[l.key])].filter((l) => l.city === city);
} else {
  const count = Number(arg('--count') ?? LISTS_PER_DAY);
  // City lists go live as soon as they pass; then the next `count` waiting lists (specialties before neighborhoods)
  const cityNow = CITY_LISTS_RIGHT_AWAY ? waiting.filter((l) => l.kind === 'city') : [];
  const pri: Record<string, number> = { city: 0, spec: 1, hood: 2 };
  const queue = waiting.filter((l) => !cityNow.includes(l)).sort((a, b) => pri[a.kind] - pri[b.kind]);
  batch = [...cityNow, ...queue.slice(0, count)];
  if (count > 0) batch.push(...m.h24All.filter((l) => !state.lists[l.key]).slice(0, Math.max(0, count - queue.length)));
}

// The limit itself: lists of live cities pass; of the new cities, one, and only when its turn is open
const already = firstLive(state.lists), open = slotOpen(state.lists, today, PER_WEEK);
let turnFor = '';
const held = new Set<string>();
batch = batch.filter((l) => {
  const c = cityKey(l.key);
  if (already[c]) return true;
  if (open && (!turnFor || turnFor === c)) { turnFor = c; return true; }
  held.add(c); return false;
});
if (held.size) console.log(`Waiting for their turn (${paceText(PER_WEEK).toLowerCase()}${turnFor || !PER_WEEK ? '' : `, next on ${nextOpenDay(state.lists, PER_WEEK)}`}): ${[...held].join(', ')}`);

for (const l of batch) state.lists[l.key] = today;
fs.writeFileSync('data/publish-state.json', JSON.stringify({ lists: Object.fromEntries(Object.entries(state.lists).sort()) }, null, 1) + '\n');

// New URLs: the list pages, plus business pages that were not on any live list before.
const urls = new Set<string>();
const proBefore = new Set(m.pros.map((b) => b.id));
for (const l of batch) {
  urls.add(`${SITE_URL}/${l.key}/`);
  for (const b of l.items) if (!proBefore.has(b.id)) urls.add(`${SITE_URL}/pro/${b.slug}/`);
}
fs.writeFileSync('data/new-urls.txt', [...urls].join('\n') + (urls.size ? '\n' : ''));

console.log(`Published ${batch.length} list(s) today (${today})${cityArg ? ` for ${cityArg}` : ''}.`);
for (const l of batch) console.log('  + /' + l.key + '/');
