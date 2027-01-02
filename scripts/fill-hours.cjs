// The scraper reads no opening hours for many businesses without a street address on Google, although Google shows them to everyone.
// For every result without hours, this opens the business's own Google Maps profile in Chrome and reads the week there.
// Runs at the end of scripts/run-scraper.sh, so every lookup (owner form, admin, "Scan again", weekly check) is covered.
//   node scripts/fill-hours.cjs out/results.json
// It only fills hours that are missing, only with all seven days, and only when the profile's name is the business's name.
const fs = require('node:fs'), { execFileSync } = require('node:child_process'), path = require('node:path'), os = require('node:os');
const file = process.argv[2], MAX = Number(process.env.HOURS_MAX || 80), END = Date.now() + 6 * 60000;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
const rows = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } });
const todo = rows.filter((r) => r && r.title && /^ChIJ/.test(r.place_id || '') && !Object.keys(r.open_hours || {}).length && !/closed/i.test(r.status || ''));
// With the headless browser's own name Google sends a short profile with only today's hours; as desktop Chrome it sends the whole week
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const flat = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** 'none' = Google shows no hours; 'unread' = it may have them, but they couldn't be read; else { Monday: ['8 AM–5 PM'], ... } */
async function read(browser, r) {
  const ctx = await browser.newContext({ locale: 'en-US', userAgent: UA, timezoneId: 'America/New_York', viewport: { width: 1280, height: 1000 } });
  try {
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    await p.goto(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.title)}&query_place_id=${encodeURIComponent(r.place_id)}&hl=en`, { timeout: 30000, waitUntil: 'domcontentloaded' });
    await p.waitForFunction((t) => [...document.querySelectorAll('h1')].some((h) => h.textContent.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === t), flat(r.title), { timeout: 15000 });
    await p.waitForSelector('[data-item-id], [aria-label^="Suggest an edit"]', { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const week = () => p.evaluate((D) => {
      const w = {};
      for (const tr of document.querySelectorAll('table tr')) {
        const c = tr.querySelectorAll('td, th'); const day = D.find((d) => (c[0]?.textContent || '').trim().startsWith(d)); if (!day || !c[1]) continue;
        const li = [...c[1].querySelectorAll('li')].map((x) => x.textContent.trim()).filter(Boolean);
        w[day] = li.length ? li : [c[1].textContent.trim()];
      }
      return w;
    }, DAYS);
    const whole = (w) => DAYS.every((d) => w[d]?.length && w[d].every((t) => /\d|24 hours|closed/i.test(t)));
    let w = await week(); if (whole(w)) return w;
    for (const sel of ['[aria-label="Show open hours for the week"]', '[aria-label*="See more hours"]', 'text="See more hours"']) {
      const b = p.locator(sel).first(); if (!(await b.count())) continue;
      await b.click({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(2000);
      w = await week(); if (whole(w)) return w;
    }
    const hint = await p.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).some((s) => /open hours|see more hours|open 24 hours|closes? \d|opens? \d/i.test(s)));
    return hint ? 'unread' : 'none';
  } catch { return 'unread'; } finally { await ctx.close().catch(() => {}); }
}

(async () => {
  if (!todo.length) return console.log('Hours: every result has them.');
  const dir = path.join(os.tmpdir(), 'hours-browser');
  if (!fs.existsSync(dir + '/node_modules/playwright-core')) { fs.mkdirSync(dir, { recursive: true }); execFileSync('npm', ['install', '--prefix', dir, '--ignore-scripts', '--no-audit', '--no-fund', '--silent', 'playwright-core@1.56.1'], { stdio: 'inherit' }); }
  const browser = await require(dir + '/node_modules/playwright-core').chromium.launch({ channel: 'chrome' });
  const list = todo.slice(0, MAX), n = { filled: [], none: [], unread: [] }; let i = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (i < list.length) {
      const r = list[i++]; let w = 'unread';
      for (let t = 0; t < 2 && w === 'unread' && Date.now() < END; t++) w = await read(browser, r);
      if (typeof w === 'object') { r.open_hours = w; n.filled.push(r.title); } else n[w].push(r.title);
    }
  }));
  await browser.close();
  if (n.filled.length) fs.writeFileSync(file, rows.map((r, k) => (r ? JSON.stringify(r) : lines[k])).join('\n') + '\n');
  console.log(`Hours: read from the Google profile for ${n.filled.length}; Google shows none for ${n.none.length}.`);
  const left = [...n.unread, ...todo.slice(MAX).map((r) => r.title)];
  if (left.length) console.log(`::warning::Opening hours could not be read for ${left.length}: ${left.slice(0, 20).join(', ')}. Check these pages.`);
})().catch((e) => console.log('::warning::Opening hours check failed: ' + String(e.message).split('\n')[0]));
