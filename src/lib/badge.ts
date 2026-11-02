// "Top 10" badges as SVG. Business owners put them on their website, linking back to their list.
// Three styles: dark and light (horizontal, 300x104) and seal (round, 180x180). System fonts only, so they render anywhere.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
// One family everywhere (system fonts only: a badge is an <img>, so it can't load web fonts)
const F = "'Helvetica Neue',Helvetica,'Segoe UI',Roboto,Arial,sans-serif", FB = F;
const r1 = (n: number) => Math.round(n * 10) / 10;
const rad = (d: number) => (d * Math.PI) / 180;

/**
 * One laurel branch: a curved stem around (cx, cy) from angle a0 (bottom) to a1 (tip), with pairs of
 * pointed leaves that get smaller toward the tip. Angles in degrees, 0 = right, 90 = down.
 */
function branch(cx: number, cy: number, r: number, a0: number, a1: number, n: number, fill: string, size = 1) {
  const pt = (a: number, rr = r) => [cx + rr * Math.cos(rad(a)), cy + rr * Math.sin(rad(a))];
  const [sx, sy] = pt(a0), [ex, ey] = pt(a1);
  const sweep = a1 > a0 ? 1 : 0;
  let out = `<path d="M${r1(sx)} ${r1(sy)} A${r} ${r} 0 0 ${sweep} ${r1(ex)} ${r1(ey)}" fill="none" stroke="${fill}" stroke-width="${r1(1.6 * size)}" stroke-linecap="round"/>`;
  const leaf = (x: number, y: number, ang: number, len: number) =>
    `<path d="M0 0C${r1(len * 0.3)} ${r1(-len * 0.32)} ${r1(len * 0.75)} ${r1(-len * 0.3)} ${r1(len)} 0C${r1(len * 0.75)} ${r1(len * 0.3)} ${r1(len * 0.3)} ${r1(len * 0.32)} 0 0Z" fill="${fill}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})"/>`;
  const dir = a1 > a0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const t = 0.08 + (0.86 * i) / (n - 1);
    const a = a0 + (a1 - a0) * t;
    const [x, y] = pt(a);
    const tangent = a + 90 * dir; // direction of travel toward the tip
    const len = 11 * size * (1 - 0.38 * t);
    out += leaf(x, y, tangent - 38 * dir, len) + leaf(x, y, tangent + 38 * dir, len * 0.92); // outer, inner
  }
  // Leaf at the tip
  return out + leaf(ex, ey, a1 + 90 * dir, 9 * size * 0.62);
}

const gold = (id: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE48A"/><stop offset=".5" stop-color="#FFC400"/><stop offset="1" stop-color="#D99A00"/></linearGradient>`;

/** Gold medal with TOP over a big 10. */
function medal(cx: number, cy: number, r: number, gid: string) {
  const k = r / 30;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${gid})" stroke="#B07D00" stroke-width="${r1(1.2 * k)}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r1(r - 4 * k)}" fill="none" stroke="#14212B" stroke-opacity=".2" stroke-width="${r1(1 * k)}"/>` +
    `<text x="${cx}" y="${r1(cy - 9.5 * k)}" text-anchor="middle" font-family="${FB}" font-weight="800" font-size="${r1(7.5 * k)}" letter-spacing="${r1(1.6 * k)}" fill="#14212B">TOP</text>` +
    `<text x="${cx}" y="${r1(cy + 15 * k)}" text-anchor="middle" font-family="${FB}" font-weight="800" font-size="${r1(28 * k)}" letter-spacing="${r1(-1.2 * k)}" fill="#14212B">10</text>`;
}

/** Five small stars in a row starting at x (left edge). */
function stars(x: number, y: number, s: number, fill: string) {
  const star = (cx: number) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? s * 0.42 : s, a = rad(-90 + i * 36);
      d += `${i ? 'L' : 'M'}${r1(cx + rr * Math.cos(a))} ${r1(y + rr * Math.sin(a))}`;
    }
    return `<path d="${d}Z" fill="${fill}"/>`;
  };
  let out = '';
  for (let i = 0; i < 5; i++) out += star(x + s + i * s * 2.3);
  return out;
}

export type BadgeTheme = 'dark' | 'light' | 'seal';
export const BADGE_SIZE: Record<BadgeTheme, [number, number]> = { dark: [300, 104], light: [300, 104], seal: [180, 180] };

export function badgeSvg(o: { title: string; place: string; year: string | number; theme: BadgeTheme }) {
  return o.theme === 'seal' ? seal(o) : bar(o);
}

function bar(o: { title: string; place: string; year: string | number; theme: BadgeTheme }) {
  const dark = o.theme === 'dark';
  const fg = dark ? '#FFFFFF' : '#14212B', mut = dark ? '#B9C6CC' : '#56646C', accent = dark ? '#FFC400' : '#9A6F00';
  const leaf = dark ? '#FFC400' : '#D99A00';
  const id = `hp10${o.theme}`;
  const label = `${o.title} in ${o.place}, ${o.year}`;
  // Text column: estimate widths (Helvetica-ish), cap at 168 and squeeze longer names to fit
  const MAXW = 168;
  // Long names get a smaller size (not squeezed letters)
  const tFs = r1(Math.min(19, MAXW / (o.title.length * 0.56))), pFs = r1(Math.min(12.5, MAXW / (('in ' + o.place).length * 0.5)));
  const tW = o.title.length * tFs * 0.56, pW = ('in ' + o.place).length * pFs * 0.5, eW = 50 + `BEST OF ${o.year}`.length * 9 * 0.68;
  const textW = Math.min(MAXW, Math.max(tW, pW, eW, 120));
  // Medal + laurel take 92 wide; center the whole group in the 300-wide badge
  const groupW = 92 + 14 + textW, x0 = r1((300 - groupW) / 2);
  const mx = x0 + 46, tx = r1(x0 + 92 + 14), cy = 54;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="104" viewBox="0 0 300 104" role="img" aria-label="Top 10 ${esc(label)}, HomePros10">
<defs>${gold(id + 'g')}<linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1">${dark ? '<stop offset="0" stop-color="#1E3140"/><stop offset="1" stop-color="#0E181E"/>' : '<stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F4F5F2"/>'}</linearGradient></defs>
<rect x=".5" y=".5" width="299" height="103" rx="16" fill="url(#${id}bg)" stroke="${dark ? '#0A1217' : '#D3D9D5'}"/>
<rect x="4" y="4" width="292" height="96" rx="13" fill="none" stroke="${dark ? '#FFC400' : '#D99A00'}" stroke-opacity="${dark ? '.25' : '.32'}"/>
${branch(mx, cy, 35, 104, 218, 6, leaf, 0.95)}${branch(mx, cy, 35, 76, -38, 6, leaf, 0.95)}
${medal(mx, cy - 1, 25, id + 'g')}
${stars(tx, 22.5, 4, accent)}<text x="${r1(tx + 50)}" y="26" font-family="${F}" font-weight="700" font-size="9" letter-spacing=".9" fill="${accent}">BEST OF ${o.year}</text>
<text x="${tx}" y="48" font-family="${F}" font-weight="700" font-size="${tFs}" letter-spacing="-.2" fill="${fg}">${esc(o.title)}</text>
<text x="${tx}" y="65" font-family="${F}" font-size="${pFs}" fill="${mut}">in ${esc(o.place)}</text>
<line x1="${tx}" y1="74.5" x2="${r1(tx + textW)}" y2="74.5" stroke="${fg}" stroke-opacity=".14"/>
<text x="${tx}" y="88" font-family="${F}" font-size="9.5" fill="${mut}">Ranked by <tspan font-weight="800" font-size="10.5" fill="${fg}">HomePros</tspan><tspan font-weight="800" font-size="10.5" fill="${accent}">10</tspan></text>
</svg>`;
}

function seal(o: { title: string; place: string; year: string | number }) {
  const top = o.title.toUpperCase();
  const bottom = `${o.place} · ${o.year}`.toUpperCase();
  const id = 'hp10seal';
  // Arc text: smaller letters when the words are long, so they stay on the top and bottom of the ring
  const topFs = r1(Math.min(11, 118 / (top.length * 0.8))), botFs = r1(Math.min(9, 112 / (bottom.length * 0.78)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Top 10 ${esc(o.title)} in ${esc(o.place)}, ${o.year}, HomePros10">
<defs>${gold(id + 'g')}${gold(id + 'g2')}<radialGradient id="${id}ink" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#22394A"/><stop offset="1" stop-color="#0E181E"/></radialGradient>
<path id="${id}T" d="M 27 90 A 63 63 0 0 1 153 90"/><path id="${id}B" d="M 20 90 A 70 70 0 0 0 160 90"/></defs>
<circle cx="90" cy="90" r="89" fill="url(#${id}g)"/>
<circle cx="90" cy="90" r="84" fill="none" stroke="#14212B" stroke-opacity=".3" stroke-width="1"/>
<circle cx="90" cy="90" r="79" fill="url(#${id}ink)"/>
<text font-family="${F}" font-weight="700" font-size="${topFs}" letter-spacing="${r1(topFs * 0.14)}" fill="#FFC400"><textPath href="#${id}T" startOffset="50%" text-anchor="middle">${esc(top)}</textPath></text>
<text font-family="${F}" font-weight="700" font-size="${botFs}" letter-spacing="${r1(botFs * 0.12)}" fill="#C9D3D8"><textPath href="#${id}B" startOffset="50%" text-anchor="middle">${esc(bottom)}</textPath></text>
<circle cx="31" cy="92" r="2" fill="#FFC400"/><circle cx="149" cy="92" r="2" fill="#FFC400"/>
${branch(90, 86, 33, 115, 222, 5, '#FFC400', 0.85)}${branch(90, 86, 33, 65, -42, 5, '#FFC400', 0.85)}
${medal(90, 84, 23, id + 'g2')}
<text x="90" y="130" text-anchor="middle" font-family="${FB}" font-weight="800" font-size="11" fill="#FFFFFF">HomePros<tspan fill="#FFC400">10</tspan></text>
</svg>`;
}
