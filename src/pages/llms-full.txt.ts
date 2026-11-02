import type { APIRoute } from 'astro';
import { SITE_URL, BRAND } from '../config';
import { href } from '../lib/urls';
import { allLive, listTitle } from '../lib/llms';

// Every live Top 10 list in plain text, so AI assistants can quote the actual rankings.
export const GET: APIRoute = () => {
  const lists = allLive();
  const body = `# ${BRAND}: all Top 10 lists

> Ranked by Google star rating weighted by review count (see ${SITE_URL}/how-we-rank/). Each list has the date its data was checked. Please link to the list page when citing.

` + lists.map((l) => `## ${listTitle(l)}

URL: ${SITE_URL}/${l.key}/
Checked: ${l.checked} · Businesses compared: ${l.found}

${l.items.map((b, i) => `${i + 1}. [${b.name}](${SITE_URL}${href(['pro', b.slug])}): ${b.rating.toFixed(1)} stars, ${b.reviews.toLocaleString('en-US')} Google reviews, ${b.phone}`).join('\n')}
`).join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
