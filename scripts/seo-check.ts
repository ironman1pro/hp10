// Runs at the end of every build. If a page would tell Google to stay away, or misses what search engines need, the build fails and
// Cloudflare keeps the last good version of the site. Nothing that hurts SEO can go live by accident.
//   npx tsx scripts/seo-check.ts
import fs from 'node:fs';
import path from 'node:path';
import { SITE_URL, INDEXABLE } from '../src/config';
import { allPages } from '../src/lib/render';

/** The only pages that may say noindex: private or helper pages, and lists that are near-copies of another list (render.ts, listIndexed). */
const QUIET = new Set(['/404.html', '/admin/', '/saved/', '/badges/featured/', ...allPages().filter((p) => p.index === false).map((p) => '/' + p.segs.join('/') + '/')]);
const quiet = (u: string) => QUIET.has(u) || u.startsWith('/photo-review/');
const bad: string[] = [], titles = new Map<string, number>();
let pages = 0;
const one = (h: string, r: RegExp) => (h.match(r) || [])[1] || '';
function walk(dir: string) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) { walk(p); continue; }
    if (!f.name.endsWith('.html')) continue;
    const url = '/' + path.relative('dist', p).replace(/index\.html$/, ''), html = fs.readFileSync(p, 'utf8');
    pages++;
    if (quiet(url)) continue;
    const say = (why: string) => bad.push(`${url}: ${why}`), robots = one(html, /<meta name="robots" content="([^"]*)"/);
    if (/noindex|nofollow|none/i.test(robots) || !/^index, follow/.test(robots)) say(`robots is "${robots}"`);
    if ((html.match(/<meta name="robots"/g) || []).length !== 1) say('needs exactly one robots tag');
    if (one(html, /<link rel="canonical" href="([^"]*)"/) !== SITE_URL + url) say('canonical is not its own address');
    const title = one(html, /<title>([^<]*)/);
    if (!title) say('no title'); else titles.set(title, (titles.get(title) || 0) + 1);
    if (!one(html, /<meta name="description" content="([^"]*)"/)) say('no description');
    if (!/<h1[\s>]/.test(html)) say('no h1');
    // Links between our own pages must always count
    for (const a of html.match(/<a\s[^>]*>/g) || []) if (/rel="[^"]*nofollow/.test(a) && /href="(?:\/|https:\/\/homepros10\.com)/.test(a)) { say('nofollow on a link to our own site'); break; }
  }
}
if (!INDEXABLE) { console.log('SEO check skipped: indexing is off in src/config.ts.'); process.exit(0); }
walk('dist');
if (/^Disallow: \/$/m.test(fs.readFileSync('dist/robots.txt', 'utf8'))) bad.push('/robots.txt blocks the whole site');
if (/X-Robots-Tag/i.test(fs.readFileSync('dist/_headers', 'utf8'))) bad.push('/_headers sends X-Robots-Tag');
const twice = [...titles].filter(([, n]) => n > 1).length;
console.log(`SEO check: ${pages} pages, ${bad.length} problem(s)${twice ? `, ${twice} title(s) used more than once` : ''}.`);
if (bad.length) { console.error(bad.slice(0, 40).join('\n')); process.exit(1); }
