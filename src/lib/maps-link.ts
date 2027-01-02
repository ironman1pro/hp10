// Google Maps and Google share links: which ones we take, and which business a link names.
// Shared by the public form (browser and server), the admin, and scripts/add-business.ts.

/** Google Maps links and Google's own share links. Nothing else is ever fetched. */
export const MAPS = /^https:\/\/(?:(?:www\.)?google\.com\/maps[/?]\S+|(?:www\.)?google\.com\/search\?\S+|maps\.google\.com\/\S+|maps\.app\.goo\.gl\/\S+|goo\.gl\/maps\/\S+|share\.google\/\S+|g\.co\/kgs\/\S+|g\.page\/\S+|search\.app\/\S+)$/i;
/** Links that have to be opened to see where they lead. */
export const SHORT = /^https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|share\.google|g\.co\/kgs|g\.page|search\.app)\//i;

/** What people really paste ("Joe Plumbing https://maps.app…", "maps.app.goo.gl/x", "http://…") -> the link alone, with https. */
export function cleanLink(text: string): string {
  const t = text.trim(), m = /https?:\/\/\S+/i.exec(t);
  if (m) return m[0].replace(/^http:/i, 'https:');
  return /^(?:(?:www\.)?google\.com\/(?:maps|search)|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps|share\.google|g\.co\/kgs|g\.page|search\.app)[/?]\S+$/i.test(t) ? 'https://' + t : t;
}

/** Everything a link says about the business: Google's ids (cid is decimal) and the words it searches for. */
export interface LinkRef { placeId: string; cid: string; kg: string; query: string; place: boolean }
const decode = (s: string) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };
const dec = (hex: string) => { const n = BigInt(hex); return n ? n.toString() : ''; };
export function linkRef(link: string): LinkRef {
  const ref: LinkRef = { placeId: '', cid: '', kg: '', query: '', place: false };
  let u: URL;
  try { u = new URL(link); } catch { return ref; }
  const all = decode(link), p = (k: string) => (u.searchParams.get(k) || '').trim();
  ref.placeId = (all.match(/(?:!19s|place_id[:=])(ChIJ[\w-]+)/) || [])[1] || '';
  const hex = (all.match(/(?:!1s|ftid=)0x[0-9a-f]+:(0x[0-9a-f]{1,16})/i) || [])[1];
  const num = [p('cid'), p('ludocid')].find((x) => /^\d{5,20}$/.test(x));
  ref.cid = hex ? dec(hex) : num || '';
  ref.kg = (all.match(/!16s(\/g\/\w+)/) || [])[1] || (/^\/g\/\w+$/.test(p('kgmid')) ? p('kgmid') : '');
  const place = u.pathname.match(/\/maps\/place\/([^/@]+)/), search = u.pathname.match(/\/maps\/search\/([^/@]+)/);
  ref.place = /\/maps\/place\//.test(u.pathname);
  ref.query = (place && !/^data=/.test(place[1]) ? decode(place[1]) : search ? decode(search[1]) : p('query') || p('q')).replace(/^place_id:\S+$/, '').replace(/\s+/g, ' ').trim();
  return ref;
}

/** A full Google link -> what to look up: a Google Maps address, or words to search for. '' when it names no business. */
export function lookupFor(link: string): string {
  let u: URL;
  try { u = new URL(link); } catch { return ''; }
  if (!/^(?:www\.|maps\.)?google\.[a-z.]+$/i.test(u.hostname)) return '';
  const ref = linkRef(link);
  // Google Maps opens a listing by its number in this form (the scraper can't follow ?cid= links)
  if (!ref.place && ref.cid) return `https://www.google.com/maps/place/_/data=!4m2!3m1!1s0x0:0x${BigInt(ref.cid).toString(16)}`;
  if (/^\/maps\/(?:place|search)\//i.test(u.pathname)) return link;
  return ref.query;
}

const SKIP = new Set(['llc', 'inc', 'co', 'corp', 'ltd', 'the', 'and', 'of']);
const words = (s: string) => [...new Set(s.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 1 && !SKIP.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)))]; // "Joe's" = "Joe", "Movers" = "Mover"
const share = (a: string[], b: string[]) => (a.length ? a.filter((w) => b.includes(w)).length / a.length : 0);
/** How well a business name fits what was searched: nearly the whole name is in the search, or nearly the whole search is in the name. */
export const nameFit = (title: string, query: string) => { const t = words(title), q = words(query); return Math.max(share(t, q), share(q, t)); };
export const GOOD_FIT = 0.8;

type Row = { place_id?: string; cid?: string; data_id?: string; link?: string; title?: string };
/** The one result that is the business of the link. Never a guess: when it isn't clear, it says why. */
export function choose<T extends Row>(rows: T[], ref: LinkRef): { row: T } | { why: 'none' | 'several' } {
  const ids = (r: T) => { const l = linkRef(r.link || ''), h = /:(0x[0-9a-f]{1,16})$/i.exec(r.data_id || ''); return { place: r.place_id || l.placeId, cid: String(r.cid || '') || (h ? dec(h[1]) : l.cid), kg: l.kg }; };
  for (const k of ['placeId', 'cid', 'kg'] as const) {
    const hit = ref[k] && rows.find((r) => ids(r)[k === 'placeId' ? 'place' : k] === ref[k]);
    if (hit) return { row: hit };
  }
  const named = !!(ref.placeId || ref.cid || ref.kg);
  // The link names a listing by id and Google showed other ones. A single result with the same name is that listing under a new id.
  if (named && rows.length > 1) return { why: 'several' };
  const fit = rows.map((row) => ({ row, n: nameFit(row.title || '', ref.query) })).filter((x) => x.n >= GOOD_FIT).sort((a, b) => b.n - a.n);
  if (!fit.length) return { why: 'none' };
  if (fit.length > 1 && fit[0].n === fit[1].n && fit[0].row.place_id !== fit[1].row.place_id) return { why: 'several' };
  return { row: fit[0].row };
}

/** A looked-up business whose owner hides the address: only the city stays. The repository is public, so the street, ZIP and exact map
 *  point are never saved, not even behind the scenes. The point is rounded to about a kilometer, and the link names the listing by its number. */
export function withoutStreet(r: any): any {
  const { data_id, ...rest } = r, ca = r.complete_address || {}, ref = linkRef(r.link || ''), cid = String(r.cid || '') || dec((/:(0x[0-9a-f]{1,16})$/i.exec(data_id || '') || [])[1] || '0') || ref.cid;
  // Some results have the city in the address line only: "1 Main St, Austin, TX 78704"
  const line = /([^,]+),\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?(?:,[^,]*)?$/.exec(String(r.address || '')), round = (v: unknown) => Math.round((Number(v) || 0) * 100) / 100;
  const lng = round(r.longitude ?? r.longtitude);
  return { ...rest, address: '', complete_address: { borough: '', street: '', city: ca.city || line?.[1].trim() || '', postal_code: '', state: ca.state || line?.[2] || '', country: ca.country || '' },
    latitude: round(r.latitude), longitude: lng, longtitude: lng,
    link: cid ? `https://www.google.com/maps/place/${encodeURIComponent(String(r.title || '_').trim()).replace(/%20/g, '+')}/data=!4m2!3m1!1s0x0:0x${BigInt(cid).toString(16)}` : '' };
}
