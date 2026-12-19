import type { APIRoute } from 'astro';
import crypto from 'node:crypto';

// Which commit this deploy was built from (Cloudflare Pages sets CF_PAGES_COMMIT_SHA). scripts/ping.ts waits until
// the live site shows the commit it just pushed, so search engines are only told once the new pages are really live.
// Shows a fingerprint of the commit, not the commit ID itself, so the page can't be used to look up the repository.
export const buildTag = (sha: string) => crypto.createHash('sha256').update('hp10|' + sha).digest('hex').slice(0, 16);
export const GET: APIRoute = () => {
  const sha = process.env.CF_PAGES_COMMIT_SHA;
  return new Response((sha ? buildTag(sha) : 'local') + '\n', { headers: { 'Content-Type': 'text/plain' } });
};
