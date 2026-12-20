// Publishes list pages. Lists only go live in two ways:
//   npm run publish-lists -- --city "TX/San Antonio"   -> every list of a newly scraped city that passes the launch rules
//                                                         (city, neighborhood, specialty and 24-hour lists). Used by the
//                                                         city scrape jobs. Run it twice: the second run picks up the
//                                                         24-hour lists of city lists the first run made live.
//   npm run publish-lists -- --count 25                -> by hand: the next 25 waiting lists, any city ("Publish lists" job)
//   npm run publish-lists -- --count 0                 -> only city lists that pass (used by "Scrape all cities")
// The weekly check never publishes: it only keeps the live lists up to date.
// A list passes the launch rules in RULES (src/config.ts, see README). Writes data/publish-state.json and data/new-urls.txt.
import fs from 'node:fs';
import { LISTS_PER_DAY, SAMPLE_DATA, SITE_URL, CITY_LISTS_RIGHT_AWAY } from '../src/config';
import { model, type List } from '../src/lib/model';
import { stateByAbbr, STATES, cityByName } from '../src/lib/places';
import { dayOf } from '../src/lib/day';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const today = dayOf();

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

const cityArg = arg('--city');
if (cityArg) {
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
