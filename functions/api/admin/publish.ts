// POST {count} -> starts the "Daily publish" GitHub workflow now.
import type { Env } from '../../../functions-lib/access';
import { gh, json, fail } from '../../../functions-lib/github';

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const count = Math.round(Number(b.count || 10));
    if (!(count >= 1 && count <= 500)) return json({ error: 'Count must be between 1 and 500.' }, 400);
    const g = gh(env);
    await g.call('/actions/workflows/daily-publish.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { count: String(count) } }) });
    return json({ ok: true, message: `Publishing up to ${count} list page(s). The site updates a few minutes after it finishes.` });
  } catch (e) { return fail(e); }
};
