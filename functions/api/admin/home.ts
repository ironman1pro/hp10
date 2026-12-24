// Everything the admin shows when it opens, in one request: the city queue, recent jobs, the weekly update and inbox counts.
import type { Env } from '../../../functions-lib/auth';
import { perWeekOf, type Settings } from '../../../src/lib/city-pace';
import { json, readJsonFile } from '../../../functions-lib/github';
import { onRequestGet as runs } from './runs';
import { counts } from './messages';

export const onRequestGet = async ({ env }: { env: Env }) => {
  const [plan, jobs, inbox, set] = await Promise.allSettled([readJsonFile(env, 'data/scrape-plan.json'), runs({ env }).then((r) => r.json() as Promise<Record<string, unknown>>), counts(env), readJsonFile<Settings>(env, 'data/settings.json')]);
  const err = (x: PromiseSettledResult<unknown>) => (x.status === 'rejected' ? (x.reason instanceof Error ? x.reason.message : String(x.reason)) : '');
  const j = jobs.status === 'fulfilled' ? jobs.value : {};
  // Each part answers for itself: if GitHub is down the inbox still works, and the other way round
  return json({ perWeek: set.status === 'fulfilled' ? perWeekOf(set.value) : null, plan: plan.status === 'fulfilled' ? plan.value || [] : null, planError: err(plan), runs: j.runs || null, weekly: j.weekly || null, runsError: String(j.error || err(jobs)),
    inbox: inbox.status === 'fulfilled' ? inbox.value : null, inboxError: err(inbox) });
};
