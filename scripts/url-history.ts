// Records every URL the site has published, with where to send visitors if it ever disappears.
// data/url-history.json: { "/pro/x/": ["/tx/austin/plumbers/", "/tx/austin/", "/tx/"] }
// Run before committing data (the workflows do this). scripts/write-redirects.ts turns it into 301s at build time.
import fs from 'node:fs';
import { allPages } from '../src/lib/render';
import { model } from '../src/lib/model';
import { SERVICE } from '../src/data/services';

const FILE = 'data/url-history.json';
const hist: Record<string, string[]> = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const u = (segs: string[]) => '/' + segs.join('/') + '/';

function chain(segs: string[]): string[] {
  if (segs[0] === 'pro') {
    const b = model().pros.find((x) => x.slug === segs[1]);
    const r = b && model().ranksBy.get(b.id);
    if (!b) return [];
    // Not on a Top 10 (added in the admin): its city's list for the trade, or the city, then the state
    if (!r?.length) return [u([b.st, b.city, b.service]), u([b.st, b.city]), u([b.st])];
    const list = r[0].list.key.split('/');
    return [u(list), ...chain(list)];
  }
  if (segs.length === 1) return []; // state hub or service hub -> home
  const svc = SERVICE[segs[segs.length - 1]];
  if (segs.length === 4 && !SERVICE[segs[3]]) return [u(segs.slice(0, 3)), u(segs.slice(0, 2)), u([segs[0]])]; // 24-hour or specialty list
  if (segs.length === 4) return [u([segs[0], segs[1], segs[3]]), u(segs.slice(0, 3)), u(segs.slice(0, 2)), u([segs[0]])]; // neighborhood list
  if (segs.length === 3 && svc) return [u(segs.slice(0, 2)), u([segs[0], segs[2]]), u([segs[0]])]; // city list
  if (segs.length === 3) return [u(segs.slice(0, 2)), u([segs[0]])]; // neighborhood hub
  if (segs.length === 2 && svc) return [u([segs[1]]), u([segs[0]])]; // state + service
  return [u([segs[0]])]; // city hub
}

let added = 0;
for (const p of allPages()) {
  const key = u(p.segs);
  if (!hist[key]) added++;
  hist[key] = chain(p.segs);
}
fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(hist).sort()), null, 0).replace(/\],"/g, '],\n"') + '\n');
console.log(`URL history: ${Object.keys(hist).length} URLs recorded (${added} new).`);
