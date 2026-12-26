// Businesses for the badge finder: [slug, name, place, badge key, title, rank].
// Rank 0 = Featured: a business with a page that isn't on a Top 10 list (added in the admin). It gets the silver badge.
// The badge key is the folder of its badge: "tx/austin/plumbers" (shared by that list) or "my/<slug>" (its own, updates by itself).
import type { APIRoute } from 'astro';
import { model } from '../../lib/model';
import { badgeOf, badgeKey } from '../../lib/featured';

export const GET: APIRoute = () => {
  const rows = model().pros.map((b) => { const x = badgeOf(b); return x && [b.slug, b.name, x.place, badgeKey(b), x.title, x.rank]; }).filter(Boolean);
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
};
