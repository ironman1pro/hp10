// Every /api/admin/* request must carry a valid Cloudflare Access login.
import { verifyAccess, type Env } from '../../../functions-lib/access';
import { json } from '../../../functions-lib/github';

export const onRequest = async (ctx: { request: Request; env: Env; next: () => Promise<Response>; data: Record<string, unknown> }) => {
  const email = await verifyAccess(ctx.request, ctx.env);
  if (!email) return json({ error: 'Not signed in. Open /admin/ to log in with Cloudflare Access.' }, 401);
  ctx.data.email = email;
  if (ctx.request.method === 'POST') {
    // Only accept requests made from this site (blocks cross-site form posts).
    const origin = ctx.request.headers.get('Origin');
    if (origin && origin !== new URL(ctx.request.url).origin) return json({ error: 'Bad origin' }, 403);
  }
  return ctx.next();
};
