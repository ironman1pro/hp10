// GitHub Actions minutes used this month (free and unlimited in a public repo; 2,000 free a month in a private one).
// Each workflow adds its own minutes when it finishes: GitHub bills every job rounded up to a whole minute.
// The nightly scrape plan waits when the month is close to the limit (see once-a-day.mjs).
// Plain JavaScript on purpose: runs without `npm ci`.
//   node scripts/usage.mjs add    -> adds this run's job minutes to data/usage.json (needs GITHUB_TOKEN)
import fs from 'node:fs';
const FILE = 'data/usage.json';
// The repo is public, so minutes are free and the jobs never hold back.
// Set to false if the repo ever becomes private: then there are 2,000 free minutes a month and the jobs hold back in time.
export const PUBLIC_REPO = true;
// Private repo only: the nightly city scrape waits first (1,400), so there are always minutes left for the nightly check (1,900).
export const LIMIT = PUBLIC_REPO ? Infinity : 2000, STOP_AT = PUBLIC_REPO ? Infinity : 1800,
  STOP_PLAN = PUBLIC_REPO ? Infinity : 1400, STOP_CHECK = PUBLIC_REPO ? Infinity : 1900;
export const month = () => new Date().toISOString().slice(0, 7);
export const readUsage = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };

//   node scripts/usage.mjs left   -> OK=yes while there are minutes for new listings and scans, for GITHUB_OUTPUT
if (process.argv[2] === 'left') {
  const used = readUsage()[month()] || 0;
  console.error(`${used} GitHub minutes used this month${PUBLIC_REPO ? '' : ` of ${LIMIT}`}`);
  console.log(`OK=${used < STOP_AT ? 'yes' : 'no'}`);
}
if (process.argv[2] === 'add') {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_JOB } = process.env;
  try {
    const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}/jobs?per_page=100`, {
      headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
    });
    const { jobs = [] } = await r.json();
    const now = Date.now();
    let min = 0;
    for (const j of jobs) {
      if (!j.started_at) continue;
      // the job running this script is still in progress: count it up to now, plus a minute for the rest
      const end = j.completed_at ? Date.parse(j.completed_at) : now + 60000;
      min += Math.max(1, Math.ceil((end - Date.parse(j.started_at)) / 60000));
    }
    const u = readUsage();
    u[month()] = (u[month()] || 0) + min;
    fs.writeFileSync(FILE, JSON.stringify(u, null, 1) + '\n');
    console.log(`GitHub minutes: +${min} this run (${GITHUB_JOB}), ${u[month()]}${PUBLIC_REPO ? ' (public repo: no limit)' : ` of ${LIMIT}`} this month`);
  } catch (e) { console.log('Could not record GitHub minutes:', e.message); }
}
