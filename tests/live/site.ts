// A stand-in for the site, for trying the whole "add a business" flow with real Google links and without touching live data:
// the real form and job functions, an empty throwaway database, and no secrets. Used by .github/workflows/try-links.yml.
//   npx tsx tests/live/site.ts [links file]      lines: link | cities and states ("austin-tx, ok"; empty = customers come to me) | service
import http from 'node:http'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import * as listing from '../../functions/api/forms/listing'; import * as scan from '../../functions/api/forms/scan'; import * as jobs from '../../functions/api/jobs/listings'; import * as fresh from '../../functions/new/[slug]';

const PORT = 4600, O = `http://localhost:${PORT}`, db = new DatabaseSync(':memory:');
const st = (s: string, v: any[] = []): any => ({ bind: (...x: any[]) => st(s, x), all: async () => ({ results: db.prepare(s).all(...v) }), first: async () => db.prepare(s).get(...v) ?? null, run: async () => ({ results: [], meta: { changes: Number(db.prepare(s).run(...v).changes) } }) });
const asset = (r: Request) => { const f = 'dist' + new URL(r.url).pathname; return f.endsWith('/') || !fs.existsSync(f) ? new Response(fs.existsSync(f) ? 'ok' : null, { status: fs.existsSync(f) ? 200 : 404 }) : new Response(r.method === 'HEAD' ? null : f.endsWith('/built.txt') ? '0' : fs.readFileSync(f)); };
const env: any = { DB: { prepare: (s: string) => st(s), batch: async (l: any[]) => { for (const x of l) await x.run(); return []; } }, TURNSTILE_SECRET: 'test', JOBS_KEY: process.env.JOBS_KEY, GITHUB_TOKEN: 'none', ASSETS: { fetch: async (r: Request) => asset(r) } };
let action = 'listing';
globalThis.fetch = (async (u: any) => { u = String(u); return u.includes('siteverify') ? Response.json({ success: true, hostname: 'localhost', action }) : u.endsWith('/dispatches') ? new Response(null, { status: 204 }) : Response.json(u.includes('/runs') ? { workflow_runs: [] } : { default_branch: 'main' }); }) as any;

const send = (h: any, path: string, body: any, ip: string) => h.onRequestPost({ env, request: new Request(O + path, { method: 'POST', headers: { Origin: O, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify({ email: 'test@example.com', token: 'test', ...body }) }) }) as Promise<Response>;
let n = 0;
for (const line of fs.readFileSync(process.argv[2] || 'tests/live/links.txt', 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'))) {
  const [link, where = '', service = ''] = line.split('|').map((x) => x.trim()), ip = `10.0.0.${++n}`;
  let r: Response;
  if (link.startsWith('update ')) { action = 'scan'; r = await send(scan, '/api/forms/scan', { b: link.slice(7) }, ip); action = 'listing'; }
  else { const parts = where.split(',').map((x) => x.trim()).filter(Boolean), serves = { cities: parts.filter((x) => x.length > 2).map((x) => ({ city: x.slice(0, -3), st: x.slice(-2) })), states: parts.filter((x) => x.length === 2) };
    r = await send(listing, '/api/forms/listing', { link, service, serviceArea: where ? 'on' : '', serves: JSON.stringify(serves) }, ip); }
  if (!r.ok) console.log(`NOT TAKEN ${link.slice(0, 90)}: ${await r.text()}`);
}
console.log(`${n} link(s) sent`);

http.createServer(async (q, s) => {
  const b: Buffer[] = []; for await (const c of q) b.push(c as Buffer);
  const u = new URL(q.url!, O), req = new Request(u, { method: q.method, headers: q.headers as any, body: q.method === 'POST' ? Buffer.concat(b) : undefined });
  let r: Response;
  if (u.pathname === '/api/jobs/listings') r = await (q.method === 'POST' ? jobs.onRequestPost : jobs.onRequestGet)({ env, request: req } as any);
  else if (u.pathname === '/result') { // what every sender would see, and whether the new page opens
    const rows = db.prepare('SELECT * FROM inbox ORDER BY created, rowid').all() as any[], out: string[] = [];
    for (const x of rows) { const page = x.status === 'live' && x.kind === 'listing' ? await fresh.onRequestGet({ env, request: new Request(`${O}/new/${x.slug}/`), params: { slug: x.slug } } as any) : null, h = page ? await page.text() : '';
      out.push([x.status.toUpperCase(), x.business || '-', x.code || '', x.note || '', x.options && x.options !== '[]' ? x.options : '', page ? `page ${page.status} · ${(h.match(/<title>(.*?)<\/title>/) || [])[1]} · ${(h.match(/name="robots" content="([^"]*)/) || [])[1]} · ${(h.match(/canonical" href="([^"]*)/) || [])[1]}` : '', String(x.link || x.slug || '').slice(0, 90)].filter(Boolean).join(' | ')); }
    r = new Response(out.join('\n') + '\n'); }
  else r = new Response(null, { status: 404 });
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer()));
}).listen(PORT, () => console.log('ready'));
