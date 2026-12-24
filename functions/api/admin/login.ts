// POST password -> sets the session cookie and goes to /admin/. Wrong password -> login page again (after a short delay).
import { allow, hasDb } from '../../../functions-lib/db';
import { sha } from '../../../functions-lib/forms';
import { samePassword, sessionCookie, passwordOk, loginPage, type Env } from '../../../functions-lib/auth';

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!passwordOk(env)) return loginPage('Admin is locked: set ADMIN_PASSWORD (16+ characters) in Cloudflare Pages settings, then redeploy.');
  // At most 10 tries per 15 minutes from one address (when the database is connected). If the database fails, login still works.
  if (hasDb(env)) {
    const who = (await sha(`login|${env.ADMIN_PASSWORD}|${request.headers.get('CF-Connecting-IP') || 'none'}`)).slice(0, 32);
    if (!(await allow(env, 'login:' + who, 10, 900).catch(() => true))) return loginPage('Too many tries. Please wait 15 minutes.');
  }
  const form = await request.formData().catch(() => null);
  const pw = String(form?.get('password') || '');
  if (!(await samePassword(pw, env))) {
    await new Promise((r) => setTimeout(r, 1500)); // slows down password guessing
    return loginPage('Wrong password.');
  }
  return new Response(null, { status: 303, headers: { Location: '/admin/', 'Set-Cookie': await sessionCookie(env), 'Cache-Control': 'no-store' } });
};
export const onRequestGet = () => new Response(null, { status: 303, headers: { Location: '/admin/' } });
