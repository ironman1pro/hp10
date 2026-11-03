// Test run in the real updater's shape: look up listed businesses by their saved Google Maps link.
// Prints what it found; changes nothing.
//   npx tsx scripts/updater-test.ts make 430    -> queries.txt (one line per business)
//   npx tsx scripts/updater-test.ts check       -> compares out/results.json with our data
import fs from 'node:fs';
import { model } from '../src/lib/model';

const mode = process.argv[2], n = Number(process.argv[3] || 430);
const m = model();
const live = new Map<string, any>();
for (const l of m.live) for (const b of l.items as any[]) live.set(b.id, b);

if (mode === 'make') {
  // A spread across cities and trades: every k-th business on the site
  const all = [...live.values()].filter((b) => b.mapsUrl).sort((a, b) => a.id.localeCompare(b.id));
  const step = Math.max(1, Math.floor(all.length / n));
  const pick = all.filter((_, i) => i % step === 0).slice(0, n);
  fs.writeFileSync('queries.txt', pick.map((b) => `${b.mapsUrl} #!# ${b.id}`).join('\n') + '\n');
  fs.writeFileSync('asked.json', JSON.stringify(pick.map((b) => b.id)));
  console.log(`${pick.length} businesses to check (of ${all.length} on the site)`);
} else {
  const asked: string[] = JSON.parse(fs.readFileSync('asked.json', 'utf8'));
  const rows = fs.existsSync('out/results.json') ? fs.readFileSync('out/results.json', 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
  const got = new Map<string, any>(); let wrong = 0;
  for (const r of rows) { if (r.place_id && r.place_id === r.input_id) got.set(r.input_id, r); else wrong++; }
  const c = { rating: 0, reviews: 0, phone: 0, hours: 0, website: 0, name: 0, category: 0, same: 0 };
  const status: Record<string, number> = {}; const ex: string[] = [];
  for (const id of asked) {
    const r = got.get(id), b = live.get(id); if (!r || !b) continue;
    const d: string[] = [];
    if (r.review_rating !== b.rating) { c.rating++; d.push(`rating ${b.rating}->${r.review_rating}`); }
    if (r.review_count !== b.reviews) { c.reviews++; d.push(`reviews ${b.reviews}->${r.review_count}`); }
    if ((r.phone || '') !== (b.phone || '')) { c.phone++; d.push(`phone ${b.phone}->${r.phone}`); }
    if (r.title !== b.name) { c.name++; d.push(`name -> ${r.title}`); }
    if (r.category && r.category.toLowerCase() !== String(b.category).toLowerCase()) { c.category++; d.push(`category ${b.category}->${r.category}`); }
    if (!d.length) c.same++;
    if (r.status) status[r.status] = (status[r.status] || 0) + 1;
    if (d.length && ex.length < 15) ex.push(`- ${b.name}: ${d.join(', ')}`);
  }
  console.log(`Asked: ${asked.length} · Right business found: ${got.size} · Missing: ${asked.length - got.size} · Wrong rows: ${wrong}`);
  console.log(`Unchanged: ${c.same} · Changed rating: ${c.rating} · reviews: ${c.reviews} · phone: ${c.phone} · name: ${c.name} · category: ${c.category}`);
  console.log(`Status values seen: ${JSON.stringify(status)}`);
  console.log('\nExamples:\n' + ex.join('\n'));
}
