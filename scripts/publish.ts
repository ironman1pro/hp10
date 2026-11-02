// Daily queue: publishes the next N list pages (default LISTS_PER_DAY from src/config.ts).
// A list can be published once it passes the launch rules (RULES in src/config.ts, see README). City lists publish right away
// (CITY_LISTS_RIGHT_AWAY); the daily batch is for expansion: specialty lists first, then neighborhood lists (when HOODS_LIVE).
//   npm run publish-lists -- --count 0   -> only city lists (used right after a scrape)
// Writes data/publish-state.json and data/new-urls.txt (for IndexNow).
//   npm run publish-lists            -> publish today's batch
//   npm run publish-lists -- --count 25
import fs from 'node:fs';
import { LISTS_PER_DAY, SAMPLE_DATA, SITE_URL, CITY_LISTS_RIGHT_AWAY } from '../src/config';
import { model, type List } from '../src/lib/model';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const count = Number(arg('--count') || LISTS_PER_DAY);
const today = new Date().toISOString().slice(0, 10);

if (SAMPLE_DATA) {
  console.log('SAMPLE_DATA is on in src/config.ts, so every list is shown and the queue is not used. Nothing to publish.');
  fs.writeFileSync('data/new-urls.txt', '');
  process.exit(0);
}

const m = model();
const state = m.publish;
const parentOk = (l: List) => l.kind !== 'spec' || !!state.lists[`${l.state.slug}/${l.city.slug}/${l.svc.slug}`] || CITY_LISTS_RIGHT_AWAY;
const waiting: List[] = m.lists.filter((l) => m.eligible(l) && !state.lists[l.key] && parentOk(l));
// City lists go live as soon as they pass. The daily queue (count) is for expansion: specialty lists.
const cityNow = CITY_LISTS_RIGHT_AWAY ? waiting.filter((l) => l.kind === 'city') : [];
const queue = waiting.filter((l) => !cityNow.includes(l));
const pri: Record<string, number> = { city: 0, spec: 1, hood: 2 }; // specialties before neighborhoods: more searches
queue.sort((a, b) => pri[a.kind] - pri[b.kind]); // stable: keeps config order inside each kind
const batch = [...cityNow, ...queue.slice(0, count)];

for (const l of batch) state.lists[l.key] = today;
fs.writeFileSync('data/publish-state.json', JSON.stringify({ lists: Object.fromEntries(Object.entries(state.lists).sort()) }, null, 1) + '\n');

// New URLs: the list pages, plus business pages that were not on any live list before.
const urls = new Set<string>();
const proBefore = new Set(m.pros.map((b) => b.id));
for (const l of batch) {
  urls.add(`${SITE_URL}/${l.key}/`);
  for (const b of l.items) if (!proBefore.has(b.id)) urls.add(`${SITE_URL}/pro/${b.slug}/`);
  if (l.kind === 'city' && l.svc.emerg) urls.add(`${SITE_URL}/${l.key}/24-hour/`); // live if 10+ are open 24/7
}
fs.writeFileSync('data/new-urls.txt', [...urls].join('\n') + (urls.size ? '\n' : ''));

console.log(`Published ${batch.length} list(s) today (${today}): ${cityNow.length} city list(s) right away, ${batch.length - cityNow.length} from the queue. ${waiting.length - batch.length} still waiting.`);
for (const l of batch) console.log('  + /' + l.key + '/');
if (!batch.length && !waiting.length) console.log('Queue is empty. Scrape more cities to add lists.');
