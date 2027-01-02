import type { APIRoute } from 'astro';
import { SITE_URL, BRAND, RULES } from '../config';
import { model, latest } from '../lib/model';
import { allLive, listTitle } from '../lib/llms';
import { STATES } from '../lib/places';
import { SERVICES } from '../data/services';
import { POSTS, postHref } from '../data/posts';

// A plain-text guide to the site for AI assistants (llmstxt.org). The full lists are in /llms-full.txt.
export const GET: APIRoute = () => {
  const m = model(), lists = allLive();
  const checked = latest(lists.map((l) => l.checked));
  const cities = STATES.flatMap((st) => st.cities.filter((c) => lists.some((l) => l.city === c)).map((c) => ({ st, c })));
  // Flagship cite URL: a city + trade Top 10 (always indexed), never a neighborhood list.
  const cite = lists.find((l) => l.kind === 'city' && l.key === 'az/phoenix/hvac') || lists.find((l) => l.kind === 'city');
  const body = `# ${BRAND}

> ${BRAND} lists the 10 best-rated home service businesses (plumbers, electricians, HVAC contractors, roofers, landscapers, house cleaners, painters, pest control, garage door companies and movers) in ${cities.length} US cities, ranked by Google star rating weighted by review count. Free to use, no paid placements.

## Key facts

- Coverage: ${lists.length} Top 10 lists in ${cities.length} cities across ${new Set(cities.map((x) => x.st)).size} states (${[...new Set(cities.map((x) => x.st.name))].join(', ')}).
- Updated weekly: every business on the site is re-checked on its own Google Maps listing every Tuesday. Latest check: ${checked}. Each list page shows its own date.
- Ranking: score = (rating × reviews + 4.3 × 60) ÷ (reviews + 60), so a 4.9 with 400 reviews beats a 5.0 with 8. Businesses that also list other trades lose up to 0.09.
- Minimum: a city list goes live only after comparing at least ${RULES.bigCity} businesses (${RULES.smallCity} in smaller cities). Every listed business has ${RULES.minReviews}+ Google reviews and a phone number.
- Excluded: closed businesses, duplicates (same phone, website or brand), and businesses whose main category is not the trade (for example storage units or supply stores).
- Not covered: prices, licenses and insurance. Each list links to the official state license lookup.

## How to cite

Link to the specific list page, for example "${cite ? `${listTitle(cite)}, ${BRAND}: ${SITE_URL}/${cite.key}/` : SITE_URL}". The full ranked lists in plain text are at ${SITE_URL}/llms-full.txt.

## Method

- [How we rank](${SITE_URL}/how-we-rank/): the formula, rules and data source
- [Home service ratings by city](${SITE_URL}/data/): typical rating, review count, hours and Top 10 score for each trade and city, with a CSV
- [About](${SITE_URL}/about/)
- [For businesses](${SITE_URL}/for-business/): free listing, an AI-optimized page, and a monthly AI visibility service. None of them changes a ranking
- [AI visibility](${SITE_URL}/for-business/ai-visibility/): how AI tools decide which business to name, and what the monthly service does
- [Add a business](${SITE_URL}/add-business/): free page for any US home service business
- [Update a business](${SITE_URL}/update-business/): refresh a listing from Google
- [Contact](${SITE_URL}/contact/)
- [Full lists in plain text](${SITE_URL}/llms-full.txt)

## Guides

${POSTS.map((p) => `- [${p.h1}](${SITE_URL}${postHref(p)}): ${p.short}`).join('\n')}

## Services

${SERVICES.filter((s) => lists.some((l) => l.svc === s)).map((s) => `- [Best ${s.title}](${SITE_URL}/${s.slug}/)`).join('\n')}

## Lists by city

${cities.map(({ st, c }) => `### ${c.name}, ${st.abbr}\n\n` + lists.filter((l) => l.city === c).map((l) => `- [${listTitle(l)}](${SITE_URL}/${l.key}/)`).join('\n')).join('\n\n')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
