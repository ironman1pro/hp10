// Helpers for the weekly update's parallel parts (plain Node, no install needed).
//   node scripts/check-parts.mjs split <parts>                 -> out/parts/part-N.txt from queries.txt; prints the matrix JSON
//   node scripts/check-parts.mjs missing <queries> <results...> -> prints the query lines whose business wasn't found yet
//   node scripts/check-parts.mjs merge <out> <results...>      -> one results file, the verified row for each business
// A business counts as found only when Google returned the same place ID we asked for.
import fs from 'node:fs';

const [cmd, ...args] = process.argv.slice(2);
const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()) : []);
const idOf = (q) => q.split('#!#')[1]?.trim() || '';
function found(files) {
  const ok = new Map();
  for (const f of files) for (const l of lines(f)) {
    try { const r = JSON.parse(l); if (r.place_id && r.place_id === r.input_id) ok.set(r.place_id, l); } catch { /* half-written line */ }
  }
  return ok;
}

if (cmd === 'split') {
  const n = Math.max(1, Number(args[0]) || 10), q = lines('queries.txt');
  fs.mkdirSync('out/parts', { recursive: true });
  const parts = [];
  for (let i = 0; i < n; i++) {
    const mine = q.filter((_, k) => k % n === i); // round-robin, so every part gets a mix of cities
    if (!mine.length) continue;
    fs.writeFileSync(`out/parts/part-${i}.txt`, mine.join('\n') + '\n');
    parts.push(i);
  }
  console.log(JSON.stringify(parts));
} else if (cmd === 'missing') {
  const [queries, ...results] = args, ok = found(results);
  const miss = lines(queries).filter((q) => !ok.has(idOf(q)));
  process.stdout.write(miss.join('\n') + (miss.length ? '\n' : ''));
  console.error(`${ok.size} found, ${miss.length} still to do`);
} else if (cmd === 'merge') {
  const [out, ...results] = args, ok = found(results);
  fs.writeFileSync(out, [...ok.values()].join('\n') + (ok.size ? '\n' : ''));
  console.log(`Merged ${ok.size} verified results into ${out}`);
} else console.log('Usage: check-parts.mjs split <n> | missing <queries> <results...> | merge <out> <results...>');
