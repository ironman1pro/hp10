import type { APIRoute } from 'astro';
import { SITE_URL } from '../../config';
import { marketRows } from '../../lib/render';

// The numbers behind /data/, one row per city and trade. Rebuilt with the site.
export const csv = () => ['state,city,trade,businesses_compared,typical_rating,typical_reviews,pct_rated_4_8_or_higher,pct_listing_24_7_hours,pct_open_weekends,top_10_score,number_1_score,last_checked,url',
  ...marketRows().map((r) => [r.l.state.abbr, `"${r.l.city.name}"`, `"${r.l.svc.title}"`, r.n, r.rating.toFixed(1), Math.round(r.reviews), Math.round(r.top), Math.round(r.h24), Math.round(r.weekend), r.cut.toFixed(2), r.first.toFixed(2), r.l.checked, `${SITE_URL}/${r.l.key}/`].join(','))].join('\n') + '\n';
export const GET: APIRoute = () => new Response(csv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
