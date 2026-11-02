// Builds the search list for the scraper and adds the city to data/config/places.json if it is new.
//   npx tsx scripts/queries.ts --state TX --city "San Antonio" [--services all|plumbers,hvac] [--hoods yes|no] [--specialties yes|no]
//   npx tsx scripts/queries.ts --oldest --existing -> the city whose data is oldest, only the services it already has (scheduled refresh)
// Writes queries.txt and prints NAME=<st>-<city> for the file name of the results.
import fs from 'node:fs';
import { SERVICES, SPECIALTIES } from '../src/data/services';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const PLACES = 'data/config/places.json';
const places = JSON.parse(fs.readFileSync(PLACES, 'utf8'));

let stIn = (arg('--state') || '').trim(), cityIn = (arg('--city') || '').trim();
if (process.argv.includes('--oldest') || !cityIn) {
  const biz: { st: string; city: string; checked: string }[] = fs.existsSync('data/businesses.json') ? JSON.parse(fs.readFileSync('data/businesses.json', 'utf8')) : [];
  const newest: Record<string, string> = {};
  for (const b of biz) { const k = b.st + '/' + b.city; if (!newest[k] || b.checked > newest[k]) newest[k] = b.checked; }
  let all = places.states.flatMap((s: any) => s.cities.map((c: any) => ({ s, c, k: s.slug + '/' + c.slug })));
  if (process.argv.includes('--existing')) { // refresh = only cities with a published list
    const pub = Object.keys((fs.existsSync('data/publish-state.json') ? JSON.parse(fs.readFileSync('data/publish-state.json', 'utf8')) : { lists: {} }).lists || {});
    all = all.filter((x: any) => newest[x.k] && pub.some((k) => k.startsWith(x.k + '/')));
  }
  all.sort((a: any, b: any) => (newest[a.k] || '').localeCompare(newest[b.k] || ''));
  if (!all.length) throw new Error('No cities to refresh yet. Scrape a city first.');
  stIn = all[0].s.abbr; cityIn = all[0].c.name;
  console.error(`Refreshing the city with the oldest data: ${cityIn}, ${stIn} (last scraped ${newest[all[0].k] || 'never'})`);
}

const st = places.states.find((s: any) => s.abbr.toLowerCase() === stIn.toLowerCase() || s.slug === stIn.toLowerCase() || s.name.toLowerCase() === stIn.toLowerCase());
if (!st) throw new Error(`State "${stIn}" is not set up yet. Add it to ${PLACES} (name, abbr, slug, tz) first.`);
let city = st.cities.find((c: any) => c.name.toLowerCase() === cityIn.toLowerCase() || c.slug === slugify(cityIn));
if (!city) {
  const slug = slugify(cityIn);
  if (SERVICES.some((s) => s.slug === slug) || ['pro', 'about', 'how-we-rank'].includes(slug)) throw new Error(`City slug "${slug}" collides with a page name`);
  const name = cityIn.replace(/\b\w/g, (c) => c.toUpperCase());
  city = { slug, name, areaCode: '', aliases: [], lat: 0, lng: 0, neighborhoods: [] };
  st.cities.push(city);
  fs.writeFileSync(PLACES, JSON.stringify(places, null, 1) + '\n');
  console.error(`Added new city ${name}, ${st.abbr} to ${PLACES}. Its center is filled in after the import.`);
}

let want = (arg('--services') || 'all').trim().toLowerCase();
// Scheduled refresh: only re-check services this city already has, so refreshes never add new lists by surprise.
if (process.argv.includes('--existing')) {
  const biz: { st: string; city: string; service: string }[] = fs.existsSync('data/businesses.json') ? JSON.parse(fs.readFileSync('data/businesses.json', 'utf8')) : [];
  // Services with a published list in this city; if none are published yet, the services we have data for.
  const pub: string[] = Object.keys((fs.existsSync('data/publish-state.json') ? JSON.parse(fs.readFileSync('data/publish-state.json', 'utf8')) : { lists: {} }).lists || {});
  const live = [...new Set(pub.filter((k) => k.startsWith(`${st.slug}/${city.slug}/`)).map((k) => k.split('/').pop()!))].filter((x) => SERVICES.some((s) => s.slug === x));
  const have = live.length ? live : [...new Set(biz.filter((b) => b.st === st.slug && b.city === city.slug).map((b) => b.service))];
  if (have.length) { want = have.join(','); console.error(`Refreshing existing services only: ${want}`); }
}
const svcs = want === 'all' ? SERVICES : SERVICES.filter((s) => want.split(/[\s,]+/).includes(s.slug));
if (!svcs.length) throw new Error(`No services matched "${want}". Use "all" or slugs like plumbers,hvac`);
const hoods = (arg('--hoods') || 'yes') !== 'no';
const zips = hoods ? [...new Set<string>(city.neighborhoods.flatMap((h: any) => h.zips))] : [];

const lines: string[] = [];
for (const s of svcs) {
  lines.push(`${s.query} in ${city.name}, ${st.abbr} #!#${st.slug}/${city.slug}/${s.slug}`);
  for (const z of zips) lines.push(`${s.query} in ${z} #!#${st.slug}/${city.slug}/${s.slug}/${z}`);
  // Specialty searches find more specialists, so more specialty pages reach 10 businesses
  if ((arg('--specialties') || 'no') === 'yes') for (const sp of SPECIALTIES[s.slug] || []) lines.push(`${sp.query} in ${city.name}, ${st.abbr} #!#${st.slug}/${city.slug}/${s.slug}/${sp.slug}`);
}
fs.writeFileSync('queries.txt', lines.join('\n') + '\n');
console.error(`Wrote ${lines.length} searches to queries.txt`);
console.log(`NAME=${st.slug}-${city.slug}`);
