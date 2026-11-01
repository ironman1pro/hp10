// Writes fake businesses to data/raw/ in the same format the scraper produces, so the site can be previewed.
// Delete data/raw/*sample* once real scraped files are in.
import fs from 'node:fs';
import { SERVICES } from '../src/data/services';
import { STATES } from '../src/lib/places';

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed: string) { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const SURN = ['Hartwell', 'Okafor', 'Delgado', 'Brennan', 'Nakamura', 'Castellano', 'Whitfield', 'Moreau', 'Lindqvist', 'Abernathy', 'Reyes', 'Calloway', 'Voss', 'Pruitt', 'Tanaka', 'Beaumont', 'Sorensen', 'Mallory', 'Fontaine', 'Duarte', 'Kowalski', 'Banerjee', 'Thornton', 'Alvarez', 'Greer', 'Holloway', 'Mendoza', 'Ashby', 'Quinlan', 'Romero', 'Stroud', 'Iverson', 'Petrakis', 'Whitaker', 'Ngata', 'Barlow'];
const ADJ = ['Premier', 'Summit', 'Reliable', 'Cornerstone', 'Evergreen', 'Pioneer', 'Keystone', 'Trusty', 'Metro', 'Bright', 'Ironwood', 'Clearwater', 'Blue Ribbon', 'Northstar', 'Heritage', 'Redline'];
const STREETS = ['Oak Ridge Rd', 'Commerce St', 'Industrial Blvd', 'Maple Ave', 'Ranch Rd', 'Mill Creek Dr', 'Market St', 'Harbor Way', 'Cedar Ln', 'Foundry Pkwy', 'Elm St', 'Lakeview Dr'];
const BASE: Record<string, string[]> = {
  plumbers: ['Plumbing', 'Plumbing & Drain', 'Plumbing Co.', 'Rooter'], electricians: ['Electric', 'Electrical Services', 'Electric Co.', 'Electrical'],
  hvac: ['Heating & Air', 'Air Conditioning', 'Climate Control', 'HVAC'], roofers: ['Roofing', 'Roofing & Restoration', 'Roofing Co.', 'Roof Systems'],
  landscapers: ['Landscaping', 'Lawn & Garden', 'Outdoor Design', 'Landscape Co.'], 'house-cleaners': ['Cleaning', 'Cleaning Co.', 'Maid Service', 'Home Cleaning'],
  painters: ['Painting', 'Painting Co.', 'Paint & Finish', 'Painters'], 'pest-control': ['Pest Control', 'Pest Solutions', 'Exterminating', 'Pest Management'],
  'garage-doors': ['Garage Doors', 'Garage Door Repair', 'Overhead Doors', 'Door Co.'], movers: ['Moving', 'Moving & Storage', 'Movers', 'Moving Co.'],
};
const CATEGORY: Record<string, string> = {
  plumbers: 'Plumber', electricians: 'Electrician', hvac: 'HVAC contractor', roofers: 'Roofing contractor', landscapers: 'Landscaper',
  'house-cleaners': 'House cleaning service', painters: 'Painter', 'pest-control': 'Pest control service', 'garage-doors': 'Garage door supplier', movers: 'Moving company',
};
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = [
  { d: 5, t: '8 AM–5 PM' }, { d: 6, t: '7 AM–6 PM' }, { d: 6, t: '8 AM–8 PM' }, { d: 7, t: '7 AM–7 PM' }, { d: 5, t: '7:30 AM–4:30 PM' },
];

const out: string[] = [];
for (const st of STATES) for (const city of st.cities) for (const s of SERVICES) {
  const r = rng(`${st.slug}|${city.slug}|${s.slug}`);
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const used = new Set<string>();
  const areas = [...city.neighborhoods.map((h) => ({ h, n: r() < 0.15 ? 5 + Math.floor(r() * 4) : 10 + Math.floor(r() * 4) })), { h: null, n: 8 }];
  for (const { h, n } of areas) {
    for (let k = 0, guard = 0; k < n && guard < 300; guard++) {
      const sur = pick(SURN), base = pick(BASE[s.slug]);
      const name = pick([`${sur} ${base}`, `${sur} ${base}`, `${sur} & Sons ${base}`, `${pick(ADJ)} ${base}`, `${(h || city).name} ${base}`, `${city.name} ${base}`]);
      if (used.has(name)) continue;
      used.add(name); k++;
      const h24 = s.emerg && r() < 0.35;
      const hrs = pick(HOURS);
      const open_hours = Object.fromEntries(DAYS.map((d, i) => [d, [h24 ? 'Open 24 hours' : i < hrs.d ? hrs.t : 'Closed']]));
      // City-wide businesses sit ~4-8 miles out so they don't fall into a neighborhood
      const ang = r() * Math.PI * 2, dist = h ? r() * 0.008 : 0.06 + r() * 0.06;
      const lat = (h ? h.lat : city.lat) + Math.sin(ang) * dist, lng = (h ? h.lng : city.lng) + Math.cos(ang) * dist;
      const zip = h ? h.zips[0] : String(Number(city.neighborhoods[0]?.zips[0] || '10000') + 30 + Math.floor(r() * 9));
      const street = `${100 + Math.floor(r() * 9800)} ${pick(STREETS)}`;
      const id = 'sample-' + hash(`${st.slug}${city.slug}${s.slug}${name}`).toString(36);
      out.push(JSON.stringify({
        input_id: `${st.slug}/${city.slug}/${s.slug}`, link: '', title: name, category: CATEGORY[s.slug], categories: [CATEGORY[s.slug]],
        address: `${street}, ${city.name}, ${st.abbr} ${zip}`, open_hours,
        web_site: '', phone: `(${city.areaCode}) 555-01${String(Math.floor(r() * 100)).padStart(2, '0')}`,
        review_count: Math.floor(20 + Math.pow(r(), 2) * 1200), review_rating: Math.round((4.4 + r() * 0.6) * 10) / 10,
        latitude: +lat.toFixed(5), longitude: +lng.toFixed(5), status: '', place_id: id,
        complete_address: { street, city: city.name, postal_code: zip, state: st.abbr, country: 'US' },
      }));
    }
  }
}
fs.mkdirSync('data/raw', { recursive: true });
fs.writeFileSync('data/raw/2026-11-01-sample.jsonl', out.join('\n') + '\n');
console.log(`Wrote ${out.length} sample businesses to data/raw/2026-11-01-sample.jsonl`);
