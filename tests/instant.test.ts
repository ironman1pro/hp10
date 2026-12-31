// Instant listings and the city limit setting, against a stand-in for GitHub.  npx tsx --test tests/*.test.ts
import test, { beforeEach } from 'node:test'; import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequestPost as listing, onRequestGet as status } from '../functions/api/forms/listing';
import { onRequestGet as pull, onRequestPost as report } from '../functions/api/jobs/listings';
import { onRequestPost as plan } from '../functions/api/admin/plan';
import { INSTANT_PER_DAY } from '../functions-lib/instant';
const ORIGIN = 'https://homepros10.com', KEY = 'k'.repeat(40);
let env: any, runs: string[], started: any[], files: Record<string, any>, down = false;
beforeEach(() => { const db = new DatabaseSync(':memory:'); const st = (q: string, v: any[] = []): any => ({ bind: (...x: any[]) => st(q, x), all: async () => ({ results: db.prepare(q).all(...v) }), first: async () => db.prepare(q).get(...v) ?? null, run: async () => ({ results: [], meta: { changes: Number(db.prepare(q).run(...v).changes) } }) });
  env = { DB: { prepare: (q: string) => st(q), batch: async (l: any[]) => { for (const x of l) await x.run(); return []; } }, TURNSTILE_SECRET: 's', JOBS_KEY: KEY, GITHUB_TOKEN: 't' }; runs = []; started = []; down = false;
  files = { 'data/settings.json': { citiesPerWeek: 1, other: 'kept' }, 'data/publish-state.json': { lists: { 'tx/austin/plumbers': new Date().toISOString().slice(0, 10) } }, 'data/scrape-plan.json': [{ id: 'p001', state: 'TX', city: 'El Paso', status: 'pending' }] };
  globalThis.fetch = (async (u: any, i: any = {}) => { u = String(u);
    if (u.includes('siteverify')) return Response.json({ success: true, hostname: 'homepros10.com', action: 'listing' });
    if (down) return new Response('no', { status: 502 });
    const m = u.match(/contents\/(data\/[^?]+)/);
    if (m) { if (i.method === 'PUT') { files[m[1]] = JSON.parse(Buffer.from(JSON.parse(i.body).content, 'base64').toString()); return Response.json({}); } return Response.json({ sha: '1', content: Buffer.from(JSON.stringify(files[m[1]])).toString('base64') }); }
    if (u.endsWith('/dispatches')) { started.push(JSON.parse(i.body)); return new Response(null, { status: 204 }); }
    if (u.includes('/runs?')) return Response.json({ workflow_runs: runs.map((status) => ({ status })) });
    return Response.json({ default_branch: 'main' }); }) as any; });
let n = 0;
const send = () => listing({ env, request: new Request(ORIGIN + '/api/forms/listing', { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '9.9.9.' + ++n }, body: JSON.stringify({ email: 'joe@example.com', link: 'https://maps.app.goo.gl/x' + n, service: '', token: 'listing:' + n }) }) });
const waiting = async (q = '') => (await (await pull({ env, request: new Request(ORIGIN + '/api/jobs/listings' + q, { headers: { Authorization: 'Bearer ' + KEY } }) })).json()).requests.length;
test('a request starts the job at once', async () => { assert.equal((await send()).status, 200); assert.deepEqual(started, [{ ref: 'main', inputs: { fresh: 'yes' } }]); });
test('sending the same waiting link again starts the job, and does not queue it twice', async () => {
  const body = { email: 'joe@example.com', link: 'https://maps.app.goo.gl/same', service: '', token: 'listing:same' };
  const post = () => listing({ env, request: new Request(ORIGIN + '/api/forms/listing', { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '8.8.8.8' }, body: JSON.stringify(body) }) });
  const first = await (await post()).json(); started = [];
  const again = await (await post()).json();
  assert.equal(again.id, first.id); assert.equal(started.length, 1); assert.equal(await waiting(), 1);
});
test('a run that has not begun takes the next request along; a running one does not', async () => { runs = ['queued']; await send(); assert.equal(started.length, 0); runs = ['in_progress', 'completed']; await send(); assert.equal(started.length, 1); });
test('a flood starts only so many jobs a day, and nothing is lost', async () => { for (let i = 0; i < INSTANT_PER_DAY + 4; i++) assert.equal((await send()).status, 200); assert.equal(started.length, INSTANT_PER_DAY); assert.equal(await waiting(), INSTANT_PER_DAY + 4); });
test('GitHub down: the request is still saved for the night', async () => { down = true; const { id } = await (await send()).json(); assert.equal(await waiting(), 1); assert.equal((await env.DB.prepare('SELECT hold FROM inbox WHERE id = ?').bind(id).first() as { hold: string }).hold, 'fail'); });
test('past the daily cap, the request is marked for tonight', async () => {
  for (let i = 0; i < INSTANT_PER_DAY; i++) await send();
  const { id } = await (await send()).json();
  assert.equal(started.length, INSTANT_PER_DAY);
  assert.equal((await env.DB.prepare('SELECT hold FROM inbox WHERE id = ?').bind(id).first() as { hold: string }).hold, 'cap');
});
test('second tries are only for the night', async () => { const { id } = await (await send()).json(); assert.equal(await waiting('?fresh=1'), 1); await report({ env, request: new Request(ORIGIN + '/x', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ results: [{ id, status: 'retry' }] }) }) }); assert.equal(await waiting('?fresh=1'), 0); assert.equal(await waiting(), 1); });
const act = (b: any) => plan({ env, request: new Request(ORIGIN + '/api/admin/plan', { method: 'POST', body: JSON.stringify(b) }) });
test('the admin changes the limit; other settings stay', async () => { assert.equal((await act({ action: 'pace', perWeek: 3 })).status, 200); assert.deepEqual(files['data/settings.json'], { citiesPerWeek: 3, other: 'kept' }); for (const x of [8, -1, 1.5, '2', null]) assert.equal((await act({ action: 'pace', perWeek: x })).status, 400); });
test('Start now follows the saved limit', async () => { assert.equal((await act({ action: 'start' })).status, 409); files['data/settings.json'].citiesPerWeek = 0; assert.match((await (await act({ action: 'start' })).json()).error, /paused/); files['data/settings.json'].citiesPerWeek = 7; files['data/publish-state.json'].lists['tx/austin/plumbers'] = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10); assert.equal((await act({ action: 'start' })).status, 200); });
test('a new sender gets the page address before the page opens, and it still counts as waiting', async () => {
  const { id } = await (await send()).json(); const post = (results: any[]) => report({ env, request: new Request(ORIGIN + '/x', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ results }) }) });
  const see = async () => (await status({ env, request: new Request(ORIGIN + '/api/forms/listing?id=' + id) })).json();
  await post([{ id, status: 'saved', slug: 'joe-austin-tx', business: 'Joe' }]); let s = await see(); assert.equal(s.status, 'new'); assert.equal(s.slug, 'joe-austin-tx'); assert.equal(s.tries, 0); assert.equal(await waiting(), 1);
  await post([{ id, status: 'live', slug: 'joe-austin-tx', business: 'Joe' }]); await post([{ id, status: 'saved', slug: 'x', business: 'x' }]); s = await see(); assert.equal(s.status, 'live'); assert.equal(s.slug, 'joe-austin-tx'); });
