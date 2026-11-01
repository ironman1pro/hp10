// Small GitHub API helper for the admin functions.
import type { Env } from './access';

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export function gh(env: Env) {
  const repo = env.GITHUB_REPO || 'ironman1pro/housepros10';
  if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is not set in Cloudflare Pages settings.');
  const call = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'homepros10-admin',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (!r.ok) throw new Error(`GitHub said ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r.status === 204 ? null : r.json();
  };
  let branch: string | null = null;
  const defaultBranch = async () => (branch ??= ((await call('')) as { default_branch: string }).default_branch);
  return { call, defaultBranch };
}

export const fail = (e: unknown) => json({ error: e instanceof Error ? e.message : String(e) }, 500);
