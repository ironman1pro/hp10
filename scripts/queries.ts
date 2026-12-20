// Builds the search list for the scraper and adds the city to data/config/places.json if it is new.
//   npx tsx scripts/queries.ts --state TX --city "San Antonio" [--services all|plumbers,hvac] [--hoods yes|no] [--specialties yes|no]
// Writes queries.txt and prints NAME=<st>-<city> for the file name of the results.
import fs from 'node:fs';
import { SERVICES, SPECIALTIES } from '../src/data/services';
import { aliasOf } from '../src/data/city-aliases';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const PLACES = 'data/config/places.json';
const places = JSON.parse(fs.readFileSync(PLACES, 'utf8'));

const stIn = (arg('--state') || '').trim();
let cityIn = (arg('--city') || '').trim();
if (!stIn || !cityIn) throw new Error('Give a state and a city: --state TX --city "San Antonio"');

const st = places.states.find((s: any) => s.abbr.toLowerCase() === stIn.toLowerCase() || s.slug === stIn.toLowerCase() || s.name.toLowerCase() === stIn.toLowerCase());
if (!st) throw new Error(`State "${stIn}" is not set up yet. Add it to ${PLACES} (name, abbr, slug, tz) first.`);
// Another name for a city ("Manhattan" is New York, "Van Nuys" is Los Angeles): scrape the city itself
const owner = aliasOf(st.slug, cityIn);
if (owner) { console.error(`"${cityIn}" is part of ${owner}: scraping ${owner}.`); cityIn = owner; }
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

const want = (arg('--services') || 'all').trim().toLowerCase();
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
