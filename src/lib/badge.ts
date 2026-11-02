// "Top 10" badges as SVG. Business owners put them on their website, linking back to their list.
// Three styles: dark and light (horizontal, 300x104) and seal (round, 180x180). System fonts only, so they render anywhere.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const F = 'Arial,Helvetica,sans-serif', FB = "'Arial Black',Arial,Helvetica,sans-serif";
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Laurel leaves along an arc around (cx, cy). from/to in degrees, 0 = right, 90 = down. */
function laurel(cx: number, cy: number, r: number, from: number, to: number, n: number, fill: string, size = 1) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    const tilt = (a * 180) / Math.PI + (to > from ? 90 : -90) + (to > from ? -28 : 28);
    out += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(5.6 * size)}" ry="${r1(2.3 * size)}" transform="rotate(${r1(tilt)} ${r1(x)} ${r1(y)})" fill="${fill}"/>`;
  }
  return out;
}

const gold = (id: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset=".55" stop-color="#FFC400"/><stop offset="1" stop-color="#D99A00"/></linearGradient>`;

function medal(cx: number, cy: number, r: number, gid: string) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${gid})"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r - 4}" fill="none" stroke="#14212B" stroke-opacity=".22" stroke-width="1.2"/>` +
    `<text x="${cx}" y="${cy - 9}" text-anchor="middle" font-family="${FB}" font-weight="900" font-size="9" letter-spacing="2.2" fill="#14212B">TOP</text>` +
    `<text x="${cx}" y="${cy + 17}" text-anchor="middle" font-family="${FB}" font-weight="900" font-size="31" fill="#14212B">10</text>`;
}

export type BadgeTheme = 'dark' | 'light' | 'seal';
export const BADGE_SIZE: Record<BadgeTheme, [number, number]> = { dark: [300, 104], light: [300, 104], seal: [180, 180] };

export function badgeSvg(o: { title: string; place: string; year: string | number; theme: BadgeTheme }) {
  return o.theme === 'seal' ? seal(o) : bar(o);
}

function bar(o: { title: string; place: string; year: string | number; theme: BadgeTheme }) {
  const dark = o.theme === 'dark';
  const fg = dark ? '#FFFFFF' : '#14212B', mut = dark ? '#B9C6CC' : '#56646C', accent = dark ? '#FFC400' : '#A87A00';
  const leaf = dark ? '#FFC400' : '#E5A200';
  const long = o.title.length > 20, longPlace = o.place.length > 26;
  const label = `${o.title} in ${o.place}, ${o.year}`;
  // Center the medal + text group: estimate the widest text line (Arial-ish widths), then shift everything.
  const w = (t: string, px: number, k: number) => t.length * px * k;
  const textW = Math.min(172, Math.max(w(`* TOP 10 · ${o.year}`, 10, 0.72), long ? 172 : w(o.title, 18, 0.56), longPlace ? 172 : w('in ' + o.place, 12.5, 0.5), 128));
  const groupW = 101 + textW; // medal + laurel (13..99) + gap, then text
  const dx = r1(Math.max(0, (300 - groupW) / 2 - 13));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="104" viewBox="0 0 300 104" role="img" aria-label="Top 10 ${esc(label)}, HomePros10">
<defs>${gold(`hp10${o.theme}g`)}<linearGradient id="hp10${o.theme}bg" x1="0" y1="0" x2="1" y2="1">${dark ? '<stop offset="0" stop-color="#1D2E39"/><stop offset="1" stop-color="#0E181E"/>' : '<stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F3F5F1"/>'}</linearGradient></defs>
<rect x=".5" y=".5" width="299" height="103" rx="18" fill="url(#hp10${o.theme}bg)" stroke="${dark ? '#000' : '#D8DDD9'}" stroke-opacity="${dark ? '.4' : '1'}"/>
<rect x="3.5" y="3.5" width="293" height="97" rx="15" fill="none" stroke="${dark ? '#FFFFFF' : '#14212B'}" stroke-opacity="${dark ? '.07' : '.05'}"/>
<g transform="translate(${dx} 0)">
${laurel(56, 52, 43, 105, 215, 7, leaf)}${laurel(56, 52, 43, 75, -35, 7, leaf)}
${medal(56, 52, 33, `hp10${o.theme}g`)}
<text x="114" y="30" font-family="${F}" font-weight="700" font-size="10" letter-spacing="1.6" fill="${accent}">★ TOP 10 · ${o.year}</text>
<text x="114" y="53" font-family="${F}" font-weight="700" font-size="18" fill="${fg}"${long ? ' textLength="172" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(o.title)}</text>
<text x="114" y="71" font-family="${F}" font-size="12.5" fill="${mut}"${longPlace ? ' textLength="172" lengthAdjust="spacingAndGlyphs"' : ''}>in ${esc(o.place)}</text>
<line x1="114" y1="80" x2="${r1(114 + textW)}" y2="80" stroke="${fg}" stroke-opacity=".12"/>
<text x="114" y="94" font-family="${F}" font-size="10" fill="${mut}">Rated on <tspan font-family="${FB}" font-weight="900" font-size="10.5" fill="${fg}">HomePros</tspan><tspan font-family="${FB}" font-weight="900" font-size="10.5" fill="${accent}">10</tspan></text>
</g>
</svg>`;
}

function seal(o: { title: string; place: string; year: string | number }) {
  const top = `TOP 10 ${o.title}`.toUpperCase();
  const bottom = `${o.place} \u00b7 ${o.year}`.toUpperCase();
  const id = 'hp10seal';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Top 10 ${esc(o.title)} in ${esc(o.place)}, ${o.year}, HomePros10">
<defs>${gold(id + 'g')}${gold(id + 'g2')}<radialGradient id="${id}ink" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#22394A"/><stop offset="1" stop-color="#0E181E"/></radialGradient>
<path id="${id}T" d="M 26 90 A 64 64 0 0 1 154 90"/><path id="${id}B" d="M 19 90 A 71 71 0 0 0 161 90"/></defs>
<circle cx="90" cy="90" r="88" fill="url(#${id}g)"/>
<circle cx="90" cy="90" r="82" fill="none" stroke="#14212B" stroke-opacity=".25" stroke-dasharray="2 3"/>
<circle cx="90" cy="90" r="77" fill="url(#${id}ink)"/>
<text font-family="${F}" font-weight="700" font-size="11" letter-spacing="1.4" fill="#FFC400"><textPath href="#${id}T" startOffset="50%" text-anchor="middle"${top.length > 22 ? ' textLength="190" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(top)}</textPath></text>
<text font-family="${F}" font-weight="700" font-size="9" letter-spacing="1.2" fill="#C9D3D8"><textPath href="#${id}B" startOffset="50%" text-anchor="middle"${bottom.length > 24 ? ' textLength="168" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(bottom)}</textPath></text>
${laurel(90, 82, 37, 110, 205, 6, '#FFC400', 0.9)}${laurel(90, 82, 37, 70, -25, 6, '#FFC400', 0.9)}
<circle cx="90" cy="82" r="28" fill="url(#${id}g2)"/>
<circle cx="90" cy="82" r="24.5" fill="none" stroke="#14212B" stroke-opacity=".22" stroke-width="1.2"/>
<text x="90" y="75" text-anchor="middle" font-family="${FB}" font-weight="900" font-size="8" letter-spacing="2" fill="#14212B">BEST</text>
<text x="90" y="97" text-anchor="middle" font-family="${FB}" font-weight="900" font-size="26" fill="#14212B">10</text>
<text x="90" y="133" text-anchor="middle" font-family="${FB}" font-weight="900" font-size="10" fill="#FFFFFF">HomePros<tspan fill="#FFC400">10</tspan></text>
</svg>`;
}
