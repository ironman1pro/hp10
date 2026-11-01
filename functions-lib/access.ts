// Checks the Cloudflare Access login token on every admin API request.
// Fails closed: if Access isn't configured (env vars missing) or the token is bad, the request is refused.
export interface Env {
  GITHUB_TOKEN?: string; // fine-grained token: this repo only, Actions + Contents read/write
  GITHUB_REPO?: string; // "owner/repo", defaults to ironman1pro/housepros10
  ACCESS_TEAM_DOMAIN?: string; // e.g. "yourteam.cloudflareaccess.com"
  ACCESS_AUD?: string; // "Application Audience (AUD) Tag" of the Access application
}

const b64urlToBytes = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
const b64urlJson = (s: string) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

let certCache: { at: number; keys: JsonWebKey[] } | null = null;
async function certs(team: string, fetcher: typeof fetch = fetch) {
  if (certCache && Date.now() - certCache.at < 10 * 60 * 1000) return certCache.keys;
  const r = await fetcher(`https://${team}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error('Could not load Access certificates');
  const j = (await r.json()) as { keys: JsonWebKey[] };
  certCache = { at: Date.now(), keys: j.keys };
  return j.keys;
}

/** Returns the signed-in email, or null if the token is missing or invalid. */
export async function verifyAccess(request: Request, env: Env, fetcher: typeof fetch = fetch): Promise<string | null> {
  const team = (env.ACCESS_TEAM_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const aud = env.ACCESS_AUD || '';
  if (!team || !aud) return null;
  const cookie = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
  const token = request.headers.get('Cf-Access-Jwt-Assertion') || cookie;
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson(parts[0]), payload = b64urlJson(parts[1]);
    if (header.alg !== 'RS256') return null;
    const keys = await certs(team, fetcher);
    const jwk = keys.find((k: JsonWebKey & { kid?: string }) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!ok) return null;
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(aud)) return null;
    if (payload.iss !== `https://${team}`) return null;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < now) return null;
    if (typeof payload.nbf === 'number' && payload.nbf > now + 60) return null;
    return payload.email || payload.sub || 'unknown';
  } catch {
    return null;
  }
}
