// Saves today's order of every live list to data/rank-history.json (only when it changed),
// so pages can show "New this month", "↑ 2 this month" and "#1 since Oct 2026". Runs in the workflows.
import fs from 'node:fs';
import { model, type RankHistory } from '../src/lib/model';

const FILE = 'data/rank-history.json';
const hist: RankHistory = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const today = new Date().toISOString().slice(0, 10);
const cutoff = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
const m = model();
let changed = 0;
for (const l of [...m.live, ...m.h24]) {
  const ids = l.items.map((b) => b.id);
  const snaps = (hist[l.key] ||= []);
  const last = snaps[snaps.length - 1];
  if (!last || last.ids.join() !== ids.join()) {
    if (last && last.d === today) last.ids = ids; else snaps.push({ d: today, ids });
    changed++;
  }
  hist[l.key] = snaps.filter((s, i) => s.d >= cutoff || i === snaps.length - 1);
}
fs.writeFileSync(FILE, JSON.stringify(hist) + '\n');
console.log(`Rank history: ${changed} list(s) changed today, ${Object.keys(hist).length} tracked.`);
