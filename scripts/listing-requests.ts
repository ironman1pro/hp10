// New listings and "Scan again" requests from the site's forms, handled within minutes by .github/workflows/listings.yml.
// Nearly all go live by themselves: everything on the page comes from the business's own Google listing. Only the ones where something
// doesn't add up wait for a person (src/lib/listing-checks.ts).
//   npx tsx scripts/listing-requests.ts pull      -> out/requests.json + queries.txt (COUNT=n for GITHUB_OUTPUT)
//   npx tsx scripts/listing-requests.ts apply     -> checks each result, saves the good ones, writes out/answers.json
//   npx tsx scripts/listing-requests.ts found     -> tells the waiting page that Google was read
//   npx tsx scripts/listing-requests.ts answer    -> after the commit: sends each finished page to the site, which shows it right away (functions/new/[slug].ts),
//                                                    and tells each sender how it went
import fs from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { SITE_URL } from '../src/config';
import { serviceForCategory } from '../src/data/services';

interface Req { id: string; kind?: string; link: string; service: string; slug?: string; place?: string; name?: string; serviceArea?: number | boolean | string; serves?: string; approved?: number }
interface Answer { id: string; status: 'live' | 'rejected' | 'retry' | 'pick' | 'review'; options?: unknown[]; phone?: string; link?: string; place?: string; slug?: string; business?: string; note?: string; code?: string }
const API = (process.env.SITE || SITE_URL) + '/api/jobs/listings', KEY = process.env.JOBS_KEY || '';
const headers = { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', 'User-Agent': 'homepros10-jobs' };
const read = <T>(f: string, fb: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return fb; } };
const areaOn = (r: Req) => r.serviceArea === true || r.serviceArea === 1 || r.serviceArea === '1' || r.serviceArea === 'yes' || r.serviceArea === 'on';
const add = (args: string[], r: Req) => spawnSync('npx', ['tsx', 'scripts/add-business.ts', ...args], { env: { ...process.env, INPUT: r.link, SERVICE: r.service, SERVICE_AREA: areaOn(r) ? 'yes' : '', SERVES: areaOn(r) ? String(r.serves || '') : '', CHECK: '1', APPROVED: r.approved ? '1' : '', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' }, encoding: 'utf8', timeout: 120000 });
const why = (o: string) => (o.match(/\*\*Not added:\*\* (.+)/) || [])[1] || '';
const tidy = (s: string) => s.replace(/Couldn't tell which service (.+) is \(its Google category is "(.+)"\)\..*/, '$1 is a "$2" on Google, which isn\'t one of the 10 services we list. If that\'s wrong, change your main category in your Google profile, then send it again.');
const code = (o: string) => (o.match(/^code=(\w+)$/m) || [])[1] || 'retry';
/** What add-business.ts said no to. 'retry' (Google's fault) is looked up again at night; everything else is for the sender to fix. */
const refused = (id: string, o: string): Answer => { const c = code(o), part = <T>(k: string, fb: T): T => { try { return JSON.parse((o.match(new RegExp(`^${k}=(.+)$`, 'm')) || [])[1]) as T; } catch { return fb; } };
  console.log(`${id.slice(0, 8)}: ${c === 'pick' || c === 'review' ? c : `not added (${c})`}`);
  if (c === 'pick') return { id, status: 'pick', options: part('options', []) };
  if (c === 'review') { const i = part('info', { place: '', phone: '', name: '', link: '', near: '' }); return { id, status: 'review', note: why(o) + (i.near ? ` Google’s map point is near ${i.near}.` : ''), place: i.place, phone: i.phone, business: i.name, link: i.link }; }
  return c === 'retry' ? { id, status: 'retry', note: why(o) } : { id, status: 'rejected', code: c, note: tidy(why(o)) }; };
const [cmd] = process.argv.slice(2);
fs.mkdirSync('out/req', { recursive: true });

if (cmd === 'pull') {
  const r = await fetch(API + (process.env.FRESH === 'yes' ? '?fresh=1' : ''), { headers, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`The site answered ${r.status}. Is JOBS_KEY the same in Cloudflare and GitHub?`);
  const got = (await r.json()) as { requests: Req[]; blocked?: unknown[] };
  fs.writeFileSync('out/blocked.json', JSON.stringify(got.blocked || []));
  const reqs = got.requests.filter((x) => /^[0-9a-f-]{36}$/.test(x.id));
  const answers: Answer[] = [], lines: string[] = [], go: Req[] = [];
  // Scans: the business's own Google listing, looked up by its place ID exactly like the weekly update does
  const scans = reqs.filter((x) => x.kind === 'scan'), asked: string[] = [];
  if (scans.length) {
    const { model } = await import('../src/lib/model');
    const bySlug = new Map(model().pros.map((b) => [b.slug, b]));
    for (const q of scans) {
      const b = bySlug.get(q.slug || '');
      if (!b) { answers.push({ id: q.id, status: 'rejected', note: 'This business isn\'t on the site anymore. You can add it again with its Google Maps link.' }); continue; }
      if (!b.id.startsWith('ChIJ') || !b.mapsUrl) { answers.push({ id: q.id, status: 'rejected', business: b.name, note: 'We couldn\'t match this page to a Google listing. Please contact support.' }); continue; }
      asked.push(b.id); lines.push(`${b.mapsUrl} #!# ${b.id}`); go.push({ ...q, place: b.id, name: b.name });
    }
  }
  fs.writeFileSync('out/asked.json', JSON.stringify(asked));
  for (const q of reqs.filter((x) => x.kind !== 'scan')) {
    for (const f of ['queries.txt', 'added-ref.json']) fs.rmSync(f, { force: true });
    const p = add(['query'], q);
    if (p.status !== 0) { answers.push(refused(q.id, p.stdout)); continue; }
    // Each search line carries its request id, so results can't be mixed up
    lines.push(fs.readFileSync('queries.txt', 'utf8').split(' #!#')[0].trim() + ` #!# ${q.id}`);
    fs.copyFileSync('queries.txt', `out/req/${q.id}.q`);
    fs.copyFileSync('added-ref.json', `out/req/${q.id}.ref`);
    go.push(q);
  }
  fs.writeFileSync('queries.txt', lines.join('\n') + (lines.length ? '\n' : ''));
  fs.writeFileSync('out/requests.json', JSON.stringify(go)); fs.writeFileSync('out/answers.json', JSON.stringify(answers));
  console.log(`${reqs.length} request(s): ${go.length} to look up, ${answers.length} answered already`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `COUNT=${go.length}\nALL=${reqs.length}\n`);
} else if (cmd === 'apply') {
  const reqs = read<Req[]>('out/requests.json', []), answers = read<Answer[]>('out/answers.json', []);
  const text = fs.existsSync('out/results.json') ? fs.readFileSync('out/results.json', 'utf8').trim() : '';
  const rows: any[] = text.startsWith('[') ? JSON.parse(text) : text.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
  // Scans first: scripts/check.ts applies them with all its safety rules (same place ID, no half-loaded data, closed seen twice)
  const scans = reqs.filter((x) => x.kind === 'scan');
  if (scans.length) {
    fs.rmSync('out/check-result.json', { force: true });
    const p = spawnSync('npx', ['tsx', 'scripts/check.ts', 'apply'], { env: { ...process.env, SCAN: '1', GITHUB_OUTPUT: '' }, encoding: 'utf8', timeout: 300000 });
    if (p.status !== 0) throw new Error('check.ts failed: ' + p.stderr.slice(-600));
    const res = read<Record<string, { s: string; f?: string[]; hand?: string[] }>>('out/check-result.json', {});
    const word: Record<string, string> = { name: 'business name', reviews: 'review count' };
    const list = (f: string[]) => f.map((x) => word[x] || x).join(', ').replace(/, ([^,]*)$/, ' and $1');
    for (const q of scans) {
      const r = res[q.place!] || { s: 'missing' };
      const kept = r.hand?.length ? ` We set the ${list(r.hand)} by hand, so that didn't change.` : '';
      if (r.s === 'updated') answers.push({ id: q.id, status: 'live', place: q.place, business: q.name, note: `Updated from Google: ${list(r.f || [])}.${kept}` });
      else if (r.s === 'same') answers.push({ id: q.id, status: 'live', place: q.place, business: q.name, note: kept ? 'Nothing new on Google.' + kept : 'Your page already matches what Google shows.' });
      else if (r.s === 'closed') answers.push({ id: q.id, status: 'rejected', business: q.name, note: 'Google shows this business as permanently closed. If that\'s wrong, reopen it in your Google profile, then update again.' });
      else answers.push({ id: q.id, status: 'retry', business: q.name, note: 'Google didn\'t show the full listing.' });
    }
  }
  for (const q of reqs.filter((x) => x.kind !== 'scan')) {
    const mine = rows.filter((x) => String(x.input_id || '').trim() === q.id);
    if (!mine.length) { answers.push({ id: q.id, status: 'retry', note: 'Google Maps didn\'t show a business for this link.' }); continue; }
    fs.writeFileSync('out/one.json', JSON.stringify(mine));
    fs.copyFileSync(`out/req/${q.id}.q`, 'queries.txt');
    fs.copyFileSync(`out/req/${q.id}.ref`, 'added-ref.json');
    const before = new Set(read<{ id: string }[]>('data/added-businesses.json', []).map((x) => x.id));
    // The sender may only choose between services that Google itself gives this business, so nobody can list a restaurant as a plumber
    const fits = new Set(mine.flatMap((x) => [x.category, ...(x.categories || [])]).filter(Boolean).map(serviceForCategory));
    const p = add(['pick', 'out/one.json'], fits.has(q.service) ? q : { ...q, service: '' });
    if (p.status !== 0) { answers.push(refused(q.id, p.stdout)); continue; }
    const now = read<{ id: string; name: string }[]>('data/added-businesses.json', []);
    const hit = now.find((x) => !before.has(x.id)) || now[now.length - 1]; // add-business.ts puts the business it just saved last
    answers.push({ id: q.id, status: 'live', place: hit?.id, business: hit?.name });
    console.log(p.stdout.trim().split('\n').pop());
  }
  fs.rmSync('added-ref.json', { force: true });
  // Photos: a scan always refreshes them (owners often scan because of a photo), except the ones chosen for the homepage
  const recs = read<Record<string, unknown>>('data/photos.json', {}), { pinnedPhotos } = await import('../src/lib/homepage-photos');
  fs.writeFileSync('out/photo-needs.json', JSON.stringify(Object.fromEntries(answers.filter((x) => x.status === 'live' && x.place && !pinnedPhotos().has(x.place)).map((x) => [x.place, recs[x.place!] || null]))));
  fs.writeFileSync('out/answers.json', JSON.stringify(answers));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ADDED=${answers.filter((x) => x.status === 'live' || /permanently closed/.test(x.note || '')).length}\n`);
} else if (cmd === 'found') {
  // Google was read: the waiting page moves on to "Building your page"
  const results = read<Answer[]>('out/answers.json', []).filter((a) => a.status === 'live').map((a) => ({ id: a.id, status: 'saved', business: a.business }));
  if (results.length) await fetch(API, { method: 'POST', headers, body: JSON.stringify({ results }), signal: AbortSignal.timeout(20000) }).catch(() => {});
} else if (cmd === 'answer') {
  const { model } = await import('../src/lib/model'), { pPro } = await import('../src/lib/render'), { pageParts } = await import('../src/lib/shell');
  const byId = new Map(model().pros.map((b) => [b.id, b]));
  // "live" only when the page really exists after the import
  const results = read<Answer[]>('out/answers.json', []).map((a) => (a.status !== 'live' ? a : byId.has(a.place || '') ? { ...a, slug: byId.get(a.place!)!.slug } : { id: a.id, status: 'rejected' as const, code: 'area', business: a.business, note: 'We couldn\'t tell its city from its Google address. Please contact us.' }));
  // The time of the commit that holds them: once the site is built from it, /new/<page>/ forwards to the page itself
  const t = Number(execSync('git log -1 --format=%ct').toString().trim());
  const pages = [...new Map(results.filter((x) => x.status === 'live').map((x) => [x.place, byId.get(x.place!)!])).values()].map((b) => ({ slug: b.slug, t, html: JSON.stringify(pageParts(pPro(b))) }));
  const send = async (body: unknown) => {
    for (let i = 0; ; i++) {
      const r = await fetch(API, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (r?.ok) return;
      if (i >= 3) throw new Error(`Could not report back: ${r?.status || 'no answer'}. They will be looked up again in an hour.`);
      await new Promise((ok) => setTimeout(ok, Number(process.env.WAIT_MS || 5000)));
    }
  };
  for (const p of pages) await send({ pages: [p] }); // first the pages, then the good news
  if (results.length) await send({ results });
  console.log(`Answered ${results.length}: ${results.filter((x) => x.status === 'live').length} live`);
} else console.log('Usage: listing-requests.ts pull | apply | found | answer');
