import type { APIRoute } from 'astro';
import { sitemapFiles, xml } from '../lib/sitemaps';

export function getStaticPaths() {
  return Object.keys(sitemapFiles()).map((name) => ({ params: { name } }));
}
export const GET: APIRoute = ({ params }) =>
  new Response(xml(sitemapFiles()[params.name!] || []), { headers: { 'Content-Type': 'application/xml' } });
