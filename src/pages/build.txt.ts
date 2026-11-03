import type { APIRoute } from 'astro';

// Which commit this deploy was built from (Cloudflare Pages sets CF_PAGES_COMMIT_SHA). scripts/ping.ts waits until
// the live site shows the commit it just pushed, so search engines are only told once the new pages are really live.
export const GET: APIRoute = () => new Response((process.env.CF_PAGES_COMMIT_SHA || 'local') + '\n', { headers: { 'Content-Type': 'text/plain' } });
