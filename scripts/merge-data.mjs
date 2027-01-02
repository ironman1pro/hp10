// After a save clashed: puts this run's own changes on top of the newest version of a data file, record by record,
// so a change somebody else saved in the meantime (an edit in the admin, a fix by hand) is never lost.
//   node scripts/merge-data.mjs <file as this run started> <file as this run left it> <newest file, gets the result>
// Lists are matched by "id", objects by key, two levels deep. If both changed the same record, its fields are merged; the same field: this run wins.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = (x) => Array.isArray(x) && x.every((r) => plain(r) && 'id' in r);
export function merge(base, mine, newest, deep = 2) {
  if (same(mine, base)) return newest;
  if (same(newest, base)) return mine;
  if (list(mine) && list(newest)) {
    const by = (l) => Object.fromEntries((list(l) ? l : []).map((r) => ['#' + r.id, r])); // '#': keeps the order, also for ids that are numbers
    return Object.values(merge(by(base), by(mine), by(newest), deep + 1));
  }
  if (!deep || !plain(mine) || !plain(newest)) return mine;
  const b = plain(base) ? base : {}, out = { ...newest };
  for (const k of new Set([...Object.keys(b), ...Object.keys(mine)])) {
    if (same(mine[k], b[k])) continue; // this run didn't touch it
    if (!(k in mine)) delete out[k]; else out[k] = k in newest ? merge(b[k], mine[k], newest[k], deep - 1) : mine[k];
  }
  return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [was, mine, newest] = process.argv.slice(2), read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
  const m = read(mine), n = read(newest), b = read(was);
  if (m === null) process.exit(0);
  if (n === null) fs.writeFileSync(newest, m);
  else {
    const indent = (m.match(/^[[{]\n( +)/) || [])[1]?.length || 0;
    const x = merge(b ? JSON.parse(b) : undefined, JSON.parse(m), JSON.parse(n));
    // Written the way it was: one record per line (data/photos.json), or indented
    const text = /^\{".*,\n"/.test(m) && plain(x) ? '{' + Object.entries(x).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '}' : JSON.stringify(x, null, indent);
    fs.writeFileSync(newest, text + (m.endsWith('\n') ? '\n' : ''));
  }
}
