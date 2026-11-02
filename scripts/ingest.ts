// Copies scraper output into data/raw/, keeping only the fields we use
// (no review text; photo links only, never the files). File name: data/raw/<today>-<name>.jsonl
//   npx tsx scripts/ingest.ts results.json tx-austin
import fs from 'node:fs';

const [input, name = 'scrape'] = process.argv.slice(2);
if (!input || !fs.existsSync(input)) throw new Error('Usage: npx tsx scripts/ingest.ts <scraper-output.json> <name>');
const KEEP = ['place_id', 'data_id', 'cid', 'input_id', 'link', 'title', 'category', 'categories', 'address', 'complete_address', 'open_hours',
  'web_site', 'phone', 'review_count', 'review_rating', 'latitude', 'longitude', 'longtitude', 'status', 'images', 'thumbnail'];

const text = fs.readFileSync(input, 'utf8').trim();
const rows: any[] = !text ? [] : text.startsWith('[') ? JSON.parse(text) : text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const out = rows.map((r) => JSON.stringify(Object.fromEntries(KEEP.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]))));
const file = `data/raw/${new Date().toISOString().slice(0, 10)}-${name}.jsonl`;
fs.mkdirSync('data/raw', { recursive: true });
fs.writeFileSync(file, out.join('\n') + (out.length ? '\n' : ''));
console.log(`Saved ${out.length} records to ${file}`);
if (!out.length) process.exitCode = 1;
