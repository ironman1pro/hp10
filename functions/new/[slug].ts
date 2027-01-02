// A new or just updated business page, minutes after it was sent and before the site's next build: /new/<page>/
// The GitHub job makes the page exactly as the site would and stores it (functions/api/jobs/listings.ts); header, footer, styles and scripts
// come from the live site (/frame.txt). As soon as the live site was
// built with it, this address forwards to /pro/<page>/, so links given out here never break.
// For search engines there is one address only: the page's canonical is /pro/<page>/. Never add a noindex here.
import type { Env } from '../../functions-lib/auth';
import { q, hasDb } from '../../functions-lib/db';
import { fillFrame } from '../../src/lib/frame';

type E = Env & { ASSETS?: { fetch(r: Request | string): Promise<Response> } };
export const onRequestGet = async ({ request, env, params }: { request: Request; env: E; params: { slug: string } }) => {
  const url = new URL(request.url), slug = String(params.slug || '');
  if (slug.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return new Response(null, { status: 302, headers: { Location: '/' } });
  const to = () => new Response(null, { status: 302, headers: { Location: `/pro/${slug}/`, 'Cache-Control': 'no-store' } });
  try {
    const row = hasDb(env) ? await q(env, (db) => db.prepare('SELECT html, t FROM pages WHERE slug = ?1').bind(slug).first<{ html: string; t: number }>()) : null;
    if (!row || !env.ASSETS) return to();
    const get = async (f: string) => { const r = await env.ASSETS!.fetch(new Request(url.origin + f)); return r.ok ? r.text() : ''; };
    const [built, frame] = await Promise.all([get('/built.txt'), get('/frame.txt')]);
    if (!frame || Number(built.trim()) >= row.t) return to();
    return new Response(fillFrame(frame, JSON.parse(row.html)), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' } });
  } catch (e) { console.error('new page', e); return to(); }
};
