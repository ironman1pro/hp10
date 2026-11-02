// Every /api/admin/* request (except login/logout) needs a valid admin session cookie.
import { signedIn, type Env } from '../../../functions-lib/auth';
import { json } from '../../../functions-lib/github';

export const onRequest = async (ctx: { request: Request; env: Env; next: () => Promise<Response>; data: Record<string, unknown> }) => {
  const url = new URL(ctx.request.url);
  if (ctx.request.method === 'POST') {
    // Only accept requests made from this site (blocks cross-site form posts).
    const origin = ctx.request.headers.get('Origin');
    if (origin && origin !== url.origin) return json({ error: 'Bad origin' }, 403);
  }
  if (url.pathname === '/api/admin/login' || url.pathname === '/api/admin/logout') return ctx.next();
  if (!(await signedIn(ctx.request, ctx.env))) return json({ error: 'Not signed in. Reload /admin/ and log in.' }, 401);
  ctx.data.email = 'admin';
  return ctx.next();
};
