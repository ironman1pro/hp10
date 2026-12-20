// One-time launch reset (run after the deep scrapes, before indexing is turned on):
// forget everything published during testing, so the launched site starts with a clean history.
//   npx tsx scripts/clean-start.ts
// Then: npm run publish-lists -- --count 0 && npm run url-history && npm run rank-history
import fs from 'node:fs';
import { dayOf } from '../src/lib/day';

fs.writeFileSync('data/publish-state.json', JSON.stringify({ lists: {} }, null, 1) + '\n'); // nothing published yet
fs.writeFileSync('data/url-history.json', '{}\n'); // no retired URLs: test pages were never public
fs.writeFileSync('data/rank-history.json', '{}\n'); // "New this month", "#1 since" start from launch day

// Every city in the scrape plan was just deep-scraped
const PLAN = 'data/scrape-plan.json';
const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const today = dayOf();
for (const t of plan) if (t.status === 'pending') Object.assign(t, { status: 'done', ran: today, note: 'deep scrape before launch (Scrape all cities)' });
fs.writeFileSync(PLAN, JSON.stringify(plan, null, 1) + '\n');

console.log('Clean start: publish state, URL history and rank history cleared; scrape plan marked done.');
