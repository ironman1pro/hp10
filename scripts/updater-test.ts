// One-off test for the updater: can the scraper look up a known business directly?
//   npx tsx scripts/updater-test.ts make 20     -> queries.txt (each business 4 ways)
//   npx tsx scripts/updater-test.ts check       -> compares out/results.json with our data (prints, changes nothing)
import fs from 'node:fs';
import { model } from '../src/lib/model';

const mode = process.argv[2], n = Number(process.argv[3] || 20);
const m = model();
const live = new Map<string, any>();
for (const l of m.live) for (const b of l.items as any[]) live.set(b.id, b);

if (mode === 'make') {
  // A spread across cities and trades: every k-th business on the site
  const all = [...live.values()].sort((a, b) => a.id.localeCompare(b.id));
  const pick = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / n)) === 0).slice(0, n);
  const q = pick.flatMap((b) => [
    `${b.mapsUrl} #!# D|${b.id}`,
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.name)}&query_place_id=${b.id} #!# A|${b.id}`,
    `https://www.google.com/maps/place/?q=place_id:${b.id} #!# B|${b.id}`,
    `${b.name} ${b.street} ${b.zip} #!# C|${b.id}`,
  ]);
  fs.writeFileSync('queries.txt', q.join('\n') + '\n');
  console.log(`${pick.length} businesses, ${q.length} queries`);
} else {
  const rows = fs.readFileSync('out/results.json', 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const byV: Record<string, { asked: Set<string>; right: Set<string>; wrong: number }> = {};
  const lines: string[] = [];
  for (const r of rows) {
    const [v, id] = String(r.input_id || '').split('|');
    const s = (byV[v] ??= { asked: new Set(), right: new Set(), wrong: 0 });
    s.asked.add(id);
    if (r.place_id !== id) { s.wrong++; continue; }
    s.right.add(id);
    const b = live.get(id); if (!b || v !== 'D') continue;
    const diff: string[] = [];
    if (r.review_rating !== b.rating) diff.push(`rating ${b.rating}->${r.review_rating}`);
    if (r.review_count !== b.reviews) diff.push(`reviews ${b.reviews}->${r.review_count}`);
    if ((r.phone || '') !== (b.phone || '')) diff.push(`phone ${b.phone}->${r.phone}`);
    if (r.status) diff.push(`status "${r.status}"`);
    lines.push(`- ${b.name}: ${diff.join(', ') || 'no change'}`);
  }
  const total = new Set([...live.keys()]).size;
  console.log(`Rows returned: ${rows.length}`);
  for (const v of Object.keys(byV).sort()) console.log(`Variant ${v}: ${byV[v].right.size} matched the right business, ${byV[v].wrong} wrong rows`);
  console.log('\nVariant D details:\n' + lines.join('\n'));
  console.log(`\n(${total} businesses on the site in total)`);
}
