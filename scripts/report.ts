// Page counts per type, the publishing queue, and hidden neighborhood lists.
import fs from 'node:fs';
import { allPages } from '../src/lib/render';
import { model } from '../src/lib/model';
import { SAMPLE_DATA, LISTS_PER_DAY } from '../src/config';

const pages = allPages();
const counts: Record<string, number> = { Home: 1, 'Trust pages (about, how we rank, contact)': 3 };
for (const p of pages) counts[p.kind] = (counts[p.kind] || 0) + 1;
const total = Object.values(counts).reduce((a, b) => a + b, 0);

const m = model();
const cityAll = m.lists.filter((l) => l.kind === 'city'), hoodAll = m.lists.filter((l) => l.kind === 'hood');
const hidden = hoodAll.filter((l) => !m.eligible(l));
const waiting = m.lists.filter((l) => m.eligible(l) && !l.published);

console.log(`\nPages${SAMPLE_DATA ? ' (sample data: every list with 10+ businesses is shown)' : ''}`);
for (const [k, v] of Object.entries(counts)) console.log(`  ${k.padEnd(34)} ${String(v).padStart(6)}`);
console.log(`  ${'Total'.padEnd(34)} ${String(total).padStart(6)}`);
console.log(`\nBusinesses in data: ${m.businesses.length}. With a page: ${m.pros.length}.`);
console.log(`City lists: ${cityAll.filter((l) => m.eligible(l)).length} of ${cityAll.length} have 10+ businesses.`);
console.log(`Neighborhood lists: ${hoodAll.length - hidden.length} of ${hoodAll.length} have 10+ businesses (${hidden.length} hidden until they reach 10).`);
if (!SAMPLE_DATA) console.log(`Queue: ${waiting.length} list(s) waiting. At ${LISTS_PER_DAY}/day that is about ${Math.ceil(waiting.length / LISTS_PER_DAY)} day(s).`);
const countFiles = (d: string): number => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? countFiles(d + '/' + e.name) : 1), 0);
const files = fs.existsSync('dist') ? countFiles('dist') : 0;
if (files) console.log(`\nFiles in last build: ${files} (Cloudflare Pages free plan limit: 20,000)${files > 16000 ? '  <-- getting close!' : ''}`);
