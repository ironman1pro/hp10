// The admin page itself (and its business list) is only served after login.
import { signedIn, passwordOk, loginPage, type Env } from '../../functions-lib/auth';

export const onRequest = async (ctx: { request: Request; env: Env; next: () => Promise<Response> }) => {
  if (!passwordOk(ctx.env)) return loginPage('Admin is locked: set ADMIN_PASSWORD (16+ characters) in Cloudflare Pages settings, then redeploy.');
  if (!(await signedIn(ctx.request, ctx.env))) return loginPage();
  const res = await ctx.next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
};
