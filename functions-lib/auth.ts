// Password login for the admin page.
// The password lives only in Cloudflare (Pages → Settings → Variables and Secrets → ADMIN_PASSWORD, type Secret).
// After login the browser gets a signed cookie, valid 7 days. Changing the password signs everyone out.
export interface Env {
  DB?: import('./db').D1; // D1 database for the forms and the login limit
  TURNSTILE_SECRET?: string; // Turnstile secret key (the site key is public, in src/config.ts)
  JOBS_KEY?: string; // 32+ characters, also saved as a GitHub Actions secret: lets the nightly job read listing requests
  EMAIL_TO?: string; // where contact messages are emailed (functions-lib/mail.ts); must be a verified address in Cloudflare
  EMAIL_TOKEN?: string; // Cloudflare API token with only Email Sending: Edit
  CF_ACCOUNT_ID?: string;
  ADMIN_PASSWORD?: string; // at least 16 characters
  GITHUB_TOKEN?: string; // fine-grained token: this repo only, Actions + Contents read/write
  GITHUB_REPO?: string; // "owner/repo", defaults to ironman1pro/hp10
}

export const COOKIE = 'hp10_admin';
const DAYS = 7;
const enc = new TextEncoder();

/** The password must be set and long enough, otherwise the admin stays locked. */
export const passwordOk = (env: Env) => typeof env.ADMIN_PASSWORD === 'string' && env.ADMIN_PASSWORD.length >= 16;

async function hmac(env: Env, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode('hp10-session|' + env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string compare (via hashing both sides). */
export async function samePassword(given: string, env: Env) {
  if (!passwordOk(env)) return false;
  const [a, b] = await Promise.all([given, env.ADMIN_PASSWORD!].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))));
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function sessionCookie(env: Env) {
  const exp = Math.floor(Date.now() / 1000) + DAYS * 86400;
  const value = `${exp}.${await hmac(env, 'admin|' + exp)}`;
  return `${COOKIE}=${value}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Strict`;
}
export const clearCookie = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

/** true if the request carries a valid, unexpired session cookie. */
export async function signedIn(request: Request, env: Env) {
  if (!passwordOk(env)) return false;
  const raw = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9]+)\\.([0-9a-f]{64})`));
  if (!raw) return false;
  const exp = Number(raw[1]);
  if (!(exp > Date.now() / 1000)) return false;
  const want = await hmac(env, 'admin|' + exp);
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= want.charCodeAt(i) ^ raw[2].charCodeAt(i);
  return diff === 0;
}

export function loginPage(message = '') {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Admin login | HomePros10</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#F4F5F2;color:#14212B;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box}
form{background:#fff;border:1px solid #D8DDD9;border-radius:16px;padding:24px;width:100%;max-width:360px;box-sizing:border-box}
h1{margin:0 0 4px;font-size:24px}.ten{background:#FFC400;padding:0 4px;border-radius:4px}p{color:#56646C;margin:0 0 16px}
label{display:block;font-weight:600;margin-bottom:6px}input{width:100%;box-sizing:border-box;font:inherit;padding:12px;border:1px solid #D8DDD9;border-radius:10px;min-height:44px}
button{margin-top:14px;width:100%;font:inherit;font-weight:700;background:#FFC400;border:2px solid #14212B;border-radius:12px;padding:12px;min-height:44px;cursor:pointer}
.err{color:#8A3B0C;font-weight:600}@media (prefers-color-scheme:dark){body{background:#0D1418;color:#EAF0F1}form{background:#152026;border-color:#2A3A43}p{color:#9DADB4}input{background:#0D1418;color:#EAF0F1;border-color:#2A3A43}.err{color:#F2A877}}</style></head>
<body><form method="post" action="/api/admin/login"><h1>HomePros<span class="ten">10</span> admin</h1><p>Enter the admin password.</p>
${message ? `<p class="err" role="alert">${message}</p>` : ''}<label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><button type="submit">Log in</button></form></body></html>`,
    { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
