// Google Maps photos: section covers ("By owner", "Latest"...), then the listing photo, then review photos. Owner photos first,
// no Street View or videos, only googleusercontent links, max 5. Stored without a size; the page adds one.
export function photosFrom(e: { images?: unknown; thumbnail?: string; review_photos?: unknown }): string[] {
  const imgs: { title?: string; image?: string }[] = Array.isArray(e.images) ? e.images : [];
  const rank = (t = '') => (/owner/i.test(t) ? 0 : /latest|all|photos/i.test(t) ? 1 : 2);
  const list = imgs.filter((i) => i?.image && !/street|360|video/i.test(i.title || '')).sort((a, b) => rank(a.title) - rank(b.title)).map((i) => i.image!);
  if (e.thumbnail) list.push(e.thumbnail);
  // then photos customers attached to their reviews
  if (Array.isArray(e.review_photos)) for (const u of e.review_photos) if (typeof u === 'string') list.push(u);
  const out: string[] = [];
  for (const u of list) {
    let url: URL; try { url = new URL(u); } catch { continue; }
    if (!/(^|\.)googleusercontent\.com$/.test(url.hostname)) continue;
    const base = u.replace(/=[^/=]*$/, '');
    if (!out.includes(base)) out.push(base);
    if (out.length === 5) break;
  }
  return out;
}


/** Photo URL at a given size. Stored photos (R2) come in 3 widths: 320, 800, 1200. */
export const gsize = (base: string, w: number, _h: number) => `${base}-${w <= 400 ? 320 : w <= 1000 ? 800 : 1200}.webp`;
