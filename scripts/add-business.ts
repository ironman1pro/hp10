// Adds one business from its Google Maps listing (the admin's "Add from Google Maps" button, .github/workflows/add-business.yml).
// It always gets its own page, even when it isn't on a Top 10 (then the page is a plain listing, no rank shown).
//
//   npx tsx scripts/add-business.ts query --input "<Google Maps link, or name and city>"   -> queries.txt
//   npx tsx scripts/add-business.ts pick out/results.json --input "<same>" [--service plumbers]
//        -> data/raw/<today>-added-<name>.jsonl + data/added-businesses.json (then run the import)
// The input comes from the environment (INPUT, SERVICE) when not given as arguments, so the workflow never puts it in a shell command.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SERVICE, serviceForCategory } from '../src/data/services';
import { stateByAbbr, STATES } from '../src/lib/places';
import { dayOf } from '../src/lib/day';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const input = (arg('--input') ?? process.env.INPUT ?? '').trim();
const service = (arg('--service') ?? process.env.SERVICE ?? '').trim();
const today = dayOf();
const FILE = 'data/added-businesses.json';
const isUrl = (s: string) => /^https?:\/\//i.test(s);
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const summary = (text: string) => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n'); console.log(text); };
const out = (k: string, v: string) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v.replace(/\n/g, ' ')}\n`); };
const stop = (why: string): never => { summary(`**Not added:** ${why}`); process.exit(1); };

/** The Google place ID inside a full Google Maps link ("...!19sChIJ...?..." or "place_id:ChIJ..."), if there is one. */
const placeIdIn = (u: string) => (decodeURIComponent(u).match(/(?:!19s|place_id[:=])(ChIJ[\w-]+)/) || [])[1] || '';

const cmd = process.argv[2];
if (!input) stop('No Google Maps link or name was given.');

if (cmd === 'query') {
  let line = input.replace(/\s+/g, ' ');
  if (isUrl(input)) {
    let url = input;
    // Short links (maps.app.goo.gl, goo.gl/maps) point to the full listing: follow them
    if (/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(url)) {
      const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } }).catch(() => null);
      if (!res) stop('Could not open that short Google Maps link. Paste the full link from the address bar instead.');
      url = res!.url;
    }
    if (!/^https:\/\/(www\.)?google\.[a-z.]+\/maps\//i.test(url)) stop('That is not a Google Maps link. Open the business on Google Maps and copy the link.');
    line = url;
  }
  fs.writeFileSync('queries.txt', `${line} #!# added\n`);
  console.log(`Looking up: ${line}`);
} else if (cmd === 'pick') {
  const file = process.argv[3];
  const text = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : '';
  const rows: any[] = !text ? [] : text.startsWith('[') ? JSON.parse(text) : text.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
  if (!rows.length) stop('Google Maps returned nothing for that link or name. Check it opens the business on Google Maps, then try again.');
  const queries = fs.existsSync('queries.txt') ? fs.readFileSync('queries.txt', 'utf8') : '';
  const wantId = placeIdIn(queries) || placeIdIn(input);
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  const nameMatch = (title: string) => { const want = words(isUrl(input) ? '' : input), got = new Set(words(title)); return want.length ? want.filter((w) => got.has(w)).length / want.length : 0; };
  // A link to one listing: that listing. A name: the result whose name matches it best.
  const r = (wantId && rows.find((x) => x.place_id === wantId)) || (isUrl(input) ? rows[0] : rows.slice().sort((a, b) => nameMatch(b.title || '') - nameMatch(a.title || ''))[0]);
  if (!isUrl(input) && nameMatch(r.title || '') < 0.6) stop(`No business named like "${input}" was found. Try the Google Maps link instead.`);
  if (!r.place_id || !r.title) stop('That Google Maps result is not a business listing.');
  if (/permanently|closed/i.test(r.status || '') && !/open/i.test(r.status || '')) stop(`${r.title} is marked as closed on Google.`);
  const ca = r.complete_address || {};
  const st = stateByAbbr(ca.state) || STATES.find((s) => s.name.toLowerCase() === String(ca.state || '').toLowerCase()) || stateByAbbr((String(r.address || '').match(/,\s*([A-Z]{2})\s+\d{5}/) || [])[1] || '');
  if (!st) stop(`${r.title} is in ${ca.state || 'a state'} the site doesn't cover (${STATES.map((s) => s.abbr).join(', ')}).`);
  if (!(ca.city || r.address)) stop(`${r.title} has no address on Google, so it can't be placed in a city.`);
  if (String(r.phone || '').replace(/\D/g, '').length < 10) stop(`${r.title} has no phone number on Google.`);
  const svc = service || [r.category, ...(r.categories || [])].filter(Boolean).map(serviceForCategory).find(Boolean) || '';
  if (!SERVICE[svc]) stop(`Couldn't tell which service ${r.title} is (its Google category is "${r.category || 'none'}"). Pick the service in the admin and add it again.`);

  // Save it like a scrape (only the fields the site uses), then remember it as added
  const name = 'added-' + slugify(r.title);
  fs.mkdirSync('out', { recursive: true });
  fs.writeFileSync('out/added.json', JSON.stringify(r) + '\n');
  execFileSync('npx', ['tsx', 'scripts/ingest.ts', 'out/added.json', name], { stdio: 'inherit' });
  const list: { id: string; name: string; service?: string; link: string; added: string }[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
  const prev = list.find((x) => x.id === r.place_id);
  const next = { id: r.place_id, name: String(r.title).trim(), ...(service ? { service } : {}), link: r.link || input, added: prev?.added || today };
  fs.writeFileSync(FILE, JSON.stringify([...list.filter((x) => x.id !== r.place_id), next], null, 1) + '\n');
  out('NAME', next.name);
  out('ID', next.id);
  summary(`**${prev ? 'Updated' : 'Added'}:** ${next.name} (${SERVICE[svc].title}, ${ca.city || ''}, ${st!.abbr}). Its page goes live with the next site build.`);
} else console.log('Usage: add-business.ts query --input "<link or name>" | pick <results.json> --input "<link or name>" [--service slug]');
