// After the build: every URL we ever published that no longer exists gets a 301 to the closest live page.
// Writes dist/_redirects (Cloudflare Pages). Free plan limit: 2,000 rules.
// Also writes dist/frame.txt: a business page without its content, for the instant pages of new businesses (functions/new/[slug].ts).
import fs from 'node:fs';
import { allPages } from '../src/lib/render';
import { frameOf } from '../src/lib/frame';

const hist: Record<string, string[]> = fs.existsSync('data/url-history.json') ? JSON.parse(fs.readFileSync('data/url-history.json', 'utf8')) : {};
const live = new Set(['/', ...allPages().map((p) => '/' + p.segs.join('/') + '/')]);
// The old owners' page. Query strings come along (?b=, ?id=, ?add), and the new pages understand them.
const lines: string[] = ['/free-listing/ /add-business/ 301', '/free-listing /add-business/ 301'];
for (const [url, chain] of Object.entries(hist)) {
  if (live.has(url)) continue;
  const to = chain.find((c) => live.has(c)) || '/';
  lines.push(`${url} ${to} 301`);
}
if (lines.length > 2000) console.warn(`WARNING: ${lines.length} redirects; Cloudflare Pages allows 2,000. Move older ones to Bulk Redirects.`);
fs.writeFileSync('dist/_redirects', lines.slice(0, 2000).join('\n') + (lines.length ? '\n' : ''));
console.log(`Redirects: ${lines.length} retired URL(s) now point to live pages.`);

const any = allPages().find((p) => p.segs[0] === 'pro');
if (any) fs.writeFileSync('dist/frame.txt', frameOf(fs.readFileSync(`dist/${any.segs.join('/')}/index.html`, 'utf8')));
