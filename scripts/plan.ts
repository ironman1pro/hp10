// The scrape plan: a list of scrapes that run one per night (data/scrape-plan.json), managed from the admin page.
//   npx tsx scripts/plan.ts next            -> prints the next pending task as GITHUB_OUTPUT lines (or HAS_TASK=no)
//   npx tsx scripts/plan.ts finish <id> <done|failed> [note]
//   npx tsx scripts/plan.ts more            -> MORE=yes when another city should start now (one is waiting and fewer than
//                                              PLAN_PER_DAY ran today), so cities are scraped one after another
import fs from 'node:fs';
import { dayOf } from '../src/lib/day';
import { PLAN_PER_DAY } from '../src/config';
import { citiesPerWeek } from '../src/lib/settings';
import { aliasOf } from '../src/data/city-aliases';
import { stateByAbbr, cityByName } from '../src/lib/places';
import { mayGoLive, nextOpenDay, paceText } from '../src/lib/city-pace';

export interface PlanTask { id: string; state: string; city: string; services: string; neighborhoods: boolean; specialties: boolean; depth?: number; tier?: 'big' | 'small'; status: 'pending' | 'running' | 'done' | 'failed'; added: string; ran?: string; note?: string }
const FILE = 'data/scrape-plan.json';
const plan: PlanTask[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
const save = () => fs.writeFileSync(FILE, JSON.stringify(plan, null, 1) + '\n');
const lists: Record<string, string> = fs.existsSync('data/publish-state.json') ? JSON.parse(fs.readFileSync('data/publish-state.json', 'utf8')).lists : {};
/** "tx/austin" for a task, or '' when the site doesn't know the city yet (then it is a new one). */
const keyOf = (t: PlanTask) => { const st = stateByAbbr(t.state), c = st && cityByName(st, aliasOf(st.slug, t.city) || t.city); return st && c ? `${st.slug}/${c.slug}` : ''; };
/** The next task that may run today: a new city only when its turn is open, a live one (re-scrape) any day. */
const nextTask = () => plan.find((t) => t.status === 'pending' && mayGoLive(keyOf(t), lists, dayOf(), citiesPerWeek()));
const [cmd, id, status, ...note] = process.argv.slice(2);

if (cmd === 'next') {
  const t = nextTask();
  if (!t) {
    if (plan.some((x) => x.status === 'pending')) console.error(`Waiting. ${paceText(citiesPerWeek())}${citiesPerWeek() ? `, next on ${nextOpenDay(lists, citiesPerWeek())}` : ''}.`);
    console.log('HAS_TASK=no'); process.exit(0);
  }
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
    const name = (st && aliasOf(st.slug, t.city)) || t.city; // "Manhattan" was scraped as New York
    const c = st?.cities.find((x: any) => x.name.toLowerCase() === name.toLowerCase());
    if (c && !c.tier) { c.tier = t.tier; delete c.auto; fs.writeFileSync(P, JSON.stringify(places, null, 1) + '\n'); console.log(`${t.city} is now a ${t.tier} city: its lists can go live`); }
  }
  console.log(`Plan task ${id} (${t.city}, ${t.state}): ${t.status}`);
} else if (cmd === 'more') {
  const ranToday = plan.filter((x) => x.ran === dayOf()).length;
  const waiting = !!nextTask();
  console.error(`${ranToday} of ${PLAN_PER_DAY} cities scraped today, ${waiting ? 'more waiting' : 'none waiting'}`);
  console.log(`MORE=${waiting && ranToday < PLAN_PER_DAY ? 'yes' : 'no'}`);
} else {
  console.log('Usage: plan.ts next | finish <id> <done|failed> [note] | more');
}
