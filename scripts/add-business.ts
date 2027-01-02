// Adds one business from its Google Maps listing (the admin's "Add from Google Maps" button, .github/workflows/add-business.yml).
// It always gets its own page, even when it isn't on a Top 10 (then the page is a plain listing, no rank shown).
//
//   npx tsx scripts/add-business.ts query --input "<Google Maps link, or name and city>"   -> queries.txt
//   npx tsx scripts/add-business.ts pick out/results.json --input "<same>" [--service plumbers] [--service-area yes --serves '<json>']
//        -> data/raw/<today>-added-<name>.jsonl + data/added-businesses.json (then run the import)
// CHECK=1 (requests from the public form): also looks for signs that someone should look first (src/lib/listing-checks.ts).
// The input comes from the environment (INPUT, SERVICE) when not given as arguments, so the workflow never puts it in a shell command.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { SHORT, cleanLink, linkRef, lookupFor, choose, withoutStreet, type LinkRef } from '../src/lib/maps-link';
import { homeOf, realArea, nearestCity, type Home } from '../src/lib/us-cities';
import { doubts, optionsFrom } from '../src/lib/listing-checks';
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
const check = process.env.CHECK === '1';
const today = dayOf();
const FILE = 'data/added-businesses.json';
const REF = 'added-ref.json'; // what the link says about the business. Scratch, outside data/ so it is never committed
const isUrl = (s: string) => /^https?:\/\//i.test(s);
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const summary = (text: string) => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n'); console.log(text); };
const out = (k: string, v: string) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v.replace(/\n/g, ' ')}\n`); };
/** `code` says what would fix it (scripts/listing-requests.ts passes it on): address | link | phone | service | closed | blocked | area | retry,
 *  or what should happen instead: pick (several businesses fit) | review (a person should look first). */
function stop(why: string, code: string): never { summary(`**Not added:** ${why}`); console.log(`code=${code}`); process.exit(1); }

const cmd = process.argv[2];
if (!input) stop('No Google Maps link or name was given.', 'link');

if (cmd === 'query') {
  let line = input.replace(/\s+/g, ' '), ref: LinkRef = { placeId: '', cid: '', kg: '', query: line, place: false };
  if (isUrl(cleanLink(input))) {
    let url = cleanLink(input);
    // Short links point to the full listing: follow them. maps.app.goo.gl and goo.gl/maps lead to Google Maps;
    // share.google, g.co/kgs and search.app (the Share button on a Google business profile) usually lead to a
    // Google search for the business, which is turned into a Google Maps search for its name.
    if (SHORT.test(url)) {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' } }).catch(() => null);
      if (!res) stop('Google didn\'t open that short link.', 'retry');
      url = res!.url;
      // Google's "unusual traffic" and cookie-consent pages keep the real address in ?continue=
      try { const c = new URL(url).searchParams.get('continue'); if (c && /^https:\/\/(www\.|maps\.)?google\./i.test(c)) url = c; } catch {}
      console.log(`The short link leads to: ${url}`);
    }
    line = lookupFor(url).replace(/\s+/g, ' ');
    if (!line) stop('That link doesn\'t open a business on Google Maps. Open your business on Google Maps, tap Share, then Copy link.', 'link');
    ref = linkRef(url);
  }
  fs.writeFileSync('queries.txt', `${line} #!# added\n`);
  fs.writeFileSync(REF, JSON.stringify(ref));
  console.log(`Looking up: ${line}`);
} else if (cmd === 'pick') {
  const file = process.argv[3];
  const text = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : '';
  const rows: any[] = !text ? [] : text.startsWith('[') ? JSON.parse(text) : text.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
  if (!rows.length) stop('Google Maps returned nothing for that link or name. Check it opens the business on Google Maps, then try again.', 'retry');
  const ref: LinkRef = fs.existsSync(REF) ? JSON.parse(fs.readFileSync(REF, 'utf8')) : linkRef(cleanLink(input));
  const got = choose(rows, ref);
  if ('why' in got) {
    // The owner picks from the businesses that we could list (scripts/listing-requests.ts passes them on)
    const options = check && got.why === 'several' ? optionsFrom(rows) : [];
    if (options.length) { console.log(`options=${JSON.stringify(options)}`); stop('Several businesses fit this link.', 'pick'); }
    stop(got.why === 'several' ? 'That link opens a search with several businesses, so we can\'t tell which one is yours. Open your own business on Google Maps, tap Share, then Copy link.'
    : `We couldn't find ${ref.query ? `a business named like "${ref.query.slice(0, 80)}"` : 'the business of that link'} on Google Maps. Open your own business there, tap Share, then Copy link.`, 'link');
  }
  let r = got.row;
  if (!r.title) stop('Google Maps didn\'t show the full listing.', 'retry');
  if (!r.category && !r.phone) stop(`That link opens "${r.title}" on Google Maps, which is a place or an address, not a business profile. Search for your business name there, tap Share, then Copy link.`, 'link');
  if (!r.place_id) stop('Google Maps didn\'t show the full listing.', 'retry');
  // Admin Remove hides the listing. Adding it again clears that hide. A block stays, until someone restores it in the admin.
  const overrides: Record<string, Override> = fs.existsSync('data/overrides.json') ? JSON.parse(fs.readFileSync('data/overrides.json', 'utf8')) : {};
  const held = overrides[r.place_id], approved = process.env.APPROVED === '1';
  if (blocked(held) && !check) stop(`${r.title} was blocked from the site. Restore it in the admin if it should come back.`, 'blocked');
  const unhide = () => {
    if (!held?.hide) return;
    const { hide: _hide, off: _off, ...rest } = held;
    const kept = Object.keys(rest).some((k) => k !== 'at');
    if (kept) overrides[r.place_id] = { ...rest, at: today }; else delete overrides[r.place_id];
    fs.writeFileSync('data/overrides.json', JSON.stringify(Object.fromEntries(Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
  };
  if (/permanently|closed/i.test(r.status || '') && !/open/i.test(r.status || '')) stop(`${r.title} is marked as closed on Google. If that's wrong, reopen it in your Google profile, then send it again.`, 'closed');
  const ca = r.complete_address || {};
  const st = stateByAbbr(ca.state) || STATES.find((s) => s.name.toLowerCase() === String(ca.state || '').toLowerCase()) || stateByAbbr((String(r.address || '').match(/,\s*([A-Z]{2})\s+\d{5}/) || [])[1] || '');
  // Google shows no address at all: a business that goes to its customers and hides it. The places its owner serves tell the city.
  const hidden = !st && !String(r.address || '').trim() && !ca.city && (!ca.country || /^(us|usa|united states)$/i.test(ca.country));
  const lat = Number(r.latitude) || 0, lng = Number(r.longitude ?? r.longtitude) || 0;
  const read = servesRaw ? parseArea(servesRaw) : { cities: [], states: [] };
  if (typeof read === 'string') stop(read, 'area');
  const asked = realArea(read); // made-up city names are dropped
  let homeCity: Home | null = null;
  if (hidden) {
    const before = (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) as { id: string; home?: Home }[] : []).find((x) => x.id === r.place_id)?.home || null;
    homeCity = homeOf(asked, lat, lng) || before;
    if (!homeCity) stop(`${r.title} hides its address on Google, which is fine. Choose "I go to my customers" and add the cities you serve, so we know where you are.`, 'address');
  } else if (!st) stop(`${r.title} isn't in the US on Google Maps. We only list US businesses.`, 'area');
  if (String(r.phone || '').replace(/\D/g, '').length < 10) stop(`${r.title} has no phone number on Google. Add one in your Google profile, then send it again.`, 'phone');
  const svc = service || [r.category, ...(r.categories || [])].filter(Boolean).map(serviceForCategory).find(Boolean) || '';
  if (!SERVICE[svc]) stop(`Couldn't tell which service ${r.title} is (its Google category is "${r.category || 'none'}"). Pick the service in the admin and add it again.`, 'service');
  // A person looks first when something doesn't add up. Everything else is automatic.
  if (check && !approved) {
    const why = doubts({ id: r.place_id, name: r.title, phone: r.phone, lat, lng, area: serviceArea ? asked : null });
    if (why) {
      const spot = nearestCity(lat, lng);
      console.log(`info=${JSON.stringify({ place: r.place_id, phone: String(r.phone).replace(/\D/g, '').slice(-10), name: String(r.title).trim(), link: r.link || '', near: spot ? `${spot.name}, ${spot.st.toUpperCase()}` : '' })}`);
      stop(why, 'review');
    }
  }
  unhide();

  // Save it like a scrape (only the fields the site uses), then remember it as added
  // Two businesses can share a name, also on the same day: the end of the file name tells them apart
  const name = `added-${slugify(r.title)}-${createHash('sha1').update(r.place_id).digest('hex').slice(0, 6)}`;
  fs.mkdirSync('out', { recursive: true });
  const list: { id: string; name: string; service?: string; link: string; added: string; serviceArea?: boolean; servesCities?: { city: string; st: string }[]; servesStates?: string[]; home?: Home }[] = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
  const prev = list.find((x) => x.id === r.place_id);
  const hide = serviceArea || !!prev?.serviceArea || !!homeCity;
  if (hide && !homeCity) { r = withoutStreet(r); Object.assign(ca, r.complete_address); }
  fs.writeFileSync('out/added.json', JSON.stringify(r) + '\n');
  execFileSync('npx', ['tsx', 'scripts/ingest.ts', 'out/added.json', name], { stdio: 'inherit' });
  const where = homeCity ? STATES.find((s) => s.slug === homeCity.st)! : st!, town = homeCity?.city || String(ca.city || '');
  const cityHit = cityByName(where, town);
  const home = defaultArea({ st: where.slug, city: cityHit?.slug || slugify(town || 'area') });
  let area: ServeArea = home;
  if (asked.cities.length || asked.states.length) area = asked;
  else if (prev?.servesCities?.length || prev?.servesStates?.length) area = { cities: prev.servesCities || [], states: prev.servesStates || [] };
  if (hide && !area.cities.length && !area.states.length) area = home;
  const next = { id: r.place_id, name: String(r.title).trim(), ...(service ? { service } : {}), link: r.link || (hide ? '' : input), added: prev?.added || today, ...(hide ? { serviceArea: true, servesCities: area.cities, servesStates: area.states } : {}), ...(homeCity ? { home: homeCity } : {}) };
  fs.writeFileSync(FILE, JSON.stringify([...list.filter((x) => x.id !== r.place_id), next], null, 1) + '\n');
  out('NAME', next.name);
  out('ID', next.id);
  summary(`**${prev ? 'Updated' : 'Added'}:** ${next.name} (${SERVICE[svc].title}, ${town}, ${where.abbr}). Its page goes live with the next site build.`);
} else console.log('Usage: add-business.ts query --input "<link or name>" | pick <results.json> --input "<link or name>" [--service slug]');
