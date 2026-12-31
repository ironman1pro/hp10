// New listings and "Scan again" requests from the site's forms, handled within minutes by .github/workflows/listings.yml.
// Nobody has to approve them:
// everything on the page comes from the business's own Google listing, and the same rules apply as in the admin's "Add a business".
//   npx tsx scripts/listing-requests.ts pull      -> out/requests.json + queries.txt (COUNT=n for GITHUB_OUTPUT)
//   npx tsx scripts/listing-requests.ts apply     -> checks each result, saves the good ones, writes out/answers.json
//   npx tsx scripts/listing-requests.ts saved     -> right after the commit: tells new senders their page address (it opens after the build)
//   npx tsx scripts/listing-requests.ts answer    -> after the commit: adds each page address and tells the site
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { SITE_URL } from '../src/config';
import { serviceForCategory } from '../src/data/services';

interface Req { id: string; kind?: string; link: string; service: string; slug?: string; place?: string; name?: string; serviceArea?: number | boolean | string; serves?: string }
interface Answer { id: string; status: 'live' | 'rejected' | 'retry'; place?: string; slug?: string; business?: string; note?: string }
const API = (process.env.SITE || SITE_URL) + '/api/jobs/listings', KEY = process.env.JOBS_KEY || '';
const headers = { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', 'User-Agent': 'homepros10-jobs' };
const read = <T>(f: string, fb: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return fb; } };
const areaOn = (r: Req) => r.serviceArea === true || r.serviceArea === 1 || r.serviceArea === '1' || r.serviceArea === 'yes' || r.serviceArea === 'on';
const add = (args: string[], r: Req) => spawnSync('npx', ['tsx', 'scripts/add-business.ts', ...args], { env: { ...process.env, INPUT: r.link, SERVICE: r.service, SERVICE_AREA: areaOn(r) ? 'yes' : '', SERVES: areaOn(r) ? String(r.serves || '') : '', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' }, encoding: 'utf8', timeout: 120000 });
const why = (o: string) => (o.match(/\*\*Not added:\*\* (.+)/) || [])[1] || '';
const tidy = (s: string) => s.replace(/Couldn't tell which service (.+) is \(its Google category is "(.+)"\)\..*/, '$1 is a "$2" on Google, which isn\'t one of the 10 services we list.')
  .replace(/ doesn't have a US address on Google Maps\..*/, ' doesn\'t have a US address on Google Maps. We only list US businesses with a US address on Google Maps.')
  .replace(/ has no address on Google Maps,.*/, ' has no address on Google Maps, so it can\'t be added. We only list businesses with a US address on Google Maps.')
  .replace(/ is in (.+) the site doesn't cover.*/, ' doesn\'t have a US address on Google Maps. We only list US businesses with a US address on Google Maps.');
const [cmd] = process.argv.slice(2);
fs.mkdirSync('out/req', { recursive: true });

if (cmd === 'pull') {
  const r = await fetch(API + (process.env.FRESH === 'yes' ? '?fresh=1' : ''), { headers, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`The site answered ${r.status}. Is JOBS_KEY the same in Cloudflare and GitHub?`);
  const reqs = ((await r.json()) as { requests: Req[] }).requests.filter((x) => /^[0-9a-f-]{36}$/.test(x.id));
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
    for (const f of ['queries.txt', 'added-kgmid.txt']) fs.rmSync(f, { force: true });
    const p = add(['query'], q);
    if (p.status !== 0) { answers.push({ id: q.id, status: why(p.stdout) ? 'rejected' : 'retry', note: tidy(why(p.stdout)) }); continue; }
    // Each search line carries its request id, so results can't be mixed up
    lines.push(fs.readFileSync('queries.txt', 'utf8').split(' #!#')[0].trim() + ` #!# ${q.id}`);
    fs.copyFileSync('queries.txt', `out/req/${q.id}.q`);
    if (fs.existsSync('added-kgmid.txt')) fs.copyFileSync('added-kgmid.txt', `out/req/${q.id}.kg`);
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
  const removed = read<Record<string, { hide?: boolean; off?: string }>>('data/overrides.json', {});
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
    // A block (owner takedown, spam, or a quality hold) stays off. An admin Remove can come back when the business is added again.
    if (mine.some((x) => removed[x.place_id]?.hide && removed[x.place_id]?.off === 'block') && mine.length === 1) { answers.push({ id: q.id, status: 'rejected', note: 'This business was removed from the site. Please use the contact form.' }); continue; }
    fs.writeFileSync('out/one.json', JSON.stringify(mine));
    fs.copyFileSync(`out/req/${q.id}.q`, 'queries.txt');
    fs.rmSync('added-kgmid.txt', { force: true }); if (fs.existsSync(`out/req/${q.id}.kg`)) fs.copyFileSync(`out/req/${q.id}.kg`, 'added-kgmid.txt');
    const before = new Set(read<{ id: string }[]>('data/added-businesses.json', []).map((x) => x.id));
    // The sender may only choose between services that Google itself gives this business, so nobody can list a restaurant as a plumber
    const fits = new Set(mine.flatMap((x) => [x.category, ...(x.categories || [])]).filter(Boolean).map(serviceForCategory));
    const p = add(['pick', 'out/one.json'], fits.has(q.service) ? q : { ...q, service: '' });
    if (p.status !== 0) { answers.push({ id: q.id, status: why(p.stdout) ? 'rejected' : 'retry', note: tidy(why(p.stdout)) }); continue; }
    const now = read<{ id: string; name: string }[]>('data/added-businesses.json', []);
    const hit = now.find((x) => !before.has(x.id)) || now.find((x) => mine.some((m) => m.place_id === x.id));
    answers.push({ id: q.id, status: 'live', place: hit?.id, business: hit?.name });
    console.log(p.stdout.trim().split('\n').pop());
  }
  fs.rmSync('added-kgmid.txt', { force: true });
  // Photos: a scan always refreshes them (owners often scan because of a photo), except the ones chosen for the homepage
  const recs = read<Record<string, unknown>>('data/photos.json', {}), { pinnedPhotos } = await import('../src/lib/homepage-photos');
  fs.writeFileSync('out/photo-needs.json', JSON.stringify(Object.fromEntries(answers.filter((x) => x.status === 'live' && x.place && !pinnedPhotos().has(x.place)).map((x) => [x.place, recs[x.place!] || null]))));
  fs.writeFileSync('out/answers.json', JSON.stringify(answers));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ADDED=${answers.filter((x) => x.status === 'live' || /permanently closed/.test(x.note || '')).length}\n`);
} else if (cmd === 'saved') {
  const { model } = await import('../src/lib/model');
  const bySlug = new Map(model().pros.map((b) => [b.id, b.slug]));
  // Updates too: the waiting page then shows that Google was read and the site is rebuilding
  const results = read<Answer[]>('out/answers.json', []).filter((a) => a.status === 'live' && bySlug.has(a.place || '')).map((a) => ({ id: a.id, status: 'saved', slug: bySlug.get(a.place!), business: a.business }));
  if (results.length) { const r = await fetch(API, { method: 'POST', headers, body: JSON.stringify({ results }), signal: AbortSignal.timeout(20000) }); console.log(`Page address sent for ${results.length}: ${r.status}`); }
} else if (cmd === 'answer') {
  const { model } = await import('../src/lib/model');
  const bySlug = new Map(model().pros.map((b) => [b.id, b.slug]));
  // "live" only when the page really exists after the import
  const results = read<Answer[]>('out/answers.json', []).map((a) => (a.status !== 'live' ? a : bySlug.has(a.place || '') ? { ...a, slug: bySlug.get(a.place!) } : { id: a.id, status: 'rejected' as const, business: a.business, note: 'We couldn\'t tell its city from its Google address. Please contact us.' }));
  // Only say "listed" once the page really opens (the site takes a few minutes to rebuild)
  for (const r of results.filter((x) => x.status === 'live')) {
    const url = `${process.env.SITE || SITE_URL}/pro/${(r as Answer).slug}/`;
    for (let i = 0; i < 24; i++) { if ((await fetch(url, { method: 'HEAD', headers: { 'User-Agent': 'homepros10-jobs' }, signal: AbortSignal.timeout(10000) }).catch(() => null))?.ok) break; await new Promise((ok) => setTimeout(ok, Number(process.env.WAIT_MS || 15000))); }
  }
  if (results.length) {
    const r = await fetch(API, { method: 'POST', headers, body: JSON.stringify({ results }), signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`Could not report back: ${r.status}. They will be looked up again tomorrow.`);
  }
  console.log(`Answered ${results.length}: ${results.filter((x) => x.status === 'live').length} live`);
} else console.log('Usage: listing-requests.ts pull | apply | answer');
