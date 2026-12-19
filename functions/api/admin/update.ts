// POST -> starts the weekly update now (same full run as every Tuesday: all businesses, 10 machines, ~20 minutes).
// Refuses if one is already queued or running, so two can never run at once.
import type { Env } from '../../../functions-lib/auth';
import { gh, json, fail, repoOf } from '../../../functions-lib/github';

export const onRequestPost = async ({ env }: { env: Env }) => {
  try {
    const g = gh(env);
    const r = (await g.call('/actions/workflows/check.yml/runs?per_page=5')) as { workflow_runs: { status: string }[] };
    if (r.workflow_runs.some((x) => x.status !== 'completed')) return json({ error: 'A weekly update is already running.' }, 409);
    await g.call('/actions/workflows/check.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: {} }) });
    return json({ ok: true, message: 'Weekly update started. It takes about 20 minutes.', url: `https://github.com/${repoOf(env)}/actions/workflows/check.yml` });
  } catch (e) { return fail(e); }
};
