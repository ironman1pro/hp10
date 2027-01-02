// The head of every page, in one place: the site's layout (src/layouts/Base.astro) and the instant pages of new businesses
// (functions/new/[slug].ts) use exactly the same title, description, canonical and robots tags.
import fs from 'node:fs';
import { BRAND, SITE_URL, INDEXABLE } from '../config';
import { SERVICE } from '../data/services';
import { href } from './urls';
import type { Page, Seo } from './render';

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function headTags(seo: Seo): string {
  const canonical = SITE_URL + href(seo.segs), index = seo.index && INDEXABLE;
  // Every title carries the brand (awareness) when it still fits in 50-60 characters; otherwise the query-matching title stays as it is
  const branded = seo.title.includes(BRAND) ? seo.title : `${seo.title} | ${BRAND}`;
  const title = branded.length <= 62 ? branded : seo.title;
  // Descriptions trimmed to what Google shows (160 characters)
  const desc = seo.desc && seo.desc.length > 160 ? seo.desc.slice(0, 157).replace(/\s+\S*$/, '') + '…' : seo.desc;
  // Share image: the branded card for this list, city or trade (public/share/, made by scripts/share-cards.ts)
  const sg = seo.share || seo.segs, svcIdx = sg.findIndex((x) => SERVICE[x]);
  const cards = [
    svcIdx >= 2 ? `${sg[0]}-${sg[1]}-${sg[svcIdx]}` : '', svcIdx >= 0 ? `svc-${sg[svcIdx]}` : '',
    sg.length >= 2 && sg[0] !== 'pro' ? `${sg[0]}-${sg[1]}` : '', 'home',
  ].filter(Boolean);
  const card = cards.find((c) => fs.existsSync(`public/share/${c}.jpg`));
  const image = card ? `${SITE_URL}/share/${card}.jpg` : SITE_URL + '/images/home-service-pro-greeting-homeowner.webp';
  const meta = (k: 'name' | 'property', n: string, v: string) => `<meta ${k}="${n}" content="${esc(v)}">`;
  return [
    `<title>${esc(title)}</title>`,
    desc && meta('name', 'description', desc),
    `<link rel="canonical" href="${esc(canonical)}">`,
    meta('name', 'robots', index ? 'index, follow, max-image-preview:large' : 'noindex, follow'),
    meta('property', 'og:type', 'website'), meta('property', 'og:site_name', BRAND), meta('property', 'og:title', title),
    desc && meta('property', 'og:description', desc),
    meta('property', 'og:url', canonical), meta('property', 'og:image', image),
    card && meta('property', 'og:image:width', '1200'), card && meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', title), meta('name', 'twitter:image', image), meta('name', 'twitter:card', 'summary_large_image'),
    seo.lastmod && meta('property', 'article:modified_time', seo.lastmod),
    seo.ld.length > 0 && `<script type="application/ld+json">${JSON.stringify(seo.ld.length === 1 ? seo.ld[0] : seo.ld).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n');
}

/** What is different from page to page. The rest (header, footer, styles, scripts) comes from the live site's own frame. */
export interface PageParts { head: string; ctx: string; main: string }
export const pageParts = (p: Page): PageParts => ({ head: headTags(p.seo), ctx: esc(JSON.stringify(p.seo.ctx)), main: p.html });
export { frameOf, fillFrame } from './frame';
