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

/** Five small stars in a row, centered on cx. */
function stars(cx0: number, y: number, s: number, fill: string) {
  const x = cx0 - 5.6 * s; // the row is 11.2 star-radii wide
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
  // Award plaque: a gold ribbon tab on the left (TOP / 10 / stars), the list on the right.
  const dark = o.theme === 'dark';
  const fg = dark ? '#FFFFFF' : '#14212B', mut = dark ? '#AEBCC3' : '#56646C', accent = dark ? '#FFC400' : '#9A6F00';
  const id = `hp10${o.theme}`;
  const label = `${o.title} in ${o.place}, ${o.year}`;
  const tx = 106, MAXW = 300 - tx - 16;
  const tFs = r1(Math.min(19, MAXW / (o.title.length * 0.56))), pFs = r1(Math.min(12.5, MAXW / (('in ' + o.place).length * 0.5)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="104" viewBox="0 0 300 104" role="img" aria-label="Top 10 ${esc(label)}, HomePros10">
<defs>${gold(id + 'g')}<clipPath id="${id}c"><rect width="300" height="104" rx="14"/></clipPath></defs>
<g clip-path="url(#${id}c)">
<rect width="300" height="104" fill="${dark ? '#14212B' : '#FFFFFF'}"/>
<path d="M0 0H82L94 52L82 104H0Z" fill="url(#${id}g)"/>
<path d="M82 0L94 52L82 104" fill="none" stroke="#14212B" stroke-opacity=".18"/>
<text x="45" y="34" text-anchor="middle" font-family="${F}" font-weight="900" font-size="14" letter-spacing="2" fill="#14212B">TOP</text>
<text x="43" y="70" text-anchor="middle" font-family="${F}" font-weight="800" font-size="40" letter-spacing="-2" fill="#14212B">10</text>
${stars(44, 84, 3.4, '#14212B')}
</g>
<rect x=".5" y=".5" width="299" height="103" rx="13.5" fill="none" stroke="${dark ? '#000' : '#D3D9D5'}" stroke-opacity="${dark ? '.5' : '1'}"/>
<text x="${tx}" y="28" font-family="${F}" font-weight="700" font-size="9" letter-spacing="1.2" fill="${accent}">BEST OF ${o.year}</text>
<text x="${tx}" y="51" font-family="${F}" font-weight="700" font-size="${tFs}" letter-spacing="-.2" fill="${fg}">${esc(o.title)}</text>
<text x="${tx}" y="68" font-family="${F}" font-size="${pFs}" fill="${mut}">in ${esc(o.place)}</text>
<line x1="${tx}" y1="77" x2="284" y2="77" stroke="${fg}" stroke-opacity=".12"/>
<text x="${tx}" y="91" font-family="${F}" font-size="9.5" fill="${mut}">Ranked by <tspan font-weight="800" font-size="10.5" fill="${fg}">HomePros</tspan><tspan font-weight="800" font-size="10.5" fill="${accent}">10</tspan></text>
</svg>`;
}

function seal(o: { title: string; place: string; year: string | number }) {
  // Stamp: wide gold ring with the service on top and city + year below; big gold 10 in the dark center.
  const top = o.title.toUpperCase();
  const bottom = `${o.place} \u00b7 ${o.year}`.toUpperCase();
  const id = 'hp10seal';
  const topFs = r1(Math.min(11, 130 / (top.length * 0.8))), botFs = r1(Math.min(10, 128 / (bottom.length * 0.78)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Top 10 ${esc(o.title)} in ${esc(o.place)}, ${o.year}, HomePros10">
<defs>${gold(id + 'g')}<path id="${id}T" d="M 17 90 A 73 73 0 0 1 163 90"/><path id="${id}B" d="M 10 90 A 80 80 0 0 0 170 90"/></defs>
<circle cx="90" cy="90" r="89" fill="url(#${id}g)"/>
<circle cx="90" cy="90" r="86" fill="none" stroke="#14212B" stroke-opacity=".25"/>
<circle cx="90" cy="90" r="64" fill="#14212B"/>
<text font-family="${F}" font-weight="800" font-size="${topFs}" letter-spacing="${r1(topFs * 0.16)}" fill="#14212B"><textPath href="#${id}T" startOffset="50%" text-anchor="middle">${esc(top)}</textPath></text>
<text font-family="${F}" font-weight="700" font-size="${botFs}" letter-spacing="${r1(botFs * 0.14)}" fill="#14212B"><textPath href="#${id}B" startOffset="50%" text-anchor="middle">${esc(bottom)}</textPath></text>
<circle cx="15" cy="91" r="2.2" fill="#14212B"/><circle cx="165" cy="91" r="2.2" fill="#14212B"/>
<text x="91" y="66" text-anchor="middle" font-family="${F}" font-weight="900" font-size="13" letter-spacing="2.2" fill="#FFC400">TOP</text>
<text x="89" y="102" text-anchor="middle" font-family="${F}" font-weight="800" font-size="38" letter-spacing="-2" fill="url(#${id}g)">10</text>
${stars(90, 111, 3.2, '#FFC400')}
<text x="90" y="129" text-anchor="middle" font-family="${F}" font-weight="800" font-size="10" fill="#FFFFFF">HomePros<tspan fill="#FFC400">10</tspan></text>
</svg>`;
}
