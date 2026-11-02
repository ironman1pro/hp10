// GET  -> current data/overrides.json from GitHub (always fresh, not the last build).
// POST {id, hide?, noPhotos?, phone?, description?, remove?} -> updates data/overrides.json with a commit.
// The commit triggers a Cloudflare rebuild, so the change is live a few minutes later.
import type { Env } from '../../../functions-lib/auth';
import { gh, json, fail } from '../../../functions-lib/github';

type Override = { hide?: boolean; noPhotos?: boolean; phone?: string; description?: string };
const PATH = '/contents/data/overrides.json';
const decode = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
const encode = (s: string) => { let bin = ''; for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b); return btoa(bin); };

async function load(env: Env) {
  const g = gh(env), ref = await g.defaultBranch();
  const f = (await g.call(`${PATH}?ref=${encodeURIComponent(ref)}`)) as { content: string; sha: string };
  return { g, ref, sha: f.sha, data: JSON.parse(decode(f.content) || '{}') as Record<string, Override> };
}

export const onRequestGet = async ({ env }: { env: Env }) => {
  try { return json({ overrides: (await load(env)).data }); } catch (e) { return fail(e); }
};

export const onRequestPost = async ({ request, env, data }: { request: Request; env: Env; data: Record<string, unknown> }) => {
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const id = String(b.id || '').trim();
    if (!/^[A-Za-z0-9_:.-]{3,200}$/.test(id)) return json({ error: 'Missing or invalid business id.' }, 400);
    const o: Override = {};
    if (b.hide === true) o.hide = true;
    if (b.noPhotos === true) o.noPhotos = true;
    const digits = String(b.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    if (b.phone && digits.length !== 10) return json({ error: 'Phone must be a 10-digit US number.' }, 400);
    if (digits) o.phone = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    const desc = String(b.description || '').trim();
    if (desc.length > 600) return json({ error: 'Description must be 600 characters or less.' }, 400);
    if (desc) o.description = desc;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { g, ref, sha, data: cur } = await load(env);
      if (b.remove === true || !Object.keys(o).length) delete cur[id]; else cur[id] = o;
      const sorted = Object.fromEntries(Object.entries(cur).sort(([a], [z]) => a.localeCompare(z)));
      try {
        await g.call(PATH, { method: 'PUT', body: JSON.stringify({
          message: `Admin: ${b.remove === true || !Object.keys(o).length ? 'clear fixes for' : 'update'} ${id} (${data.email})`,
          content: encode(JSON.stringify(sorted, null, 1) + '\n'), sha, branch: ref,
        }) });
        return json({ ok: true, message: 'Saved. The site rebuilds in a few minutes.', overrides: sorted });
      } catch (e) {
        if (!(e instanceof Error && / 409/.test(e.message)) || attempt === 2) throw e; // 409 = someone else just committed, retry
      }
    }
    return json({ error: 'Could not save, please try again.' }, 409);
  } catch (e) { return fail(e); }
};
