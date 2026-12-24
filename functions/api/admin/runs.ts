// GET -> the latest scrape runs on GitHub Actions (one API call), so the Cities tab can show what's running.
import type { Env } from '../../../functions-lib/auth';
import { gh, json, fail } from '../../../functions-lib/github';

type Run = { name: string; path: string; status: string; conclusion: string | null; run_started_at: string; updated_at: string; html_url: string; display_title: string };
const SCRAPES = ['.github/workflows/scrape-plan.yml', '.github/workflows/scrape.yml', '.github/workflows/scrape-all.yml', '.github/workflows/check.yml', '.github/workflows/add-business.yml', '.github/workflows/listings.yml'];

export const onRequestGet = async ({ env }: { env: Env }) => {
  try {
    const r = (await gh(env).call('/actions/runs?per_page=30')) as { workflow_runs: Run[] };
    const runs = r.workflow_runs.filter((x) => SCRAPES.includes(x.path)).slice(0, 8).map((x) => ({
      name: x.name, status: x.status, conclusion: x.conclusion, started: x.run_started_at, updated: x.updated_at, url: x.html_url, title: x.display_title,
      // Runs that finished within 2 minutes found nothing to do (the nightly guard), so the page hides them
      quick: x.status === 'completed' && Date.parse(x.updated_at) - Date.parse(x.run_started_at) < 120000,
    }));
    // The latest weekly update, for the "Weekly update" box (shown even when it isn't among the latest scrapes)
    const w = (await gh(env).call('/actions/workflows/check.yml/runs?per_page=1')) as { workflow_runs: Run[] };
    const x = w.workflow_runs[0];
    const weekly = x ? { status: x.status, conclusion: x.conclusion, started: x.run_started_at, url: x.html_url } : null;
    return json({ runs, weekly });
  } catch (e) { return fail(e); }
};
