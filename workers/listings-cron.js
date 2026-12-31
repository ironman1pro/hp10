// Nightly starter for listing requests. Cloudflare Pages cannot run on a schedule, so this small Worker does.
// Cron: 23 6 * * * (06:23 UTC). It asks the site to start the Listings workflow.
// Secrets on the Worker: JOBS_KEY (the same value as the Pages secret). Optional: SITE (defaults to https://homepros10.com).
export default {
  async scheduled(_event, env) {
    const site = env.SITE || 'https://homepros10.com';
    const r = await fetch(site + '/api/jobs/nightly', { method: 'POST', headers: { Authorization: 'Bearer ' + env.JOBS_KEY, 'User-Agent': 'homepros10-cron' } });
    const text = await r.text();
    if (!r.ok) throw new Error('Nightly listings start failed: ' + r.status + ' ' + text.slice(0, 200));
    console.log(text);
  },
};
