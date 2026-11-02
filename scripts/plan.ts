// The scrape plan: a list of scrapes that run one per night (data/scrape-plan.json), managed from the admin page.
//   npx tsx scripts/plan.ts next            -> prints the next pending task as GITHUB_OUTPUT lines (or HAS_TASK=no)
//   npx tsx scripts/plan.ts finish <id> <done|failed> [note]
import fs from 'node:fs';

export interface PlanTask { id: string; state: string; city: string; services: string; neighborhoods: boolean; specialties: boolean; depth?: number; status: 'pending' | 'running' | 'done' | 'failed'; added: string; ran?: string; note?: string }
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
  t.ran = new Date().toISOString().slice(0, 10);
  if (note.length) t.note = note.join(' ');
  save();
  console.log(`Plan task ${id} (${t.city}, ${t.state}): ${t.status}`);
} else {
  console.log('Usage: plan.ts next | finish <id> <done|failed> [note]');
}
