// Small GitHub API helper for the admin functions.
import type { Env } from './auth';

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** "owner/repo". Kept server-side only: nothing the public site serves names the repository. */
export const repoOf = (env: Env) => env.GITHUB_REPO || 'ironman1pro/housepros10';

export function gh(env: Env) {
  const repo = repoOf(env);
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

/** Read a JSON file from the repo, change it, and commit it back (retries if someone else committed meanwhile). */
export async function editJsonFile<T>(env: import('./auth').Env, path: string, change: (cur: T) => T, message: string): Promise<T> {
  const g = gh(env), ref = await g.defaultBranch();
  const dec = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
  const enc = (s: string) => { let bin = ''; for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b); return btoa(bin); };
  for (let attempt = 0; attempt < 3; attempt++) {
    const f = (await g.call(`/contents/${path}?ref=${encodeURIComponent(ref)}`)) as { content: string; sha: string };
    const next = change(JSON.parse(dec(f.content) || 'null') as T);
    try {
      await g.call(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: enc(JSON.stringify(next, null, 1) + '\n'), sha: f.sha, branch: ref }) });
      return next;
    } catch (e) { if (!(e instanceof Error && / 409/.test(e.message)) || attempt === 2) throw e; }
  }
  throw new Error('Could not save, please try again.');
}
export async function readJsonFile<T>(env: import('./auth').Env, path: string): Promise<T> {
  const g = gh(env), ref = await g.defaultBranch();
  const f = (await g.call(`/contents/${path}?ref=${encodeURIComponent(ref)}`)) as { content: string };
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\n/g, '')), (c) => c.charCodeAt(0))));
}
