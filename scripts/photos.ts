// Business photos, stored in Cloudflare R2 (served from PHOTO_BASE in src/config.ts).
//
// Google's photo links only work for a short time after a scrape, so the site can't point at them. Instead, right after
// a scrape or a weekly lookup (while the links still work), this downloads each business's photos, makes three sizes
// (WebP: 1200, 800 and 320 px wide) and uploads them to R2 under the business's Google place ID:
//   p/<place id>/<version>/<n>-<width>.webp      e.g. p/ChIJaeep.../m4x9k2/1-800.webp
// data/photos.json records what is stored: { "<place id>": { v: "<version>", n: <how many>, d: "YYYY-MM-DD" } }.
// Pages only show photos recorded there; anything else shows the stock photo for its trade.
//
// Safety: new photos replace old ones only after every new file uploaded. A failed download, or a week when Google shows
// no photos, never removes the photos a business already has. Old versions are deleted after the new one is recorded.
// Refresh: a business gets photos when it has none yet; after that they're refreshed every ~90 days (spread over 4 weeks).
//
//   npx tsx scripts/photos.ts sync <scraper results...> [--need ids.json] [--out part.json]
//        Without --need: the businesses that need photos, from the site data. Without --out: saved into data/photos.json.
//   npx tsx scripts/photos.ts needs [--ids out/asked.json] --out out/photo-needs.json
//   npx tsx scripts/photos.ts merge <part files...>        -> into data/photos.json
// Needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (GitHub secrets). Without them it skips (no error).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { AwsClient } from 'aws4fetch';
import { photosFrom } from '../src/lib/photos';
import { dayOf } from '../src/lib/day';

export type PhotoRec = { v: string; n: number; d: string };
const FILE = 'data/photos.json';
const SIZES = [1200, 800, 320];
const REFRESH_DAYS = 90;
const today = dayOf();

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const readJson = <T>(f: string, fb: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return fb; } };
const writeRecs = (f: string, recs: Record<string, PhotoRec>) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(Object.fromEntries(Object.entries(recs).sort(([a], [b]) => a.localeCompare(b)))).replace(/\},"/g, '},\n"') + '\n');
};
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const ageDays = (d: string) => (Date.parse(today) - Date.parse(d)) / 864e5;

/** Does this business need photos (none yet, or due for the ~90-day refresh)? */
export const needsPhotos = (id: string, rec?: PhotoRec) => !rec || !rec.n || ageDays(rec.d) >= REFRESH_DAYS + (hash(id) % 28);

function readRows(files: string[]): any[] {
  const rows: any[] = [];
  for (const f of files) {
    if (!f || !fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, 'utf8').trim();
    if (!text) continue;
    if (text.startsWith('[')) { try { rows.push(...JSON.parse(text)); } catch { /* skip */ } continue; }
    for (const l of text.split('\n')) { try { if (l.trim()) rows.push(JSON.parse(l)); } catch { /* half-written line */ } }
  }
  return rows;
}
/** Photo links from a scraper row (raw scraper output or a data/raw file). */
function linksOf(r: any): string[] {
  const review_photos = r.review_photos || [...(r.user_reviews || []), ...(r.user_reviews_extended || [])]
    .flatMap((v: any) => (Array.isArray(v?.Images) ? v.Images : Array.isArray(v?.images) ? v.images : [])).filter((u: unknown) => typeof u === 'string');
  return photosFrom({ images: r.images, thumbnail: r.thumbnail, review_photos });
}

/** Which businesses need photos, from the site data: every business with a page, plus ones added in the admin. */
/** Maps each one to what it has stored now (null = nothing), so a machine without the data can replace old versions. */
async function neededFromSite(only?: string[]): Promise<Record<string, PhotoRec | null>> {
  const { model } = await import('../src/lib/model');
  const recs = readJson<Record<string, PhotoRec>>(FILE, {});
  const ids = only || model().pros.map((b) => b.id);
  return Object.fromEntries(ids.filter((id) => id.startsWith('ChIJ') && needsPhotos(id, recs[id])).map((id) => [id, recs[id] || null]));
}

function r2() {
  const { R2_ACCOUNT_ID: acct, R2_ACCESS_KEY_ID: key, R2_SECRET_ACCESS_KEY: secret, R2_BUCKET: bucket } = process.env;
  if (!acct || !key || !secret || !bucket) return null;
  const aws = new AwsClient({ accessKeyId: key, secretAccessKey: secret, service: 's3', region: 'auto' });
  const base = `${process.env.R2_ENDPOINT || `https://${acct}.r2.cloudflarestorage.com`}/${bucket}/`; // R2_ENDPOINT: only for testing
  const call = async (method: string, k: string, body?: Buffer) => {
    for (let t = 0; ; t++) {
      const res = await aws.fetch(base + k, { method, body: body ? new Uint8Array(body) : undefined, headers: body ? { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } : {} })
        .catch((e) => ({ ok: false, status: 0, text: async () => String(e) } as unknown as Response));
      if (res.ok || (method === 'DELETE' && res.status === 404)) return;
      if (t >= 2) throw new Error(`R2 ${method} ${k}: ${res.status} ${(await res.text()).slice(0, 200)}`);
      await new Promise((r) => setTimeout(r, 1000 * (t + 1)));
    }
  };
  return { put: (k: string, b: Buffer) => call('PUT', k, b), del: (k: string) => call('DELETE', k) };
}

async function download(base: string): Promise<Buffer | null> {
  for (let t = 0; t < 3; t++) {
    try {
      const res = await fetch(base + '=s1600', { signal: AbortSignal.timeout(20000) });
      if (res.status === 403 || res.status === 404) return null; // expired or gone: retrying won't help
      if (res.ok && /^image\//.test(res.headers.get('content-type') || '')) {
        const buf = Buffer.from(await res.arrayBuffer());
        return buf.length > 2000 ? buf : null;
      }
    } catch { /* network hiccup: retry */ }
    await new Promise((r) => setTimeout(r, 800 * (t + 1)));
  }
  return null;
}

async function sync(files: string[]) {
  const store = r2();
  if (!store) { console.log('Photos: R2 is not set up (R2_* secrets missing), skipping.'); return; }
  const needFile = arg('--need'), outFile = arg('--out');
  const needMap = needFile ? readJson<Record<string, PhotoRec | null>>(needFile, {}) : await neededFromSite();
  const need = new Set(Object.keys(needMap));
  // Newest row per business (the last one in the files)
  const rows = new Map<string, any>();
  for (const r of readRows(files)) if (r.place_id && need.has(r.place_id)) rows.set(r.place_id, r);
  const todo = [...rows.keys()];
  console.log(`Photos: ${need.size} businesses need photos, ${todo.length} found in these results.`);
  const updates: Record<string, PhotoRec> = {};
  const n = { stored: 0, photos: 0, none: 0, failed: 0 };
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const id = todo[next++];
      const links = linksOf(rows.get(id));
      const prev = needMap[id];
      if (!links.length) { if (!prev?.n) updates[id] = { v: '', n: 0, d: today }; n.none++; continue; }
      const v = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      let count = 0;
      try {
        for (const link of links) {
          const img = await download(link);
          if (!img) continue;
          const i = count + 1;
          for (const w of SIZES) {
            const webp = await sharp(img).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: w <= 320 ? 70 : 74 }).toBuffer();
            await store.put(`p/${id}/${v}/${i}-${w}.webp`, webp);
          }
          count++;
        }
      } catch (e) {
        console.log(`  ${id}: upload failed (${(e as Error).message}); keeping what it had.`);
        n.failed++; continue;
      }
      if (!count) { n.failed++; continue; } // links already expired: keep what it had, try again next week
      updates[id] = { v, n: count, d: today };
      n.stored++; n.photos += count;
      // The new photos are stored: remove the old version
      if (prev?.v && prev.n) for (let i = 1; i <= prev.n; i++) for (const w of SIZES) await store.del(`p/${id}/${prev.v}/${i}-${w}.webp`).catch(() => {});
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(`Photos: stored ${n.photos} photos for ${n.stored} businesses · ${n.none} have no photos on Google · ${n.failed} couldn't be downloaded (tried again next time).`);
  if (outFile) writeRecs(outFile, updates);
  else writeRecs(FILE, { ...readJson<Record<string, PhotoRec>>(FILE, {}), ...updates });
}

const [cmd, ...rest] = process.argv.slice(2);
const files = rest.filter((x, i) => !x.startsWith('--') && !rest[i - 1]?.startsWith('--'));
if (cmd === 'sync') await sync(files);
else if (cmd === 'needs') {
  const idsFile = arg('--ids');
  const need = await neededFromSite(idsFile ? readJson<string[]>(idsFile, []) : undefined);
  const out = arg('--out') || 'out/photo-needs.json';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(need));
  console.log(`Photos: ${Object.keys(need).length} businesses need photos.`);
} else if (cmd === 'merge') {
  const recs = readJson<Record<string, PhotoRec>>(FILE, {});
  let k = 0;
  for (const f of files) for (const [id, r] of Object.entries(readJson<Record<string, PhotoRec>>(f, {}))) {
    if (!r.n && recs[id]?.n) continue; // never replace stored photos with "none"
    recs[id] = r; k++;
  }
  writeRecs(FILE, recs);
  console.log(`Photos: ${k} businesses updated in ${FILE}.`);
} else console.log('Usage: photos.ts sync <results...> [--need f] [--out f] | needs [--ids f] --out f | merge <parts...>');
