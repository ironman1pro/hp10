import type { APIRoute } from 'astro';
import { SITE_URL } from '../config';
import { sitemapFiles, fileLastmod } from '../lib/sitemaps';

export const GET: APIRoute = () => {
  const files = sitemapFiles();
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Object.entries(files).map(([name, entries]) => {
      const lm = fileLastmod(entries);
      return `<sitemap><loc>${SITE_URL}/sitemap-${name}.xml</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}</sitemap>`;
    }).join('\n') + '\n</sitemapindex>\n';
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
