// Checks the Google photo links of every business that has a page, and records broken ones
// in data/broken-photos.json. The site leaves those out at the next build. Runs in the daily job.
// Links that come back after a re-scrape are checked again, so the list cleans itself up.
import fs from 'node:fs';
import { model } from '../src/lib/model';
import { gsize } from '../src/lib/photos';

const FILE = 'data/broken-photos.json';
const old: string[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
const raw: { id: string; gphotos?: string[] }[] = JSON.parse(fs.readFileSync('data/businesses.json', 'utf8'));
const pros = new Set(model().pros.map((b) => b.id));
const urls = [...new Set(raw.filter((b) => pros.has(b.id)).flatMap((b) => b.gphotos || []))];

async function status(u: string): Promise<'ok' | 'broken' | 'unknown'> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(gsize(u, 240, 180), { method: 'GET', signal: AbortSignal.timeout(10000), redirect: 'follow' });
      await r.body?.cancel();
      if (r.ok) return 'ok';
      if ([404, 410].includes(r.status)) return 'broken'; // 403/429 = rate limiting, not a missing photo
    } catch {}
  }
  return 'unknown'; // network trouble: don't change anything
}

const broken = new Set(old.filter((u) => urls.includes(u)));
let checked = 0, nowBroken = 0, fixed = 0;
const queue = [...urls];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let u; (u = queue.shift()); ) {
    const s = await status(u);
    checked++;
    if (s === 'broken' && !broken.has(u)) { broken.add(u); nowBroken++; }
    if (s === 'ok' && broken.delete(u)) fixed++;
  }
}));
// Safety: if a big share of photos "broke" in one run, it's more likely Google limiting us than photos vanishing.
if (urls.length >= 20 && nowBroken > urls.length * 0.3) {
  console.log(`Skipped: ${nowBroken} of ${urls.length} photos looked broken at once, which usually means rate limiting. Nothing changed.`);
  process.exit(0);
}
fs.writeFileSync(FILE, JSON.stringify([...broken].sort(), null, 1) + '\n');
console.log(`Checked ${checked} photo link(s): ${nowBroken} newly broken, ${fixed} working again, ${broken.size} broken in total.`);
