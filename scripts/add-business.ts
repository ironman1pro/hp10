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
import { stateByAbbr, STATES, cityByName } from '../src/lib/places';
import { dayOf } from '../src/lib/day';
import { parseArea, defaultArea, type ServeArea } from '../src/lib/service-area';
import { blocked, type Override } from '../src/lib/override';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const input = (arg('--input') ?? process.env.INPUT ?? '').trim();
const service = (arg('--service') ?? process.env.SERVICE ?? '').trim();
const serviceArea = /^(1|yes|true|on)$/i.test((arg('--service-area') ?? process.env.SERVICE_AREA ?? '').trim());
const servesRaw = (arg('--serves') ?? process.env.SERVES ?? '').trim();
const today = dayOf();
const FILE = 'data/added-businesses.json';
const KGMID = 'added-kgmid.txt'; // scratch, outside data/ so it is never committed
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
    // Short links point to the full listing: follow them. maps.app.goo.gl and goo.gl/maps lead to Google Maps;
    // share.google, g.co/kgs and search.app (the Share button on a Google business profile) usually lead to a
    // Google search for the business, which is turned into a Google Maps search for its name below.
    if (/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|share\.google|g\.co\/kgs|search\.app)\//i.test(url)) {
      const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' } }).catch(() => null);
      if (!res) stop('Could not open that short link. Open the business on Google Maps and copy the link from the address bar instead.');
      url = res!.url;
      // Google's "unusual traffic" and cookie-consent pages keep the real address in ?continue=
      try { const c = new URL(url).searchParams.get('continue'); if (c && /^https:\/\/(www\.)?google\./i.test(c)) url = c; } catch {}
      console.log(`The short link leads to: ${url}`);
    }
    if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps\//i.test(url)) line = url;
    else {
      // A Google search page for the business (from a share link): search Google Maps for the same words
      let q = '';
      try { const u = new URL(url); q = /(^|\.)google\.[a-z.]+$/i.test(u.hostname) ? (u.searchParams.get('q') || '').trim() : ''; } catch {}
      if (!q) stop('That link doesn\'t lead to a Google Maps listing. Open the business on Google Maps and copy the link from the address bar.');
      line = q.replace(/\s+/g, ' ');
      // The search page names Google's id for the business (kgmid=/g/…). Maps links carry the same id
      // (…!16s%2Fg%2F…), so pick can find the exact listing among same-named results.
      try { const k = new URL(url).searchParams.get('kgmid') || ''; if (/^\/g\/\w+$/.test(k)) fs.writeFileSync(KGMID, k); } catch {}
    }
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
  const kg = fs.existsSync(KGMID) ? fs.readFileSync(KGMID, 'utf8').trim() : '';
  const byKg = kg ? rows.find((x) => (decodeURIComponent(String(x.link || '')).match(/!16s(\/g\/\w+)/) || [])[1] === kg) : undefined;
  // What was searched: the link itself, or the business name a share link led to
  const looked = queries.split(' #!#')[0].trim();
  const byName = looked && !isUrl(looked) ? looked : isUrl(input) ? '' : input;
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  const nameMatch = (title: string) => { const want = words(byName), got = new Set(words(title)); return want.length ? want.filter((w) => got.has(w)).length / want.length : 0; };
  // A link to one listing: that listing. A name: the result whose name matches it best.
  const r = (wantId && rows.find((x) => x.place_id === wantId)) || byKg || (!byName ? rows[0] : rows.slice().sort((a, b) => nameMatch(b.title || '') - nameMatch(a.title || ''))[0]);
  if (byName && !byKg && nameMatch(r.title || '') < 0.6) stop(`No business named like "${byName}" was found. Try the Google Maps link instead.`);
  if (!r.place_id || !r.title) stop('That Google Maps result is not a business listing.');
  // Admin Remove hides the listing. Adding it again clears that hide. A block stays, until someone restores it in the admin.
  const overrides: Record<string, Override> = fs.existsSync('data/overrides.json') ? JSON.parse(fs.readFileSync('data/overrides.json', 'utf8')) : {};
  const held = overrides[r.place_id];
  if (blocked(held)) stop(`${r.title} was blocked from the site. Restore it in the admin if it should come back.`);
  if (held?.hide) {
    const { hide: _hide, off: _off, ...rest } = held;
    const kept = Object.keys(rest).some((k) => k !== 'at');
    if (kept) overrides[r.place_id] = { ...rest, at: today }; else delete overrides[r.place_id];
    fs.writeFileSync('data/overrides.json', JSON.stringify(Object.fromEntries(Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
  }
  if (/permanently|closed/i.test(r.status || '') && !/open/i.test(r.status || '')) stop(`${r.title} is marked as closed on Google.`);
  const ca = r.complete_address || {};
  const st = stateByAbbr(ca.state) || STATES.find((s) => s.name.toLowerCase() === String(ca.state || '').toLowerCase()) || stateByAbbr((String(r.address || '').match(/,\s*([A-Z]{2})\s+\d{5}/) || [])[1] || '');
  if (!st) stop(`${r.title} doesn't have a US address on Google Maps. We only list US businesses with a US address on Google Maps.`);
  if (!(ca.city || r.address)) stop(`${r.title} has no address on Google Maps, so it can't be added. We only list businesses with a US address on Google Maps.`);
  if (String(r.phone || '').replace(/\D/g, '').length < 10) stop(`${r.title} has no phone number on Google.`);
  const svc = service || [r.category, ...(r.categories || [])].filter(Boolean).map(serviceForCategory).find(Boolean) || '';
  if (!SERVICE[svc]) stop(`Couldn't tell which service ${r.title} is (its Google category is "${r.category || 'none'}"). Pick the service in the admin and add it again.`);

  // Save it like a scrape (only the fields the site uses), then remember it as added
  const name = 'added-' + slugify(r.title);
  fs.mkdirSync('out', { recursive: true });
  fs.writeFileSync('out/added.json', JSON.stringify(r) + '\n');
  execFileSync('npx', ['tsx', 'scripts/ingest.ts', 'out/added.json', name], { stdio: 'inherit' });
  const list: { id: string; name: string; service?: string; link: string; added: string; serviceArea?: boolean; servesCities?: { city: string; st: string }[]; servesStates?: string[] }[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
  const prev = list.find((x) => x.id === r.place_id);
  const hide = serviceArea || !!prev?.serviceArea;
  const cityHit = cityByName(st!, String(ca.city || '')) ;
  const home = defaultArea({ st: st!.slug, city: cityHit?.slug || slugify(String(ca.city || 'area')) });
  let area: ServeArea = home;
  if (servesRaw) { const parsed = parseArea(servesRaw); if (typeof parsed === 'string') stop(parsed); area = parsed.cities.length || parsed.states.length ? parsed : home; }
  else if (prev?.servesCities?.length || prev?.servesStates?.length) area = { cities: prev.servesCities || [], states: prev.servesStates || [] };
  if (hide && !area.cities.length && !area.states.length) area = home;
  const next = { id: r.place_id, name: String(r.title).trim(), ...(service ? { service } : {}), link: r.link || input, added: prev?.added || today, ...(hide ? { serviceArea: true, servesCities: area.cities, servesStates: area.states } : {}) };
  fs.writeFileSync(FILE, JSON.stringify([...list.filter((x) => x.id !== r.place_id), next], null, 1) + '\n');
  out('NAME', next.name);
  out('ID', next.id);
  summary(`**${prev ? 'Updated' : 'Added'}:** ${next.name} (${SERVICE[svc].title}, ${ca.city || ''}, ${st!.abbr}). Its page goes live with the next site build.`);
} else console.log('Usage: add-business.ts query --input "<link or name>" | pick <results.json> --input "<link or name>" [--service slug]');
