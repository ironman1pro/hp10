import type { APIRoute } from 'astro';
import { SITE_URL, BRAND } from '../config';
import { footerData } from '../lib/render';
import { href } from '../lib/urls';

// A plain-text map of the site for AI assistants (llmstxt.org).
export const GET: APIRoute = () => {
  const f = footerData();
  const body = `# ${BRAND}\n\n> The 10 best-rated home service businesses (plumbers, electricians, HVAC, roofers and more) in each city and neighborhood we cover, ranked by Google star rating weighted by review count. Each list shows the date it was last checked.\n\n` +
    `## Method\n\n- [How we rank](${SITE_URL}/how-we-rank/): the ranking formula and data sources\n- [About](${SITE_URL}/about/)\n- [Contact](${SITE_URL}/contact/): fix or remove a listing\n\n` +
    `## Services\n\n${f.services.map((s) => `- [Best ${s.title}](${SITE_URL}${href([s.slug])})`).join('\n')}\n\n` +
    `## Places\n\n${f.states.map(({ st, cities }) => `- [${st.name}](${SITE_URL}${href([st.slug])}): ${cities.map((c) => `[${c.name}](${SITE_URL}${href([st.slug, c.slug])})`).join(', ')}`).join('\n')}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
