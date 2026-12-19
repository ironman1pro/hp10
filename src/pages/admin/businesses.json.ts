import type { APIRoute } from 'astro';
import fs from 'node:fs';
import { model, type Business } from '../../lib/model';
import { STATE } from '../../lib/places';
import { SERVICE } from '../../data/services';

// Every business on the site (plus ones removed in the admin, so they can be restored), for the admin Businesses tab.
// Served under /admin/, which needs the admin login. Built with the site, so opening the admin costs no API calls.
// Row: [id, name, service slug, "st/city", rating, reviews, phone, page slug, ranks [[rank, list title, list key]...], manual 0|1]
export const GET: APIRoute = () => {
  const m = model();
  const title = (l: { kind: string; spec?: { title: string }; svc: { title: string }; hood?: { name: string } }) =>
    l.kind === 'spec' ? l.spec!.title : l.kind === 'h24' ? '24-Hour ' + l.svc.title : l.svc.title + (l.hood ? ' near ' + l.hood.name : '');
  const row = (b: Business) => {
    const city = STATE[b.st]?.cityBy[b.city];
    return [b.id, b.name, b.service, `${b.st}/${b.city}`, b.rating, b.reviews, b.phone, b.slug,
      (m.ranksBy.get(b.id) || []).map((r) => [r.rank, title(r.list as never), r.list.key]), b.id.startsWith('manual-') || m.added.has(b.id) ? 1 : 0, city ? city.name + ', ' + STATE[b.st].abbr : b.city];
  };
  const seen = new Set<string>(), rows: unknown[] = [];
  for (const b of m.pros) { seen.add(b.id); rows.push(row(b)); }
  // Removed in the admin: no longer in the model, so take them from the raw data
  const overrides: Record<string, { hide?: boolean }> = JSON.parse(fs.readFileSync('data/overrides.json', 'utf8') || '{}');
  const raw: Business[] = JSON.parse(fs.readFileSync('data/businesses.json', 'utf8'));
  for (const b of raw) if (overrides[b.id] && !seen.has(b.id) && SERVICE[b.service]) { seen.add(b.id); rows.push(row({ ...b, slug: '' } as Business)); }
  // Added by hand but not ranking anywhere yet
  for (const b of m.businesses) if (b.id.startsWith('manual-') && !seen.has(b.id)) { seen.add(b.id); rows.push(row(b)); }
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
};
