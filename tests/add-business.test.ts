// Adding a business: which link, which business, where it is, when a person should look, and the page that shows right away.
import test, { beforeEach } from 'node:test'; import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs';
import { onRequestPost as listing, onRequestGet as status } from '../functions/api/forms/listing';
import { onRequestPost as chooseOne } from '../functions/api/forms/choose';
import { onRequestGet as pull, onRequestPost as report } from '../functions/api/jobs/listings';
import { onRequestGet as inbox, onRequestPost as act } from '../functions/api/admin/messages';
import { onRequestGet as newPage } from '../functions/new/[slug]';
import { cleanLink, MAPS, lookupFor, linkRef, choose } from '../src/lib/maps-link';
import { doubts, optionsFrom } from '../src/lib/listing-checks';
import { homeOf, realArea, allUsCities, usCity } from '../src/lib/us-cities';
import { serveLabel, slugOf } from '../src/lib/service-area';
import { bookOf, search, whole } from '../src/client/serve-pick';
import { GET as cityList } from '../src/pages/data/us-cities.json.ts';
import { frameOf, fillFrame } from '../src/lib/frame';
import { headTags } from '../src/lib/shell';
import { state } from '../scripts/build-now.mjs';

// ---------- links ----------
test('links: what people really paste is understood', () => {
  for (const t of ['Joe Plumbing https://maps.app.goo.gl/AbC', 'maps.app.goo.gl/AbC', 'http://maps.app.goo.gl/AbC', '  https://maps.app.goo.gl/AbC ']) assert.equal(cleanLink(t), 'https://maps.app.goo.gl/AbC', t);
  assert.ok(!MAPS.test(cleanLink('123 Main St, Austin'))); });
test('links: a ?cid= link opens the listing by its number', () => { assert.match(lookupFor('https://maps.google.com/?cid=12345678901234567890'), /^https:\/\/www\.google\.com\/maps\/place\/_\/data=.*0xab54a98ceb1f0ad2$/); });
test('links: never the wrong business with a similar name', () => {
  const ref = linkRef('https://www.google.com/maps/search/The+Garage+Door+Repair+Rockville'), row = (title: string, place_id: string) => ({ title, place_id });
  assert.deepEqual(choose([row('West Montgomery Garage Door Repair', 'a')], ref), { why: 'none' });
  assert.equal((choose([row('West Montgomery Garage Door Repair', 'a'), row('The Garage Door Repair Rockville', 'b')], ref) as any).row.place_id, 'b');
  assert.deepEqual(choose([row('Joe Plumbing', 'a'), row('Joe Plumbing', 'b')], linkRef('https://www.google.com/maps/search/Joe+Plumbing')), { why: 'several' }); });
test('several fit: only businesses we can list are offered, without repeats', () => {
  const r = (title: string, place_id: string, category: string) => ({ title, place_id, category, link: `https://www.google.com/maps/place/${place_id}`, review_count: 3, review_rating: 4.5 });
  assert.deepEqual(optionsFrom([r('Joe', 'a', 'Plumber'), r('Joe', 'a', 'Plumber'), r('Joe Pizza', 'b', 'Pizza restaurant'), r('Joe HVAC', 'c', 'HVAC contractor')]).map((x) => x.name), ['Joe', 'Joe HVAC']); });

// ---------- cities ----------
const B = bookOf(JSON.parse(await (await (cityList as any)({})).text()));
const top = (q: string) => search(B, q).map((h) => h.label);
test('picker: finds what people type, the biggest city first', () => {
  assert.equal(top('aus')[0], 'Austin, TX'); assert.equal(top('Springfield mo')[0], 'Springfield, MO'); assert.equal(top('springfield, missouri')[0], 'Springfield, MO');
  assert.equal(top('tx')[0], 'All of Texas'); assert.equal(top('texas')[0], 'All of Texas'); assert.equal(top('All of Texas')[0], 'All of Texas'); assert.equal(top('new york')[0], 'All of New York'); assert.ok(top('new york').includes('New York, NY'));
  assert.equal(top('saint louis')[0], 'St. Louis, MO'); assert.equal(top('st louis')[0], 'St. Louis, MO'); assert.equal(top('ofallon mo')[0], "O'Fallon, MO"); assert.equal(top('mckin')[0], 'McKinney, TX'); assert.equal(top('kansas city')[0], 'Kansas City, MO');
  assert.deepEqual(top('zzzz'), []); assert.deepEqual(top(''), []); assert.ok(top('wash').length <= 7); });
test('picker: a half-typed name is never guessed', () => { const w = (q: string) => whole(search(B, q)[0], q); for (const q of ['austin', 'Austin, TX', 'springfield missouri', 'texas', 'tx', 'St Louis']) assert.ok(w(q), q); for (const q of ['george', 'aust', 'okla']) assert.ok(!w(q) || q === 'george', q); });
test('cities: every city of the site can be picked, and every one picked is understood by the server', () => {
  assert.ok(allUsCities().length > 30000);
  for (const h of B.hits) if (h.kind === 'city') { if (!usCity(h.st, h.city)) assert.fail(`${h.label} (${h.city})`); }
  assert.equal(slugOf("Coeur d'Alene"), 'coeur-dalene'); });
test('cities: made-up names never reach a page', () => { assert.deepEqual(realArea({ cities: [{ city: 'buy-cheap-pills', st: 'tx' }, { city: 'austin', st: 'tx' }], states: ['tx'] }).cities, [{ city: 'austin', st: 'tx' }]); });
test('hidden address: the home city is the picked one closest to Google’s map point', () => {
  const area = { cities: [{ city: 'san-antonio', st: 'tx' }, { city: 'round-rock', st: 'tx' }], states: [] };
  assert.equal(homeOf(area, 30.5, -97.7)?.city, 'Round Rock'); assert.equal(homeOf(area, 0, 0)?.city, 'San Antonio');
  assert.equal(homeOf({ cities: [{ city: 'columbus', st: 'ga' }, { city: 'phenix-city', st: 'al' }], states: [] }, 32.47, -85.0)?.city, 'Columbus', 'the first one picked wins over a neighbor');
  assert.equal(homeOf({ cities: [], states: ['mo'] }, 37.2, -93.3)?.city, 'Springfield'); assert.ok(['Colorado Springs', 'Pueblo', 'Castle Rock', 'Littleton'].includes(homeOf({ cities: [], states: ['co'] }, 38.998, -105.551)!.city), 'not the village under the point'); assert.equal(homeOf({ cities: [], states: [] }, 37.2, -93.3), null); });
test('labels spell cities right, also ones without a page', () => { assert.equal(serveLabel({ cities: [{ city: 'mcallen', st: 'tx' }], states: [] }), 'Serving McAllen, TX'); });

// ---------- when a person looks first ----------
const tx = { cities: [{ city: 'austin', st: 'tx' }], states: [] }, biz = { id: 'new', name: 'Joe Plumbing', phone: '+1 512-555-0100', lat: 30.3, lng: -97.7, area: tx };
const W = (o: any = {}) => ({ known: [], overrides: {}, held: [], ...o });
test('checks: a normal business passes, with or without reviews', () => { assert.equal(doubts(biz, W()), ''); assert.equal(doubts({ ...biz, area: null }, W()), ''); assert.equal(doubts({ ...biz, lat: 0, lng: 0 }, W()), ''); });
test('checks: same phone, different name', () => {
  assert.match(doubts(biz, W({ known: [{ id: 'x', name: 'Bug Busters Pest Control', phone: '(512) 555-0100' }] })), /Same phone number as “Bug Busters/);
  assert.equal(doubts(biz, W({ known: [{ id: 'x', name: "Joe's Plumbing & Heating LLC", phone: '(512) 555-0100' }] })), '', 'a second location or a longer name is fine');
  assert.equal(doubts(biz, W({ known: [{ id: 'new', name: 'Old Name Inc', phone: '(512) 555-0100' }] })), '', 'the same listing with a new name is fine'); });
test('checks: far from where they say they work', () => { assert.match(doubts({ ...biz, lat: 40.7, lng: -74 }, W()), /miles from where they say they work \(Austin, TX\)/); assert.equal(doubts({ ...biz, lat: 31.7, lng: -106.4, area: { cities: [], states: ['tx'] } }, W()), '', 'anywhere in a whole state is fine'); });
test('checks: blocked before, by listing or by phone', () => {
  assert.match(doubts(biz, W({ overrides: { new: { hide: true, off: 'block' } } })), /blocked before/); assert.match(doubts(biz, W({ held: [{ place: 'z', phone: '5125550100' }] })), /phone number belongs/);
  assert.match(doubts(biz, W({ known: [{ id: 'x', name: 'Joe Plumbing', phone: '(512) 555-0100' }], overrides: { x: { hide: true, off: 'block' } } })), /phone number belongs/);
  assert.equal(doubts(biz, W({ overrides: { new: { hide: true, off: 'admin' } } })), '', 'one that was only removed may come back'); });

// ---------- from form to page ----------
const ORIGIN = 'https://homepros10.com', KEY = 'k'.repeat(40); let env: any, started = 0, built = '0';
beforeEach(() => { const db = new DatabaseSync(':memory:'), st = (s: string, v: any[] = []): any => ({ bind: (...x: any[]) => st(s, x), all: async () => ({ results: db.prepare(s).all(...v) }), first: async () => db.prepare(s).get(...v) ?? null, run: async () => ({ results: [], meta: { changes: Number(db.prepare(s).run(...v).changes) } }) });
  started = 0; built = '0';
  env = { DB: { prepare: (s: string) => st(s), batch: async (l: any[]) => { for (const x of l) await x.run(); return []; } }, TURNSTILE_SECRET: 's', JOBS_KEY: KEY, GITHUB_TOKEN: 't',
    ASSETS: { fetch: async (r: Request) => new Response(r.url.endsWith('/built.txt') ? built : '<head><!--hp:head--></head><body data-ctx="%hp:ctx%"><main id="app"><!--hp:main--></main>') } };
  globalThis.fetch = (async (u: any) => { u = String(u); if (u.includes('siteverify')) return Response.json({ success: true, hostname: 'homepros10.com', action: 'listing' }); if (u.endsWith('/dispatches')) { started++; return new Response(null, { status: 204 }); } return Response.json(u.includes('/runs?') ? { workflow_runs: [] } : { default_branch: 'main' }); }) as any; });
const post = (h: any, path: string, body: any, ip = '1.1.1.1') => h({ env, request: new Request(ORIGIN + path, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY, 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }) }) as Promise<Response>;
const add = (x = {}, ip?: string) => post(listing, '/api/forms/listing', { link: 'https://maps.app.goo.gl/AbC', email: 'joe@example.com', token: 't', ...x }, ip);
const idOf = async (x = {}, ip?: string) => (await (await add(x, ip)).json()).id as string;
const see = async (id: string) => (await status({ env, request: new Request(`${ORIGIN}/api/forms/listing?id=${id}`) })).json() as any;
const job = (results: any[], pages: any[] = []) => post(report, '/api/jobs/listings', { results, pages });
const queue = async () => (await (await pull({ env, request: new Request(ORIGIN + '/api/jobs/listings', { headers: { Authorization: 'Bearer ' + KEY } }) })).json()) as any;
const box = async (b: string) => (await (await inbox({ env, request: new Request(`${ORIGIN}/x?box=${b}`) })).json()) as any;
const open = async (slug: string) => newPage({ env, request: new Request(`${ORIGIN}/new/${slug}/`), params: { slug } });

test('a whole state is enough', async () => { assert.equal((await add({ serviceArea: 'on', serves: '{"cities":[],"states":["tx"]}' })).status, 200); });
test('the database of the old version gets the new columns and keeps its messages', async () => {
  await env.DB.prepare('CREATE TABLE inbox (id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, topic TEXT, name TEXT, email TEXT, business TEXT, page TEXT, message TEXT, link TEXT, service TEXT, slug TEXT, note TEXT, tries INTEGER NOT NULL DEFAULT 0, hash TEXT, serviceArea INTEGER, serves TEXT, hold TEXT)').run();
  await env.DB.prepare('CREATE TABLE hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL)').run();
  await env.DB.prepare("INSERT INTO inbox (id, kind, status, created, message) VALUES ('old', 'contact', 'new', " + Math.floor(Date.now() / 1000) + ", 'Hi')").run();
  const id = await idOf(); assert.equal((await see(id)).status, 'new'); assert.equal((await queue()).requests.length, 1); assert.equal((await box('review')).items.length, 0); assert.equal((await open('nobody')).status, 302); assert.equal((await box('new')).items[0].id, 'old'); });
test('10 a day per person', async () => { for (let i = 0; i < 10; i++) assert.equal((await add({ link: 'https://maps.app.goo.gl/n' + i })).status, 200); assert.equal((await add({ link: 'https://maps.app.goo.gl/n11' })).status, 429); assert.equal((await add({ link: 'https://maps.app.goo.gl/n12' }, '2.2.2.2')).status, 200); });
test('which one is yours: the owner picks, and only from the list', async () => {
  const id = await idOf(), options = [{ name: 'Joe A', place: 'Austin, TX', rating: 5, reviews: 2, link: 'https://www.google.com/maps/place/A' }, { name: 'Joe B', place: 'Dallas, TX', rating: 4, reviews: 9, link: 'https://www.google.com/maps/place/B' }];
  await job([{ id, status: 'pick', options }]); let s = await see(id); assert.equal(s.status, 'pick'); assert.deepEqual(Object.keys(s.options[0]), ['name', 'place', 'rating', 'reviews']); assert.equal((await queue()).requests.length, 0);
  for (const n of [5, -1, 'x']) assert.equal((await post(chooseOne, '/c', { id, n })).status, 400);
  started = 0; assert.equal((await post(chooseOne, '/c', { id, n: 1 })).status, 200); assert.equal(started, 1); assert.equal((await queue()).requests[0].link, 'https://www.google.com/maps/place/B'); assert.equal((await post(chooseOne, '/c', { id, n: 0 })).status, 200); assert.equal((await queue()).requests[0].link, 'https://www.google.com/maps/place/B', 'a second tap changes nothing'); });
test('review: the sender never sees the reason; approve, reject and block work', async () => {
  const ids = [await idOf({ link: 'https://maps.app.goo.gl/1' }), await idOf({ link: 'https://maps.app.goo.gl/2' }), await idOf({ link: 'https://maps.app.goo.gl/3' })];
  await job(ids.map((id, i) => ({ id, status: 'review', business: 'Joe ' + i, note: 'Same phone number as “X”.', place: 'p' + i, phone: '512555010' + i })));
  const s = await see(ids[0]); assert.equal(s.status, 'review'); assert.ok(!JSON.stringify(s).includes('phone number')); assert.equal(s.business, 'Joe 0');
  const b = await box('review'); assert.equal(b.items.length, 3); assert.equal(b.counts.review, 3); assert.match(b.items[0].note, /Same phone/);
  for (const [i, action] of ['approve', 'reject', 'block'].entries()) await act({ env, request: new Request(ORIGIN + '/x', { method: 'POST', body: JSON.stringify({ id: ids[i], action }) }) });
  const g = await queue(); assert.deepEqual(g.requests.map((x: any) => [x.id, x.approved]), [[ids[0], 1]]); assert.deepEqual(g.blocked, [{ place: 'p2', phone: '5125550102' }]);
  for (const i of [1, 2]) assert.equal((await see(ids[i])).status, 'rejected'); assert.equal((await box('review')).items.length, 0); });
test('sending the same link again updates the request in line', async () => { const a = await idOf(), serves = '{"cities":[{"city":"austin","st":"tx"}],"states":[]}'; assert.equal(await idOf({ serviceArea: 'on', serves }), a); const q = (await queue()).requests; assert.equal(q.length, 1); assert.equal(q[0].serves, serves); });
test('instant page: shows before the site is rebuilt, then forwards to the page itself', async () => {
  await queue(); await job([], [{ slug: 'joe-austin-tx', t: 1000, html: JSON.stringify({ head: '<title>Joe $& Co</title>', ctx: '{}', main: '<h1>Joe</h1>' }) }]); built = '999';
  const r = await open('joe-austin-tx'), h = await r.text(); assert.equal(r.status, 200); assert.ok(h.includes('<title>Joe $& Co</title>') && h.includes('<main id="app"><h1>Joe</h1></main>')); assert.equal(r.headers.get('X-Robots-Tag'), null); assert.ok(!/noindex/.test(h));
  built = '1000'; const g = await open('joe-austin-tx'); assert.equal(g.status, 302); assert.equal(g.headers.get('Location'), '/pro/joe-austin-tx/');
  assert.equal((await open('nobody')).headers.get('Location'), '/pro/nobody/'); assert.equal((await open('../admin')).headers.get('Location'), '/'); });
test('instant page: only the job can store one', async () => { await queue(); const r = await report({ env, request: new Request(ORIGIN + '/x', { method: 'POST', headers: { Authorization: 'Bearer wrong' }, body: JSON.stringify({ pages: [{ slug: 'x', t: 1, html: '{}' }] }) }) }); assert.equal(r.status, 401); });
test('frame: takes the content out and puts another page in', () => {
  const page = '<head><meta a><title>A</title><x><!--/hp--><link></head><body data-ctx="{}"><header></header><main id="app"><p>A</p></main><footer></footer>', f = frameOf(page);
  assert.ok(!f.includes('<p>A</p>') && !f.includes('<title>A')); assert.equal(fillFrame(f, { head: '<title>B</title>', ctx: '{&quot;a&quot;:1}', main: '<p>B</p>' }), '<head><meta a><title>B</title><!--/hp--><link></head><body data-ctx="{&quot;a&quot;:1}"><header></header><main id="app"><p>B</p></main><footer></footer>'); assert.throws(() => frameOf('<html></html>')); });
test('search engines: normal pages say index, with their own address as canonical', () => { const h = headTags({ segs: ['pro', 'joe'], title: 'Joe', desc: 'd', h1: 'Joe', index: true, ld: [], ctx: { cat: null, place: null } } as any); assert.match(h, /name="robots" content="index, follow/); assert.match(h, /canonical" href="https:\/\/homepros10\.com\/pro\/joe\/"/); });
test('rebuilds: at most every 3 hours, and only when something waits', () => { const now = Date.parse('2027-01-02T12:00:00Z'), c = (message: string, h: number) => ({ message, at: new Date(now - h * 3600e3).toISOString() });
  assert.deepEqual([state([c('[CF-Pages-Skip] Listings', 1), c('Admin', 4)], now)].map((s) => [s.waiting, s.old])[0], [1, true]); assert.equal(state([c('[CF-Pages-Skip] Listings', 1), c('Admin', 2)], now).old, false); assert.equal(state([c('Admin', 9)], now).waiting, 0); });
test('the site keeps search engines away from nothing new: no page or function of this flow says noindex', () => { for (const f of ['src/pages/add-business/index.astro', 'src/pages/update-business/index.astro', 'functions/new/[slug].ts']) assert.ok(!/index: false|X-Robots|noindex['",]/i.test(fs.readFileSync(f, 'utf8')), f); });
