// Cloudflare builds the whole site for every commit (500 a month on the free plan). New businesses show right away without a build
// (functions/new/[slug].ts), so their commits only ask for one when the last build is at least 3 hours old: 8 a day at most.
// Plain JavaScript on purpose: runs without `npm ci`.
//   node scripts/build-now.mjs prefix   -> what to put before a commit message: "" (build now) or "[CF-Pages-Skip] " (later)
//   node scripts/build-now.mjs due      -> DUE=yes|no and SINCE=<day of the last build>: something is waiting and it's time
//   node scripts/build-now.mjs start    -> an empty commit that starts the build
// Needs GITHUB_TOKEN, GITHUB_REPOSITORY and GITHUB_REF_NAME (always set in a workflow).
export const HOURS = 3, SKIP = '[CF-Pages-Skip] ';
/** commits: newest first, {message, at}. waiting = newer than the last one that Cloudflare built. */
export function state(commits, now = Date.now()) {
  const i = commits.findIndex((c) => !/^\[(?:cf-pages-skip|ci[ -]skip|skip[ -]ci)\]/i.test(c.message));
  const last = i < 0 ? 0 : Date.parse(commits[i].at);
  return { waiting: i < 0 ? commits.length : i, old: now - last >= HOURS * 3600e3, last };
}
const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_REF_NAME } = process.env, cmd = process.argv[2];
async function api(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${path}`, { method, body: body && JSON.stringify(body), headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'homepros10-jobs' } });
  if (!r.ok) throw new Error(`GitHub said ${r.status} for ${path}`);
  return r.json();
}
const ref = encodeURIComponent(GITHUB_REF_NAME || '');
const read = async () => state((await api(`/commits?sha=${ref}&per_page=100`)).map((c) => ({ message: c.commit.message, at: c.commit.committer.date })));
if (cmd === 'prefix') {
  // If GitHub can't say, build: too many builds is better than a page that never comes
  const s = await read().catch(() => ({ old: true }));
  process.stdout.write(s.old ? '' : SKIP);
} else if (cmd === 'due') {
  const s = await read();
  console.log(`WAITING=${s.waiting}\nDUE=${s.waiting && s.old ? 'yes' : 'no'}\nSINCE=${s.last ? new Date(s.last).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) : ''}`);
} else if (cmd === 'start') {
  const head = (await api(`/git/ref/heads/${GITHUB_REF_NAME}`)).object.sha, tree = (await api(`/git/commits/${head}`)).tree.sha;
  const c = await api('/git/commits', { message: 'Site: new and updated businesses', tree, parents: [head] });
  await api(`/git/refs/heads/${GITHUB_REF_NAME}`, { sha: c.sha, force: false }, 'PATCH');
  console.log('Started a build of the site.');
}
