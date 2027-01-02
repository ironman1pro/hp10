import { SITE_URL } from '../config';
import { allPages, dataChanged } from './render';
import { href } from './urls';
import { latest } from './model';
import { POSTS, postHref, postsChanged } from '../data/posts';

export interface Entry { loc: string; lastmod?: string }

/** Sitemap files: "main" (home, trust pages, service hubs), one per state, one per state for business pages.
 *  Only live pages that may be indexed (INDEX_PAGES in src/config.ts) are listed. Each <lastmod> is the page's last real change (see listChanged/proChanged in model.ts),
 *  so it only moves when the content really changed, and search engines keep trusting it. */
export function sitemapFiles(): Record<string, Entry[]> {
  const files: Record<string, Entry[]> = { main: [{ loc: SITE_URL + '/' }, { loc: SITE_URL + '/how-we-rank/' }, { loc: SITE_URL + '/for-business/' }, { loc: SITE_URL + '/for-business/ai-visibility/' }, { loc: SITE_URL + '/for-business/example/' }, { loc: SITE_URL + '/for-business/free-example/' }, { loc: SITE_URL + '/data/', lastmod: dataChanged() }, { loc: SITE_URL + '/about/' }, { loc: SITE_URL + '/contact/' }, { loc: SITE_URL + '/add-business/' }, { loc: SITE_URL + '/update-business/' }, { loc: SITE_URL + '/sitemap/' }, { loc: SITE_URL + '/badges/' },
    { loc: SITE_URL + '/blog/', lastmod: postsChanged() }, ...POSTS.map((p) => ({ loc: SITE_URL + postHref(p), lastmod: p.checked }))] };
  for (const p of allPages()) if (p.index !== false) (files[p.sitemap] ||= []).push({ loc: SITE_URL + href(p.segs), lastmod: p.lastmod });
  // Drop empty child sitemaps so the index only lists files that have URLs.
  for (const name of Object.keys(files)) if (!files[name].length) delete files[name];
  return files;
}

export const fileLastmod = (entries: Entry[]) => latest(entries.map((e) => e.lastmod || ''));

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function xml(entries: Entry[]) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.map((e) => `<url><loc>${x(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n';
}
