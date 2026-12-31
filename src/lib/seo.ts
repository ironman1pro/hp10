// Title and meta-description templates. Unique titles stay near 50–60 characters;
// Base.astro still adds " | HomePros10" when the brand is missing.
import { titleYear } from '../config';
import { fmt, longDate } from './format';

/** Trim to `max` characters on a word boundary, with an ellipsis when cut. */
export function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, Math.max(1, max - 1));
  const sp = cut.lastIndexOf(' ');
  return (sp >= Math.min(12, max - 8) ? cut.slice(0, sp) : cut).replace(/[.,;:|/\-–]+$/, '') + '…';
}

/** Keep `head` + `tail` within `max`, shortening only the head (usually a business name). */
export function fitHead(head: string, tail: string, max = 60): string {
  const full = head + tail;
  if (full.length <= max) return full;
  return clip(head, Math.max(10, max - tail.length)) + tail;
}

export function fitDesc(s: string, max = 160): string {
  return clip(s.replace(/\s+/g, ' ').trim(), max);
}

/** Keep descriptions in the 140–160 character window Google usually shows. */
export function fillDesc(s: string, extra: string, max = 160): string {
  let t = s.replace(/\s+/g, ' ').trim();
  for (const bit of [extra, 'Compare and call.', 'See hours.']) {
    if (t.length >= 140) break;
    const next = `${t} ${bit}`.replace(/\s+/g, ' ').trim();
    if (next.length <= max) t = next;
  }
  return fitDesc(t, max);
}

/** Business pages: name + city + Reviews + rating, matching "<name> reviews" and "<name> <city>" queries. */
export function proTitle(o: { name: string; city: string; zip?: string; rating: number; reviews: number; trade: string }): string {
  const loc = o.zip ? `${o.city} ${o.zip}` : o.city;
  if (!o.reviews) return fitHead(o.name, ` | ${o.trade} in ${loc}`, 60);
  const rate = ` ${o.rating.toFixed(1)}★ (${fmt(o.reviews)})`;
  const withRate = ` ${loc} Reviews${rate}`;
  if ((o.name + withRate).length <= 60) return o.name + withRate;
  const reviewsOnly = ` ${loc} Reviews`;
  if ((o.name + reviewsOnly).length <= 60) return o.name + reviewsOnly;
  return fitHead(o.name, reviewsOnly, 60);
}

export function proDesc(o: { name: string; city: string; st: string; trade: string; rating: number; reviews: number; checked: string; zip?: string; hideDirections?: boolean }): string {
  const loc = o.zip ? `${o.city} ${o.zip}` : `${o.city}, ${o.st}`;
  const date = ` Checked ${longDate(o.checked)}.`;
  const rating = o.reviews
    ? `${o.name} in ${loc}: ${o.rating.toFixed(1)} stars from ${fmt(o.reviews)} Google reviews.`
    : `${o.name} is a ${o.trade} in ${loc}.`;
  const ctas = o.hideDirections ? [' See rank, phone and hours.', ' Phone and hours.', ''] : [' See rank, phone, hours and directions.', ' Phone, hours, directions.', ''];
  for (const cta of ctas) {
    const text = `${rating}${cta}${date}`;
    if (text.length <= 160) return fillDesc(text, 'Free to compare.');
  }
  const tail = o.reviews ? ` in ${loc}: ${o.rating.toFixed(1)} stars from ${fmt(o.reviews)} Google reviews.${date}` : ` is a ${o.trade} in ${loc}.${date}`;
  return clip(o.name, Math.max(12, 160 - tail.length)) + tail;
}

/** List pages: "Best 10 {Trade} in {City} ({Year})" plus the existing titleYear() rule. */
export function listTitle(label: string, where: string, short: string, year = titleYear()): string {
  const yearBit = ` (${year})`;
  const full = `Best 10 ${label} in ${where}${yearBit}`;
  if (full.length <= 60) return full;
  const shorter = `Best 10 ${label} in ${short}${yearBit}`;
  if (shorter.length <= 60) return shorter;
  const prefix = 'Best 10 ';
  const tail = ` in ${short}${yearBit}`;
  return prefix + clip(label, Math.max(8, 60 - prefix.length - tail.length)) + tail;
}

export function listDesc(o: { n: number; low: string; where: string; lead: string; rating: number; reviews: number; avg: string; year?: number }): string {
  const year = o.year ?? titleYear();
  const head = `Best ${o.n} ${o.low} in ${o.where} (${year}): `;
  const tails = [
    ` leads with ${o.rating.toFixed(1)}★ from ${fmt(o.reviews)} Google reviews. Rankings checked weekly. Compare phone numbers and hours.`,
    ` leads with ${o.rating.toFixed(1)}★ from ${fmt(o.reviews)} Google reviews. Rankings checked weekly.`,
    ` leads with ${o.rating.toFixed(1)}★ from ${fmt(o.reviews)} reviews. Checked weekly.`,
  ];
  for (const tail of tails) {
    const text = head + o.lead + tail;
    if (text.length <= 160) return fillDesc(text, 'Compare and call.');
  }
  const tail = tails[tails.length - 1];
  return head + clip(o.lead, Math.max(12, 160 - head.length - tail.length)) + tail;
}

export function cityTitle(where: string, year = titleYear()): string {
  return clip(`Best Home Pros in ${where} (${year})`, 60);
}

export function cityDesc(o: { where: string; trades: string[]; hoods: string[]; year?: number }): string {
  const year = o.year ?? titleYear();
  const trades = o.trades.slice(0, 3).join(', ');
  const base = `Best home service pros in ${o.where} (${year}): Top 10 ${trades} and more, ranked by Google rating and reviews. Checked weekly.`;
  const hood = o.hoods.length ? ` Neighborhood lists include ${o.hoods.slice(0, 2).join(' and ')}.` : '';
  return fitDesc(base.length + hood.length <= 160 ? base + hood : base);
}

export function hoodTitle(hood: string, city: string, st: string, year = titleYear()): string {
  const full = `Best Home Pros in ${hood}, ${city}, ${st} (${year})`;
  if (full.length <= 60) return full;
  return clip(`Best Home Pros in ${hood}, ${st} (${year})`, 60);
}

export function hoodDesc(o: { hood: string; city: string; zips: string[]; year?: number }): string {
  const year = o.year ?? titleYear();
  return fillDesc(`Best 10 home service pros near ${o.hood}, ${o.city} (${year}; ZIP ${o.zips.join(', ')}). Ranked by Google rating and reviews, checked weekly. Compare and call.`, 'See hours.');
}

/** Visible 1–2 sentence answer for list pages. Uses only ranked names, ratings and review counts. */
export function listAnswer(o: { one: string; prep: string; where: string; items: { name: string; rating: number; reviews: number }[]; checked: string }): string {
  const [a, b, c] = o.items;
  const lead = `${a.name} (${a.rating.toFixed(1)}★, ${fmt(a.reviews)} Google reviews)`;
  const rest = b && c ? `, followed by ${b.name} and ${c.name}` : b ? `, followed by ${b.name}` : '';
  return `The top-rated ${o.one} ${o.prep} ${o.where} is ${lead}${rest}. Rankings checked weekly from public Google reviews. Last checked ${longDate(o.checked)}.`;
}
