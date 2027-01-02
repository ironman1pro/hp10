// Tells search engines about pages that changed today. Runs at the end of every automatic job
// (daily publish, nightly scrape plan, nightly check), so nothing has to be done by hand.
//   npx tsx scripts/ping.ts
//   npx tsx scripts/ping.ts blog   (after a blog post was added or changed: .github/workflows/blog.yml)
// 1. Finds every page whose "changed" date is today (new lists, new top 10s, businesses with new details).
// 2. Waits until Cloudflare has deployed them (the live /build.txt shows a fingerprint of the pushed commit; at most 10 minutes).
// 3. Bing and others: sends those URLs through IndexNow (Bing feeds ChatGPT search).
// 4. Google: resubmits the sitemap through the Search Console API, if the GSC_SERVICE_ACCOUNT secret is set
//    (a Google Cloud service account JSON key, added as a user on the Search Console property). Skipped otherwise.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { SITE_URL, INDEXNOW_KEY, INDEXABLE, NOTIFY_SEARCH_ENGINES } from '../src/config';
import { allPages, dataChanged } from '../src/lib/render';
import { href } from '../src/lib/urls';
import { dayOf } from '../src/lib/day';
import { POSTS, postHref } from '../src/data/posts';

const today = dayOf();
// SINCE=<day>: also what changed on earlier days and waited for this build (scripts/build-now.mjs)
const since = process.env.SINCE && process.env.SINCE < today ? process.env.SINCE : today;
const changedToday = () => [...allPages().filter((p) => p.index !== false && !!p.lastmod && p.lastmod >= since && p.lastmod <= today).map((p) => SITE_URL + href(p.segs)),
  ...(dataChanged() === today ? [`${SITE_URL}/data/`] : [])];
// "snapshot" runs at the start of a job: the pages already changed today were sent by an earlier job, so this job
// only sends what it changed itself (each change goes out once).
const BEFORE = 'out/ping-before.txt';
if (process.argv[2] === 'snapshot') {
  fs.mkdirSync('out', { recursive: true });
  fs.writeFileSync(BEFORE, changedToday().join('\n'));
  process.exit(0);
}
const sent = new Set(fs.existsSync(BEFORE) ? fs.readFileSync(BEFORE, 'utf8').split('\n').filter(Boolean) : []);
const urls = process.argv[2] === 'blog' ? [`${SITE_URL}/blog/`, ...POSTS.map((p) => SITE_URL + postHref(p))] : changedToday().filter((u) => !sent.has(u));
if (!INDEXABLE) { console.log('Indexing is off: not telling search engines.'); process.exit(0); }
if (!NOTIFY_SEARCH_ENGINES && process.argv[2] !== 'snapshot') { console.log('Paused (NOTIFY_SEARCH_ENGINES = false in src/config.ts): not telling search engines.'); process.exit(0); }
if (!urls.length) { console.log('No new page changes in this run.'); process.exit(0); }
console.log(`${urls.length} page(s) changed in this run${sent.size ? ` (${sent.size} earlier today were already sent)` : ''}.`);

// Wait for the deploy: /build.txt on the live site shows a fingerprint of the commit it was built from
const sha = execSync('git rev-parse HEAD').toString().trim();
const tag = (s: string) => crypto.createHash('sha256').update('hp10|' + s).digest('hex').slice(0, 16); // same as src/pages/build.txt.ts
/** The live build is a newer commit that includes ours: find it among the branch's latest commits by its fingerprint. */
function includes(liveTag: string) {
  try {
    execSync(`git fetch -q --depth=50 origin ${process.env.GITHUB_REF_NAME || 'HEAD'}`, { stdio: 'ignore' });
    const live = execSync('git log --format=%H -n 50 FETCH_HEAD').toString().split('\n').find((x) => x && tag(x) === liveTag);
    if (!live) return false;
    execSync(`git merge-base --is-ancestor ${sha} ${live}`, { stdio: 'ignore' }); return true;
  } catch { return false; }
}
async function deployed() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${SITE_URL}/build.txt?t=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache' } });
      const live = r.ok ? (await r.text()).trim() : '';
      // Live is this commit, or a newer one that includes it (Cloudflare builds only the latest push)
      if (live === tag(sha) || (/^[0-9a-f]{16}$/.test(live) && includes(live))) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 15000));
  }
  return false;
}
console.log((await deployed()) ? `The new build (${sha.slice(0, 7)}) is live.` : 'Could not confirm the deploy after 10 minutes; sending anyway.');

// IndexNow (Bing, Yandex, Seznam, Naver): up to 10,000 URLs per request
const host = new URL(SITE_URL).host;
try {
  for (let i = 0; i < urls.length; i += 10000) {
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow: sent ${Math.min(10000, urls.length - i)} URL(s), response ${res.status}${res.status === 200 || res.status === 202 ? ' (accepted)' : ''}`);
  if (res.status === 403 || res.status === 422) {
    // 403 = the key file couldn't be verified. Show what a crawler gets for it (Cloudflare bot protection can block it).
    const k = await fetch(`${SITE_URL}/${INDEXNOW_KEY}.txt`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)' } }).catch(() => null);
    console.log(`  Key file check: ${k ? k.status : 'no answer'} ${k ? JSON.stringify((await k.text()).slice(0, 60)) : ''} ${(await res.text()).slice(0, 200)}`);
  }
  }
} catch (e) { console.log('IndexNow: could not send:', (e as Error).message); }

// Google Search Console: resubmit the sitemap (Google has no per-page submit for normal pages)
const sa = process.env.GSC_SERVICE_ACCOUNT;
if (!sa) { console.log('Google: GSC_SERVICE_ACCOUNT not set, skipping the sitemap resubmit (Google still reads the sitemap on its own).'); process.exit(0); }
try {
  const key = JSON.parse(sa) as { client_email: string; private_key: string };
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const jwt = `${unsigned}.${crypto.sign('RSA-SHA256', Buffer.from(unsigned), key.private_key).toString('base64url')}`;
  const tok = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) }).then((r) => r.json()) as { access_token?: string; error_description?: string };
  if (!tok.access_token) throw new Error(tok.error_description || 'no access token');
  const site = process.env.GSC_SITE || `sc-domain:${host}`;
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(`${SITE_URL}/sitemap.xml`)}`,
    { method: 'PUT', headers: { Authorization: `Bearer ${tok.access_token}` } });
  console.log(`Google: sitemap resubmitted, response ${res.status}${res.ok ? '' : ' ' + (await res.text()).slice(0, 200)}`);
} catch (e) { console.log('Google: could not resubmit the sitemap:', (e as Error).message); }
