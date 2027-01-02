// The public forms against a real SQLite database and a stand-in for Cloudflare's spam check.  npx tsx --test tests/*.test.ts
import test, { beforeEach } from 'node:test'; import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequestPost as contact } from '../functions/api/forms/contact';
import { onRequestPost as listing, onRequestGet as status } from '../functions/api/forms/listing';
import { onRequestPost as scan, onRequestGet as left } from '../functions/api/forms/scan';
import { onRequestGet as pull, onRequestPost as report } from '../functions/api/jobs/listings';
import { onRequestGet as inbox, onRequestPost as act } from '../functions/api/admin/messages';
import { onRequest as adminGate } from '../functions/api/admin/_middleware';
import { onRequestPost as login } from '../functions/api/admin/login';

const d1 = () => { const db = new DatabaseSync(':memory:');
  const st = (sql: string, v: unknown[] = []): any => ({ bind: (...x: unknown[]) => st(sql, x), all: async () => { const s = db.prepare(sql); return { results: s.all(...(v as [])) }; }, first: async () => db.prepare(sql).get(...(v as [])) ?? null, run: async () => ({ results: [], meta: { changes: Number(db.prepare(sql).run(...(v as [])).changes) } }) });
  return { prepare: (s: string) => st(s), batch: async (l: any[]) => { const o = []; for (const x of l) o.push(await x.run()); return o; }, raw: db } as any; };
const ORIGIN = 'https://homepros10.com', KEY = 'k'.repeat(40);
let env: any, verify: any, checks = 0;
beforeEach(() => { env = { DB: d1(), TURNSTILE_SECRET: 's', JOBS_KEY: KEY, ADMIN_PASSWORD: 'correct horse battery' }; verify = { success: true, hostname: 'homepros10.com' }; checks = 0;
  globalThis.fetch = (async (u: string, i: any) => { assert.match(String(u), /siteverify/); checks++; if (verify === 'down') throw new Error('down'); const b = JSON.parse(i.body); return new Response(JSON.stringify({ action: b.response.split(':')[0], ...verify })); }) as any; });
const post = (h: any, path: string, body: any, o: any = {}) => h({ env, request: new Request(ORIGIN + path, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': o.ip || '1.1.1.1', ...(o.headers || {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) }) }) as Promise<Response>;
const msg = (x = {}) => ({ topic: 'question', name: 'Ana Diaz', email: 'ana@example.com', message: 'Hello, how often do you update the lists?', token: 'contact:1', ...x });
const send = (x = {}, o = {}) => post(contact, '/api/forms/contact', msg(x), o);
const count = (w = '1=1') => { try { return (env.DB.raw.prepare(`SELECT COUNT(*) n FROM inbox WHERE ${w}`).get() as any).n; } catch { return 0; } };

test('a real message is saved, and tables create themselves', async () => { assert.equal((await send()).status, 200); assert.equal(count("status='new'"), 1); });
test('double click saves once', async () => { await send(); await send(); assert.equal(count(), 1); });
test('honeypot: looks fine to the bot, nothing saved, no check spent', async () => { assert.equal((await send({ company_url: 'x' })).status, 200); assert.equal(count(), 0); assert.equal(checks, 0); });
test('other sites, wrong formats and huge posts are refused before the check', async () => {
  assert.equal((await send({}, { headers: { Origin: 'https://evil.com' } })).status, 403);
  assert.equal((await send({}, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await post(contact, '/x', 'x'.repeat(30000))).status, 413); assert.equal((await post(contact, '/x', '[1]')).status, 400); assert.equal(checks, 0); });
test('failed, reused, wrong-site or wrong-form checks are refused', async () => {
  verify = { success: false }; assert.equal((await send()).status, 403);
  verify = { success: true, hostname: 'evil.com' }; assert.equal((await send()).status, 403);
  verify = { success: true, hostname: 'homepros10.com' }; assert.equal((await send({ token: 'listing:1' })).status, 403);
  assert.equal((await send({ token: '' })).status, 400); assert.equal(count(), 0); });
test('if the check is unreachable the message is refused, never let through', async () => { verify = 'down'; assert.equal((await send()).status, 503); assert.equal(count(), 0); });
test('5 a day per visitor, others unaffected', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await send({ message: 'Message number ' + i })).status, 200);
  assert.equal((await send({ message: 'One too many here' })).status, 429); assert.equal((await send({ message: 'Another person writes' }, { ip: '2.2.2.2' })).status, 200); });
test('no IP address is stored', async () => { await send({}, { ip: '203.0.113.77' }); const all = JSON.stringify([env.DB.raw.prepare('SELECT * FROM inbox').all(), env.DB.raw.prepare('SELECT * FROM hits').all()]); assert.ok(!all.includes('203.0.113')); });
test('bad fields name the field', async () => { for (const [x, f] of [[{ email: 'nope' }, 'email'], [{ name: '' }, 'name'], [{ message: 'hi' }, 'message'], [{ topic: 'fix', business: '' }, 'business']] as const) { const r = await send(x); assert.equal(r.status, 400); assert.equal((await r.json()).field, f); } });
test('advertising goes to Spam, not lost', async () => { await send({ message: 'We sell backlinks and seo services, see https://x.com' }); assert.equal(count("status='spam'"), 1); });
test('SQL in a message is just text', async () => { await send({ message: "'); DROP TABLE inbox; -- hello there" }); assert.equal(count(), 1); });
test('unset setup answers politely', async () => { env = {}; assert.equal((await send()).status, 503); });

const add = (x = {}, o = {}) => post(listing, '/api/forms/listing', { link: 'https://maps.app.goo.gl/AbC123', service: 'plumbers', email: 'joe@example.com', token: 'listing:1', ...x }, o);
const see = async (id: string) => (await status({ env, request: new Request(`${ORIGIN}/api/forms/listing?id=${id}`) })) as Response;
const job = (h: any, body?: any, key = KEY) => h({ env, request: new Request(ORIGIN + '/api/jobs/listings', { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + key }, body: body && JSON.stringify(body) }) }) as Promise<Response>;
test('listing: service-area choice is stored for the job', async () => {
  for (const serves of ['', '{"cities":[],"states":[]}', undefined]) { const r = await add({ serviceArea: 'on', serves }); assert.equal(r.status, 400); assert.equal((await r.json()).field, 'serves'); }
  const serves = '{"cities":[{"city":"austin","st":"tx"}],"states":["ok"]}', { id } = await (await add({ serviceArea: 'on', serves })).json();
  const [row] = (await (await job(pull)).json()).requests;
  assert.equal(row.id, id); assert.equal(row.serviceArea, 1); assert.equal(row.serves, serves);
  const plain = await (await add({ link: 'https://maps.app.goo.gl/Plain1' }, { ip: '3.3.3.3' })).json();
  const rows = (await (await job(pull)).json()).requests;
  assert.equal(rows.find((x: { id: string }) => x.id === plain.id).serviceArea, 0); });
test('listing: only Google Maps links', async () => {
  for (const link of ['https://evil.com/maps', 'https://google.com.evil.com/maps/place/x', 'http://localhost/', 'javascript:alert(1)', 'https://evil.com/?https://maps.app.goo.gl/x', 'https://www.google.com/url?q=evil', 'https://maps.app.goo.gl@evil.com/x']) assert.equal((await add({ link })).status, 400, link);
  for (const link of ['https://maps.app.goo.gl/AbC', 'https://www.google.com/maps/place/Joe+Plumbing/@30,-97,17z', 'https://share.google/xyz']) assert.equal((await add({ link }, { ip: link })).status, 200, link);
  await add({ link: 'https://www.google.com/maps/x\nhttps://evil.com' }); assert.equal(count("link LIKE '%evil%'"), 0, 'only the Google link of a paste is kept'); });
test('listing: whole journey, from form to live page', async () => {
  const { id } = await (await add()).json(); assert.equal((await (await see(id)).json()).status, 'new');
  assert.equal((await (await add()).json()).id, id, 'the same link is not queued twice');
  const got = (await (await job(pull)).json()).requests; assert.equal(got.length, 1); assert.deepEqual(Object.keys(got[0]).sort(), ['approved', 'id', 'kind', 'link', 'serves', 'service', 'serviceArea', 'slug']);
  await job(report, { results: [{ id, status: 'live', slug: 'joe-austin-tx', business: 'Joe' }] });
  { const { created, ...s } = await (await see(id)).json(); assert.ok(created > 0); assert.deepEqual(s, { kind: 'listing', status: 'live', slug: 'joe-austin-tx', business: 'Joe', note: '', hold: '', code: '', options: [], stage: 'done', tries: 0 }); } assert.equal((await (await job(pull)).json()).requests.length, 0); });
test('listing: tries 3 nights, then says so', async () => { const { id } = await (await add()).json(); for (let i = 0; i < 3; i++) { assert.equal((await (await job(pull)).json()).requests.length, 1); await job(report, { results: [{ id, status: 'retry', note: 'n' }] }); } assert.equal((await (await see(id)).json()).status, 'rejected'); });
test('job door: needs the key', async () => { assert.equal((await job(pull, undefined, 'wrong')).status, 401); env.JOBS_KEY = ''; assert.equal((await job(pull, undefined, '')).status, 401); env.JOBS_KEY = 'short'; assert.equal((await job(pull, undefined, 'short')).status, 401); });
test('status needs a real id', async () => { assert.equal((await see('1')).status, 404); assert.equal((await see(crypto.randomUUID())).status, 404); });
test('old records are deleted', async () => { await send(); env.DB.raw.exec('UPDATE inbox SET created = created - 181*86400'); await job(pull); assert.equal(count(), 0); });

test('admin inbox: closed without login, works with it', async () => {
  await send(); const url = ORIGIN + '/api/admin/messages';
  assert.equal((await adminGate({ env, request: new Request(url), data: {}, next: async () => new Response('open') } as any)).status, 401);
  const box = async (b = 'new') => (await (await inbox({ env, request: new Request(`${url}?box=${b}`) })).json()) as any;
  const id = (await box()).items[0].id; await act({ env, request: new Request(url, { method: 'POST', body: JSON.stringify({ id, action: 'done' }) }) });
  assert.equal((await box()).items.length, 0); assert.equal((await box('done')).items.length, 1); });
test('login: locked after 10 wrong tries, even with the right password', async () => {
  const setTO = globalThis.setTimeout; (globalThis as any).setTimeout = (f: any) => setTO(f, 0);
  const go = (pw: string, ip = '9.9.9.9') => login({ env, request: new Request(ORIGIN + '/api/admin/login', { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: new URLSearchParams({ password: pw }) }) });
  for (let i = 0; i < 10; i++) assert.equal((await go('no')).status, 401);
  assert.match(await (await go('correct horse battery')).text(), /Too many/); assert.equal((await go('correct horse battery', '8.8.8.8')).status, 303); globalThis.setTimeout = setTO; });

let ip = 0;
const rescan = (b = 'joe-austin-tx', o = {}) => post(scan, '/api/forms/scan', { b, email: 'joe@example.com', token: 'scan:1' }, { ip: '7.7.7.' + ++ip, ...o });
const quota = async (b = 'joe-austin-tx') => (await (await left({ env, request: new Request(`${ORIGIN}/api/forms/scan?b=${b}`) })).json()) as { left: number; next: number; active: string };
const finish = async (status = 'live') => { const r = await rescan(); const { id } = await r.json(); await job(report, { results: [{ id, status, slug: 'joe-austin-tx' }] }); return r.status; };
test('scan: 3 a week per business, then refused with the date of the next one', async () => {
  for (let i = 0; i < 3; i++) { assert.equal((await quota()).left, 3 - i); assert.equal(await finish(), 200); }
  const r = await rescan(), j = await r.json(); assert.equal(r.status, 429); assert.ok(Math.abs(j.next - Date.now() / 1000 - 7 * 86400) < 5); assert.equal((await quota()).left, 0);
  assert.equal((await quota('other-austin-tx')).left, 3, 'other businesses are not affected');
  env.DB.raw.exec('UPDATE inbox SET created = created - 7*86400 - 5 WHERE rowid = (SELECT MIN(rowid) FROM inbox)'); assert.equal((await quota()).left, 1, 'a scan frees up after exactly 7 days'); });
test('scan: clicking twice joins the scan under way', async () => { const [a, b] = await Promise.all([rescan(), rescan()]); assert.equal((await a.json()).id, (await b.json()).id); assert.equal(count("kind='scan'"), 1); assert.ok((await quota()).active); });
test('scan: one that Google did not answer does not count', async () => { for (let i = 0; i < 3; i++) await finish('rejected'); assert.equal((await quota()).left, 3); });
test('scan: only real pages, only from our form', async () => {
  for (const b of ['', '../x', 'A B', "x'--", 'a'.repeat(200)]) assert.equal((await rescan(b)).status, 400, b);
  env.ASSETS = { fetch: async () => new Response(null, { status: 404 }) }; assert.equal((await rescan('nobody')).status, 404); env.ASSETS = { fetch: async () => new Response(null, { status: 200 }) }; assert.equal((await rescan()).status, 200);
  assert.equal((await post(scan, '/x', { b: 'x', email: 'joe@example.com', token: 'listing:1' }, { ip: '8.8.8.8' })).status, 403); assert.equal(count("kind='scan'"), 1); });
test('scan: the job gets the page name, and the status page the result', async () => { const { id } = await (await rescan()).json(); const [r] = (await (await job(pull)).json()).requests; assert.equal(r.kind, 'scan'); assert.equal(r.slug, 'joe-austin-tx');
  await job(report, { results: [{ id, status: 'live', slug: 'joe-plumbing-austin-tx', note: 'Updated from Google: phone.' }] }); const s = await (await see(id)).json(); assert.equal(s.slug, 'joe-plumbing-austin-tx'); assert.match(s.note, /phone/); });

const mails: any[] = []; const withMail = (answer: any = { success: true, result: { delivered: ['me@example.com'] } }, status = 200) => { mails.length = 0; Object.assign(env, { EMAIL_TO: 'me@example.com', EMAIL_TOKEN: 't', CF_ACCOUNT_ID: 'acc' }); const real = globalThis.fetch;
  globalThis.fetch = (async (u: string, i: any) => { if (!String(u).includes('api.cloudflare.com')) return real(u, i); assert.equal(u, 'https://api.cloudflare.com/client/v4/accounts/acc/email/sending/send'); mails.push(JSON.parse(i.body)); return new Response(JSON.stringify(answer), { status }); }) as any; };
test('email: one per message, reply goes to the sender, none for repeats or spam', async () => { withMail(); await send({ topic: 'fix', business: 'Joe' }); await send({ topic: 'fix', business: 'Joe' }); await send({ message: 'We sell backlinks and seo services, see https://x.com' });
  assert.equal(mails.length, 1); assert.equal(mails[0].to, 'me@example.com'); assert.equal(mails[0].reply_to, 'ana@example.com'); assert.equal(mails[0].from.address, 'forms@homepros10.com'); assert.equal(mails[0].subject, 'Listing still wrong: Joe'); assert.match(mails[0].text, /how often do you update/); });
test('email: a mail problem never loses the message or shows an error', async () => { withMail({ success: false, errors: [{ message: 'no' }] }, 403); assert.equal((await send()).status, 200); assert.equal(count("status='new'"), 1); });
test('email: both package forms reach the owner, also with full links', async () => {
  withMail(); const site = 'https://www.joeplumbing.com/seo-services', maps = 'https://www.google.com/maps/place/Joe+Plumbing/@30,-97?entry=https://x.com';
  assert.equal((await send({ topic: 'growth', link: site, maps, token: 'contact:9' })).status, 200);
  assert.equal((await send({ topic: 'ai', link: site, token: 'contact:9' })).status, 200);
  assert.equal(count("status = 'new' AND topic IN ('growth', 'ai')"), 2);
  assert.deepEqual(mails.map((m) => m.subject), ['Premium listing request: Joe Plumbing', 'AI visibility request: joeplumbing.com/seo-services']);
  assert.ok(mails[0].text.includes(site) && mails[0].text.includes(maps));
});
test('orders: kept without a spam check, when Cloudflare is down, and with the hidden field filled by a password manager', async () => {
  const o = { topic: 'growth', link: 'joe.com' };
  assert.equal((await send({ ...o, email: 'a@x.com', token: '' })).status, 200); verify = { success: false }; assert.equal((await send({ ...o, email: 'b@x.com', token: 'contact:1' })).status, 200);
  verify = 'down'; assert.equal((await send({ ...o, email: 'c@x.com', token: 'contact:1' })).status, 200); assert.equal(count("status = 'new' AND message LIKE '%spam check did not finish%'"), 3);
  assert.equal((await send({ ...o, email: 'bot@x.com', token: '', company_url: 'x' })).status, 200); assert.equal(count("email = 'bot@x.com'"), 0);
  verify = { success: true, hostname: 'homepros10.com' }; assert.equal((await send({ ...o, email: 'd@x.com', company_url: 'joe.com' })).status, 200); assert.equal(count("email = 'd@x.com'"), 1);
  assert.equal((await send({ ...o, email: 'd@x.com', token: '' })).status, 200); assert.equal(count("email = 'd@x.com'"), 1); // a retry is saved once
  assert.equal((await send({ token: '' })).status, 400); // other forms still need the check
});
test('orders: unchecked ones are limited per person', async () => { const all = []; for (let i = 0; i < 10; i++) all.push((await send({ topic: 'ai', link: 'joe.com', email: `p${i}@x.com`, token: '' })).status); assert.deepEqual(all.slice(-3), [200, 429, 429].slice(0, 1).concat([429, 429])); });
test('orders: emailed when the database is down, and never a false thanks', async () => {
  withMail(); env.DB = { prepare: () => { throw new Error('down'); }, batch: async () => { throw new Error('down'); } };
  assert.equal((await send({ topic: 'growth', link: 'joe.com' })).status, 200); assert.equal(mails.length, 1);
  withMail({ success: false }, 500); assert.equal((await send({ topic: 'growth', link: 'joe.com' })).status, 500);
});
test('orders: a payment is a second message with its own title, once', async () => {
  withMail(); const maps = 'https://www.google.com/maps/place/Joe+Plumbing/' + 'x'.repeat(1500), o = { topic: 'growth', link: 'joe.com', maps, token: '' };
  await send(o); await send({ ...o, paid: 'pay_abc12345' }); await send({ ...o, paid: 'pay_abc12345' });
  assert.deepEqual(mails.map((m) => m.subject), ['Premium listing request: Joe Plumbing', 'PAID Premium listing: Joe Plumbing']); assert.match(mails[1].text, /pay_abc12345/); assert.ok(mails[1].text.includes(maps));
  await send({ ...o, paid: '<b>' }); assert.equal(mails.length, 2);
});
test('email: off until it is set up', async () => { withMail(); delete env.EMAIL_TOKEN; assert.equal((await send()).status, 200); assert.equal(mails.length, 0); });

test('adding and updating both need an email, and it never leaves the admin', async () => {
  for (const email of ['', 'nope', 'a@b']) { const r = await add({ email }); assert.equal(r.status, 400); assert.equal((await r.json()).field, 'email'); }
  assert.equal((await post(scan, '/api/forms/scan', { b: 'joe-austin-tx', token: 'scan:1' }, { ip: '6.6.6.6' })).status, 400);
  const { id } = await (await add()).json(); assert.ok(!(await (await see(id)).text()).includes('joe@')); assert.ok(!(await (await job(pull)).text()).includes('joe@'), 'not in the job, whose logs others may read');
  assert.equal((await (await inbox({ env, request: new Request(ORIGIN + '/api/admin/messages?box=listings') })).json() as any).items[0].email, 'joe@example.com'); });
test('progress: looking, building, done, for both kinds', async () => {
  for (const id of [(await (await add()).json()).id, (await (await rescan()).json()).id]) {
    assert.equal((await (await see(id)).json()).stage, 'looking'); await job(report, { results: [{ id, status: 'saved', slug: 'joe-austin-tx', business: 'Joe' }] });
    const b = await (await see(id)).json(); assert.deepEqual([b.stage, b.status, b.note, b.slug, b.business], ['building', 'new', '', 'joe-austin-tx', 'Joe']);
    await job(report, { results: [{ id, status: 'live', slug: 'joe-austin-tx', business: 'Joe', note: 'n' }] }); assert.equal((await (await see(id)).json()).stage, 'done'); } });
test('email: one per finished add or update, with their address, never twice', async () => { withMail();
  const { id } = await (await add()).json(); await job(report, { results: [{ id, status: 'saved', slug: 'joe-austin-tx', business: 'Joe' }] }); assert.equal(mails.length, 0);
  const done = { results: [{ id, status: 'live', slug: 'joe-austin-tx', business: 'Joe' }] }; await job(report, done); await job(report, done);
  assert.equal(mails.length, 1); assert.equal(mails[0].subject, 'New business added: Joe'); assert.equal(mails[0].reply_to, 'joe@example.com'); assert.match(mails[0].text, /homepros10\.com\/pro\/joe-austin-tx/);
  const s = (await (await rescan()).json()).id; await job(report, { results: [{ id: s, status: 'live', slug: 'joe-austin-tx', business: 'Joe', note: 'Updated from Google: phone.' }] }); assert.equal(mails[1].subject, 'Business updated: Joe');
  const t = (await (await add({ link: 'https://share.google/x' }, { ip: '5.5.5.5' })).json()).id; for (let i = 0; i < 3; i++) await job(report, { results: [{ id: t, status: 'retry', note: 'n' }] }); assert.equal(mails.length, 3); assert.match(mails[2].subject, /not added/); });
test('packages: the AI visibility price grows with each city and service, and never goes under its lowest price', async () => { const { estimate, AI } = await import('../src/lib/packages'); assert.equal(AI.base, 600); assert.equal(estimate(1, 1), 600); assert.equal(estimate(2, 1), 900); assert.equal(estimate(1, 2), 650); assert.equal(estimate(2, 2), 975); assert.equal(estimate(3, 2), 1300); assert.equal(estimate(3, 5), 1600); assert.equal(estimate(99, 99), estimate(AI.max, AI.max)); for (const v of [-5, 0, NaN]) assert.equal(estimate(v, v), 600); });
test('packages: AI visibility needs a website, Premium a website or Google Maps profile', async () => {
  assert.equal((await send({ topic: 'ai', token: 'contact:9' })).status, 400);
  assert.equal((await send({ topic: 'ai', link: 'kimhvac.com', token: 'contact:9' })).status, 200);
  assert.equal(count("topic = 'ai' AND business = 'kimhvac.com' AND message LIKE '%Website: kimhvac.com%'"), 1);
  assert.equal((await send({ topic: 'growth', token: 'contact:9' })).status, 400);
  assert.equal((await send({ topic: 'growth', link: 'joeplumbing.com', maps: 'https://www.google.com/maps/place/Joe+Plumbing+%26+Gas/@30,-97', token: 'contact:9' })).status, 200);
  assert.equal(count("topic = 'growth' AND business = 'Joe Plumbing & Gas' AND message LIKE '%joeplumbing.com%maps/place%'"), 1);
  assert.equal((await send({ topic: 'growth', maps: 'Ann Roofing Austin', token: 'contact:9' })).status, 200);
  assert.equal(count("topic = 'growth' AND business = 'Ann Roofing Austin'"), 1);
  assert.equal((await send({ topic: 'growth', link: 'https://www.facebook.com/samhvac', token: 'contact:9' })).status, 200);
  assert.equal((await send({ topic: 'ai', link: '@joesplumbing', token: 'contact:9' })).status, 200); // a social media name without a link
  assert.equal(count("topic = 'growth' AND business = 'facebook.com/samhvac'"), 1);
});
