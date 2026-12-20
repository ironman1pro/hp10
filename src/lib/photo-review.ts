// Photo review (src/pages/photo-review/[n].astro): the businesses whose photos the site shows on photo cards and in the
// homepage hero, i.e. the #1-3 on every live list. Each gets a short code so picks can be written in data/photo-picks.json.
import { model, type Business } from './model';

export const REVIEW_PER_PAGE = 30;
export interface ReviewItem { code: string; b: Business; where: string[] }

let C: ReviewItem[] | undefined;
export function reviewItems(): ReviewItem[] {
  if (C) return C;
  const by = new Map<string, ReviewItem>();
  for (const l of model().live)
    for (let r = 0; r < 3; r++) {
      const b = l.items[r];
      if (!b?.gphotos?.length) continue;
      const where = `#${r + 1} ${l.svc.slug} ${l.hood ? l.hood.name + ', ' : ''}${l.city.name}`;
      const it = by.get(b.id);
      if (it) { if (it.where.length < 3) it.where.push(where); continue; }
      by.set(b.id, { code: '', b, where: [where] });
    }
  // Stable order (by place ID) so codes don't move around between builds
  C = [...by.values()].sort((a, z) => a.b.id.localeCompare(z.b.id));
  C.forEach((it) => (it.code = it.b.id.slice(-6)));
  return C;
}
