// Branded share images (1200x630 JPG) for social links: Facebook, X, iMessage, Slack...
//   npx tsx scripts/share-cards.ts          -> makes the missing ones in public/share/
//   npx tsx scripts/share-cards.ts --all    -> remakes all of them
// One per city list, one per city, one per trade (also used by neighborhood/specialty lists) and one for the home page.
// No ratings on the cards, so they never go out of date. Pages without a card fall back to the trade card.
import fs from 'node:fs';
import sharp from 'sharp';
import { model } from '../src/lib/model';
import { STATES } from '../src/lib/places';
import { SERVICES } from '../src/data/services';

const OUT = 'public/share';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const F = "Inter, 'DejaVu Sans', Arial, sans-serif";

function star(cx: number, cy: number, r: number, fill: string) {
  let d = '';
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.42 : r, a = ((-90 + i * 36) * Math.PI) / 180; d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`; }
  return `<path d="${d}Z" fill="${fill}"/>`;
}

/** The card: gold TOP 10 ribbon on the left, the list name on the right, brand at the bottom. */
function card(line1: string, line2: string) {
  const fit = (t: string, max: number, w: number) => Math.min(max, Math.floor(w / (t.length * 0.56)));
  const s1 = fit(line1, 84, 720), s2 = fit(line2, 52, 720);
  const stars = [0, 1, 2, 3, 4].map((i) => star(95 + i * 38, 470, 15, '#14212B')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E3140"/><stop offset="1" stop-color="#0B1318"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE48A"/><stop offset=".5" stop-color="#FFC400"/><stop offset="1" stop-color="#D99A00"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#bg)"/>
<path d="M0 0H330L380 315L330 630H0Z" fill="url(#g)"/>
<text x="171" y="215" text-anchor="middle" font-family="${F}" font-weight="900" font-size="52" letter-spacing="8" fill="#14212B">TOP</text>
<text x="166" y="405" text-anchor="middle" font-family="${F}" font-weight="900" font-size="200" letter-spacing="-10" fill="#14212B">10</text>
${stars}
<text x="440" y="170" font-family="${F}" font-weight="700" font-size="26" letter-spacing="4" fill="#FFC400">RANKED BY REAL REVIEWS</text>
<text x="440" y="${170 + 40 + s1}" font-family="${F}" font-weight="800" font-size="${s1}" letter-spacing="-1" fill="#FFFFFF">${esc(line1)}</text>
<text x="440" y="${170 + 40 + s1 + 20 + s2}" font-family="${F}" font-weight="500" font-size="${s2}" fill="#B9C6CC">${esc(line2)}</text>
<line x1="440" y1="480" x2="1120" y2="480" stroke="#FFFFFF" stroke-opacity=".15" stroke-width="2"/>
<text x="440" y="545" font-family="${F}" font-weight="900" font-size="46" fill="#FFFFFF">HomePros<tspan fill="#FFC400">10</tspan></text>
<text x="1120" y="545" text-anchor="end" font-family="${F}" font-weight="500" font-size="28" fill="#8FA0A9">homepros10.com</text>
</svg>`;
}

const all = process.argv.includes('--all');
fs.mkdirSync(OUT, { recursive: true });
const jobs: [string, string, string][] = [['home', 'The 10 best home pros', 'in your city and neighborhood']];
for (const s of SERVICES) jobs.push([`svc-${s.slug}`, `10 Best ${s.title}`, 'near you']);
const m = model();
for (const st of STATES) for (const c of st.cities) {
  if (!m.live.some((l) => l.city === c)) continue;
  jobs.push([`${st.slug}-${c.slug}`, 'Top home service pros', `in ${c.name}, ${st.abbr}`]);
  for (const s of SERVICES) if (m.liveSet.has(`${st.slug}/${c.slug}/${s.slug}`)) jobs.push([`${st.slug}-${c.slug}-${s.slug}`, `Best ${s.title}`, `in ${c.name}, ${st.abbr}`]);
}
let made = 0;
for (const [name, a, b] of jobs) {
  const file = `${OUT}/${name}.jpg`;
  if (!all && fs.existsSync(file)) continue;
  await sharp(Buffer.from(card(a, b))).jpeg({ quality: 82, mozjpeg: true }).toFile(file);
  made++;
}
console.log(`Share cards: ${made} made, ${jobs.length} in total (${OUT}/)`);
