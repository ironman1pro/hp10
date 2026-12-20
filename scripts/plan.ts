// The scrape plan: a list of scrapes that run one per night (data/scrape-plan.json), managed from the admin page.
//   npx tsx scripts/plan.ts next            -> prints the next pending task as GITHUB_OUTPUT lines (or HAS_TASK=no)
//   npx tsx scripts/plan.ts finish <id> <done|failed> [note]
import fs from 'node:fs';
import { dayOf } from '../src/lib/day';

export interface PlanTask { id: string; state: string; city: string; services: string; neighborhoods: boolean; specialties: boolean; depth?: number; tier?: 'big' | 'small'; status: 'pending' | 'running' | 'done' | 'failed'; added: string; ran?: string; note?: string }
const FILE = 'data/scrape-plan.json';
const plan: PlanTask[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
const save = () => fs.writeFileSync(FILE, JSON.stringify(plan, null, 1) + '\n');
const [cmd, id, status, ...note] = process.argv.slice(2);

if (cmd === 'next') {
  const t = plan.find((x) => x.status === 'pending');
  if (!t) { console.log('HAS_TASK=no'); process.exit(0); }
  console.log(['HAS_TASK=yes', `ID=${t.id}`, `STATE=${t.state}`, `CITY=${t.city}`, `SERVICES=${t.services}`,
    `HOODS=${t.neighborhoods ? 'yes' : 'no'}`, `SPECIALTIES=${t.specialties ? 'yes' : 'no'}`, `DEPTH=${t.depth || 5}`].join('\n'));
} else if (cmd === 'finish') {
  const t = plan.find((x) => x.id === id);
  if (!t) throw new Error('No plan task ' + id);
  t.status = status === 'done' ? 'done' : 'failed';
  t.ran = dayOf();
  if (note.length) t.note = note.join(' ');
  save();
  // A city added from the admin carries its size: once deep-scraped, give it the tier so its lists can go live
  if (t.status === 'done' && t.tier) {
    const P = 'data/config/places.json', places = JSON.parse(fs.readFileSync(P, 'utf8'));
    const st = places.states.find((s: any) => s.abbr.toLowerCase() === t.state.toLowerCase());
    const c = st?.cities.find((x: any) => x.name.toLowerCase() === t.city.toLowerCase());
    if (c && !c.tier) { c.tier = t.tier; delete c.auto; fs.writeFileSync(P, JSON.stringify(places, null, 1) + '\n'); console.log(`${t.city} is now a ${t.tier} city: its lists can go live`); }
  }
  console.log(`Plan task ${id} (${t.city}, ${t.state}): ${t.status}`);
} else {
  console.log('Usage: plan.ts next | finish <id> <done|failed> [note]');
}
