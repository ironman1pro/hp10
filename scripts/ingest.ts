// Copies scraper output into data/raw/, keeping only the fields we use
// (no review text or reviewer names; photo links only, never the files). File name: data/raw/<today>-<name>.jsonl
//   npx tsx scripts/ingest.ts results.json tx-austin
import fs from 'node:fs';
import { dayOf } from '../src/lib/day';

const [input, name = 'scrape'] = process.argv.slice(2);
if (!input || !fs.existsSync(input)) throw new Error('Usage: npx tsx scripts/ingest.ts <scraper-output.json> <name>');
const KEEP = ['place_id', 'data_id', 'cid', 'input_id', 'link', 'title', 'category', 'categories', 'address', 'complete_address', 'open_hours',
  'web_site', 'phone', 'review_count', 'review_rating', 'latitude', 'longitude', 'longtitude', 'status', 'images', 'thumbnail', 'about'];

const text = fs.readFileSync(input, 'utf8').trim();
const rows: any[] = !text ? [] : text.startsWith('[') ? JSON.parse(text) : text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
// Photos customers attached to reviews: keep the image links only, never the review text or names.
const reviewPhotos = (r: any): string[] => [...(r.user_reviews || []), ...(r.user_reviews_extended || [])]
  .flatMap((v: any) => (Array.isArray(v?.Images) ? v.Images : Array.isArray(v?.images) ? v.images : []))
  .filter((u: unknown) => typeof u === 'string').slice(0, 10);
const out = rows.map((r) => {
  const o: Record<string, unknown> = Object.fromEntries(KEEP.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));
  const rp = reviewPhotos(r);
  if (rp.length) o.review_photos = rp;
  return JSON.stringify(o);
});
if (!out.length) { console.error('The scraper returned 0 businesses (blocked or no results). Nothing saved.'); process.exit(1); }
const file = `data/raw/${dayOf()}-${name}.jsonl`;
fs.mkdirSync('data/raw', { recursive: true });
fs.writeFileSync(file, out.join('\n') + (out.length ? '\n' : ''));
console.log(`Saved ${out.length} records to ${file}`);
