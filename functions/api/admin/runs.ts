// GET -> the 15 most recent GitHub workflow runs (scrapes and publishes).
import type { Env } from '../../../functions-lib/access';
import { gh, json, fail } from '../../../functions-lib/github';

type Run = { name: string; display_title: string; status: string; conclusion: string | null; created_at: string; updated_at: string; html_url: string; event: string };
export const onRequestGet = async ({ env }: { env: Env }) => {
  try {
    const r = (await gh(env).call('/actions/runs?per_page=15')) as { workflow_runs: Run[] };
    return json({ runs: r.workflow_runs.map((x) => ({ name: x.name, title: x.display_title, status: x.status, conclusion: x.conclusion, created: x.created_at, updated: x.updated_at, url: x.html_url, event: x.event })) });
  } catch (e) { return fail(e); }
};
