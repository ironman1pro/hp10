import type { APIRoute } from 'astro';
import fs from 'node:fs';
import { model, type Business } from '../../lib/model';
import { STATE } from '../../lib/places';
import { SERVICE } from '../../data/services';

// Compact list for the admin "Fix a business" search, including hidden businesses (so they can be un-hidden).
// Served under /admin/, which Cloudflare Access protects.
export const GET: APIRoute = () => {
  const all: Business[] = JSON.parse(fs.readFileSync('data/businesses.json', 'utf8'));
  const pros = new Set(model().pros.map((b) => b.id));
  const rows = all.filter((b) => STATE[b.st]?.cityBy[b.city] && SERVICE[b.service])
    .map((b) => [b.id, b.name, STATE[b.st].cityBy[b.city].name + ', ' + STATE[b.st].abbr, SERVICE[b.service].btn, b.phone, pros.has(b.id) ? b.slug : '']);
  return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
};
