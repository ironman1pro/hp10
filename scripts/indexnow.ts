// Sends the URLs in data/new-urls.txt to IndexNow (Bing, Yandex and others; Bing feeds ChatGPT search).
import fs from 'node:fs';
import { SITE_URL, INDEXNOW_KEY, INDEXABLE } from '../src/config';

const urls = fs.existsSync('data/new-urls.txt') ? fs.readFileSync('data/new-urls.txt', 'utf8').split('\n').filter(Boolean) : [];
if (!INDEXABLE || !urls.length) { console.log(!INDEXABLE ? 'Indexing is off: not pinging IndexNow.' : 'No new URLs.'); process.exit(0); }
if (process.argv.includes('--wait')) await new Promise((r) => setTimeout(r, 300000)); // give Cloudflare time to deploy
const host = new URL(SITE_URL).host;
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: sent ${urls.length} URL(s), response ${res.status}`);
