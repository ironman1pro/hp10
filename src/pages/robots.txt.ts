import type { APIRoute } from 'astro';
import { SITE_URL, INDEXABLE } from '../config';

// Search engines and AI assistants are welcome. Until INDEXABLE (real data + ALLOW_INDEXING), everything is blocked.
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'CCBot'];

export const GET: APIRoute = () => {
  const body = !INDEXABLE
    ? 'User-agent: *\nDisallow: /\n'
    : 'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\n' + AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /\nDisallow: /admin/\nDisallow: /api/`).join('\n\n') + `\n\nSitemap: ${SITE_URL}/sitemap-index.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain' } });
};
