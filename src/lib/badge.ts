// Badges as SVG. Business owners put them on their website, linking back to us.
//   Top 10 (gold): businesses on a live Top 10 list.   Featured (silver): listed on the site, not in a Top 10.
// Four styles each: dark and light (horizontal, 300x104), seal and seal-light (round, 180x180).
// A badge is an <img> on someone else's site, so it can't load web fonts. The text is drawn as shapes
// from the site's own fonts (Archivo and Public Sans, glyphs in src/data/badge-glyphs.json), so it looks
// the same on every device.
import GLYPHS from '../data/badge-glyphs.json';

type Font = { upm: number; g: Record<string, [number, string]>; kern: Record<string, number> };
const FONTS = GLYPHS as unknown as Record<'display' | 'label' | 'body', Font>;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const r2 = (n: number) => Math.round(n * 100) / 100;
// Letters the glyph file doesn't have (accents and the like) are drawn without the accent
const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Width in px of a line of text. */
function measure(font: Font, str: string, size: number, ls = 0) {
  const chars = [...clean(str)], k = size / font.upm;
  let w = 0;
  chars.forEach((c, i) => { w += (font.g[c]?.[0] ?? font.g[' '][0]) * k + (font.kern[c + chars[i + 1]] || 0) * k + (i < chars.length - 1 ? ls : 0); });
  return w;
}

/** Largest size (up to `size`) at which the text fits in `max` px. */
const fit = (font: Font, str: string, size: number, max: number, ls = 0) => {
  const w = measure(font, str, size, ls);
  return w <= max ? size : r2(size * (max / w));
};

/** A line of text as one <g> of glyph paths. anchor: start, middle or end, like SVG text. */
function text(font: Font, str: string, x: number, y: number, size: number, fill: string, o: { ls?: number; anchor?: 'start' | 'middle' | 'end' } = {}) {
  const ls = o.ls || 0, k = size / font.upm, chars = [...clean(str)];
  const w = measure(font, str, size, ls);
  const x0 = o.anchor === 'middle' ? x - w / 2 : o.anchor === 'end' ? x - w : x;
  let pen = 0, out = '';
  chars.forEach((c, i) => {
    const gl = font.g[c] || font.g[' '];
    if (gl[1]) out += `<path transform="translate(${r2(pen / k)} 0)" d="${gl[1]}"/>`;
    pen += gl[0] * k + (font.kern[c + chars[i + 1]] || 0) * k + ls;
  });
  return `<g fill="${fill}" transform="translate(${r2(x0)} ${r2(y)}) scale(${r2(k * 10000) / 10000} ${-r2(k * 10000) / 10000})">${out}</g>`;
}

/**
 * Text around a circle (center cx, cy; baseline radius r). top: reads left to right across the top, letters
 * pointing out. Bottom: reads left to right across the bottom, letters pointing in.
 */
function arc(font: Font, str: string, cx: number, cy: number, r: number, size: number, fill: string, ls: number, top: boolean) {
  const k = size / font.upm, chars = [...clean(str)];
  const total = measure(font, str, size, ls);
  let pen = 0, out = '';
  chars.forEach((c, i) => {
    const gl = font.g[c] || font.g[' '];
    const adv = gl[0] * k;
    const mid = pen + adv / 2 - total / 2; // distance along the arc from its middle
    const a = top ? -Math.PI / 2 + mid / r : Math.PI / 2 - mid / r;
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    const rot = (a * 180) / Math.PI + (top ? 90 : -90);
    if (gl[1]) out += `<path transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(rot)}) scale(${r2(k * 10000) / 10000} ${-r2(k * 10000) / 10000}) translate(${r2(-gl[0] / 2)} 0)" d="${gl[1]}"/>`;
    pen += adv + (font.kern[c + chars[i + 1]] || 0) * k + ls;
  });
  return `<g fill="${fill}">${out}</g>`;
}

const D = FONTS.display, L = FONTS.label, B = FONTS.body;

// Colors. Gold for Top 10, silver for Featured.
const NAVY = '#0F1A21';
const grad = (id: string, stops: string[]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops.map((c, i) => `<stop offset="${[0, 0.55, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const GOLD = ['#F1DFA6', '#D2AE5C', '#A9823A'], SILVER = ['#F2F5F7', '#BFC9CF', '#8E9BA3'];

/** Small five-point star (the seal's side marks). */
function star(cx: number, cy: number, r: number, fill: string) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r, a = ((-90 + i * 36) * Math.PI) / 180;
    d += `${i ? 'L' : 'M'}${r2(cx + rr * Math.cos(a))} ${r2(cy + rr * Math.sin(a))}`;
  }
  return `<path d="${d}Z" fill="${fill}"/>`;
}

/** Award rosette with ribbon tails (the Featured mark). Drawn in lines, about 24px tall at k = 1. */
const rosette = (cx: number, cy: number, k: number, stroke: string) =>
  `<g transform="translate(${cx} ${cy}) scale(${k})" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">` +
  '<circle cx="0" cy="-3" r="10"/><circle cx="0" cy="-3" r="5.5" stroke-width="1.4"/><path d="M-6 5L-9 16L-4 13L-1 17L1 7"/><path d="M6 5L9 16L4 13L1 17"/></g>';

export type BadgeTheme = 'dark' | 'light' | 'seal' | 'seal-light';
export type BadgeKind = 'top' | 'featured';
export const BADGE_SIZE: Record<BadgeTheme, [number, number]> = { dark: [300, 104], light: [300, 104], seal: [180, 180], 'seal-light': [180, 180] };

export interface BadgeData { title: string; place: string; year: string | number; theme: BadgeTheme; kind?: BadgeKind }

export function badgeSvg(o: BadgeData) {
  return o.theme === 'seal' || o.theme === 'seal-light' ? seal(o) : bar(o);
}

const labelOf = (o: BadgeData) =>
  (o.kind === 'featured' ? `${o.title} in ${o.place}, featured on HomePros10, ${o.year}` : `Top 10 ${o.title} in ${o.place}, ${o.year}, HomePros10`);

function bar(o: BadgeData) {
  const dark = o.theme === 'dark', feat = o.kind === 'featured';
  const id = `hp10${feat ? 'f' : 't'}${o.theme}`;
  const fg = dark ? '#FFFFFF' : '#14212B', mut = dark ? '#A9B6BD' : '#5E6C74';
  const acc = feat ? (dark ? '#C3CDD3' : '#7D8A92') : (dark ? '#D9B866' : '#A07C33');
  const g = `url(#${id}g)`;
  const TX = 114, MAXW = 300 - TX - 16;
  const tFs = fit(D, o.title, 25, MAXW), pFs = fit(B, o.place, 12.5, MAXW);
  const foot = feat ? `HOMEPROS10 \u00b7 ${o.year}` : `HOMEPROS10 \u00b7 BEST OF ${o.year}`;
  const left = feat
    ? rosette(50, 44, 1.05, acc) + text(L, 'FEATURED', 50, 80, 10.5, acc, { ls: 1.6, anchor: 'middle' })
    : text(L, 'TOP', 50, 36, 11, acc, { ls: 3.5, anchor: 'middle' }) + text(D, '10', 50, 80, 50, g, { ls: -2, anchor: 'middle' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="104" viewBox="0 0 300 104" role="img" aria-label="${esc(labelOf(o))}">
<defs>${grad(id + 'g', feat ? SILVER : GOLD)}</defs>
<rect x=".5" y=".5" width="299" height="103" rx="12" fill="${dark ? NAVY : '#FFFFFF'}" stroke="${dark ? NAVY : '#E2DDD0'}"/>
<rect x="6" y="6" width="288" height="92" rx="8" fill="none" stroke="${g}" stroke-width=".9" opacity="${dark ? 0.7 : 0.9}"/>
${left}
<path d="M97 22V82" stroke="${acc}" stroke-width=".9" opacity=".6"/>
${text(D, o.title, TX, 46, tFs, fg)}
${text(B, o.place, TX, 64, pFs, mut)}
${text(L, foot, TX, 85, fit(L, foot, 9.5, MAXW, 1.8), acc, { ls: 1.8 })}
</svg>`;
}

function seal(o: BadgeData) {
  const feat = o.kind === 'featured', light = o.theme === 'seal-light';
  const id = `hp10${feat ? 'f' : 't'}${light ? 'sl' : 'seal'}`, g = `url(#${id}g)`;
  // Light: white face, deeper gold/silver and navy text so it reads on white (like the light bar)
  const acc = feat ? (light ? '#7D8A92' : '#C3CDD3') : (light ? '#A07C33' : '#D9B866');
  const ink = light ? '#14212B' : '#FFFFFF';
  const top = o.title.toUpperCase(), bottom = `${o.place} \u00b7 ${o.year}`.toUpperCase();
  // Each arc gets at most about 125 degrees, clear of the marks at the sides
  const tFs = fit(L, top, 12.5, 68 * 2.25, 2.6), bFs = fit(L, bottom, 11, 75 * 2.15, 2.4);
  const mid = feat
    ? rosette(90, 75, 1.2, acc) + text(L, 'FEATURED', 90, 108, 11, ink, { ls: 1.8, anchor: 'middle' }) + text(L, 'HOMEPROS10', 90, 121, 8.5, acc, { ls: 1.6, anchor: 'middle' })
    : text(L, 'TOP', 90, 66, 10, acc, { ls: 3.2, anchor: 'middle' }) + text(D, '10', 90, 108, 46, g, { ls: -2, anchor: 'middle' }) + text(L, 'HOMEPROS10', 90, 124, 8.5, ink, { ls: 1.6, anchor: 'middle' });
  const sides = feat
    ? `<circle cx="23" cy="90" r="1.8" fill="${acc}"/><circle cx="157" cy="90" r="1.8" fill="${acc}"/>`
    : star(23, 90, 3, acc) + star(157, 90, 3, acc);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="${esc(labelOf(o))}">
<defs>${grad(id + 'g', feat ? SILVER : GOLD)}</defs>
<circle cx="90" cy="90" r="88" fill="${light ? '#FFFFFF' : NAVY}"${light ? ' stroke="#E2DDD0" stroke-width="1"' : ''}/>
<circle cx="90" cy="90" r="82" fill="none" stroke="${g}" stroke-width="1"/>
<circle cx="90" cy="90" r="56" fill="none" stroke="${g}" stroke-width=".8" opacity=".8"/>
${arc(L, top, 90, 90, 68, tFs, acc, 2.6, true)}
${arc(L, bottom, 90, 90, 75, bFs, acc, 2.4, false)}
${sides}
${mid}
</svg>`;
}
