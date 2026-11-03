// GitHub's scheduler sometimes delays or drops runs, so each daily job is scheduled several times a day.
// This guard makes sure the work happens only once per day (UTC). Manual runs always go through.
// Plain JavaScript on purpose: it runs before `npm ci`.
//   node scripts/once-a-day.mjs check <job>   -> prints RUN=yes|no (for GITHUB_OUTPUT)
//   node scripts/once-a-day.mjs mark <job>    -> records today for <job> in data/last-run.json
import fs from 'node:fs';
import { readUsage, month, STOP_PLAN, STOP_CHECK } from './usage.mjs';
const FILE = 'data/last-run.json';
const [cmd, job] = process.argv.slice(2);
const today = new Date().toISOString().slice(0, 10);
const last = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
if (cmd === 'check') {
  const manual = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch';
  // Near the monthly GitHub minutes limit: the scrape plan waits (it picks up where it left off next month)
  const used = readUsage()[month()] || 0;
  const tight = !manual && ((job === 'plan' && used >= STOP_PLAN) || (job === 'check' && used >= STOP_CHECK));
  const run = !tight && (manual || last[job] !== today);
  console.error(tight ? `${job}: ${used} GitHub minutes used this month, waiting until next month` : run ? `${job}: running${manual ? ' (manual)' : ''}` : `${job}: already ran today (${today}), skipping`);
  console.log(`RUN=${run ? 'yes' : 'no'}`);
} else if (cmd === 'mark') {
  last[job] = today;
  fs.writeFileSync(FILE, JSON.stringify(last, null, 1) + '\n');
} else console.log('Usage: once-a-day.mjs check|mark <job>');
