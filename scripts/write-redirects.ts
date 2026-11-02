// After the build: every URL we ever published that no longer exists gets a 301 to the closest live page.
// Writes dist/_redirects (Cloudflare Pages). Free plan limit: 2,000 rules.
import fs from 'node:fs';
import { allPages } from '../src/lib/render';

const hist: Record<string, string[]> = fs.existsSync('data/url-history.json') ? JSON.parse(fs.readFileSync('data/url-history.json', 'utf8')) : {};
const live = new Set(['/', ...allPages().map((p) => '/' + p.segs.join('/') + '/')]);
const lines: string[] = [];
for (const [url, chain] of Object.entries(hist)) {
  if (live.has(url)) continue;
  const to = chain.find((c) => live.has(c)) || '/';
  lines.push(`${url} ${to} 301`);
}
if (lines.length > 2000) console.warn(`WARNING: ${lines.length} redirects; Cloudflare Pages allows 2,000. Move older ones to Bulk Redirects.`);
fs.writeFileSync('dist/_redirects', lines.slice(0, 2000).join('\n') + (lines.length ? '\n' : ''));
console.log(`Redirects: ${lines.length} retired URL(s) now point to live pages.`);
