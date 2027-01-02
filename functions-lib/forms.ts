// Shared safety checks for the public forms. In this order, cheapest first, so spam costs almost nothing:
//   1. same site, right size, honeypot   2. fields are valid   3. Cloudflare Turnstile (checked on the server)
//   4. limits per visitor and per day    5. exact repeats are ignored
import type { Env } from './auth';
import { allow } from './db';
import { json } from './github';

export const clean = (v: unknown, max: number) => (typeof v === 'string' ? v : '').normalize('NFC').replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069]/g, '').replace(/\r\n?/g, '\n').trim().slice(0, max);
export const oneLine = (v: unknown, max: number) => clean(v, max * 2).replace(/\s+/g, ' ').slice(0, max);
export const isEmail = (s: string) => /^[^\s@<>",;]{1,64}@[a-z0-9](?:[a-z0-9.-]{0,180}[a-z0-9])?\.[a-z]{2,24}$/i.test(s);
export { MAPS, cleanLink } from '../src/lib/maps-link';

export const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** A visitor key for the limits: a one-way hash that changes every day. The IP address itself is never stored. */
export const visitor = async (request: Request, env: Env) => (await sha(`${env.TURNSTILE_SECRET}|${new Date().toISOString().slice(0, 10)}|${request.headers.get('CF-Connecting-IP') || 'none'}`)).slice(0, 32);

/** A request for a paid package (/for-business/). These are never dropped, see functions/api/forms/contact.ts. */
export const isOrder = (topic: unknown) => topic === 'growth' || topic === 'ai';

const MAX_BYTES = 20000;
/** Steps 1: returns the fields, or the answer to send back. */
export async function readForm(request: Request, env: Env): Promise<{ body: Record<string, unknown> } | { stop: Response }> {
  if (!env.DB || !env.TURNSTILE_SECRET) return { stop: json({ error: 'This form is not set up yet. Please try again later.' }, 503) };
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin) return { stop: json({ error: 'Please send the form from our site.' }, 403) };
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return { stop: json({ error: 'Unexpected format.' }, 415) };
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BYTES) return { stop: json({ error: 'That is too long.' }, 413) };
  const text = await request.text();
  if (text.length > MAX_BYTES) return { stop: json({ error: 'That is too long.' }, 413) };
  let body: unknown;
  try { body = JSON.parse(text); } catch { return { stop: json({ error: 'Unexpected format.' }, 400) }; }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { stop: json({ error: 'Unexpected format.' }, 400) };
  const b = body as Record<string, unknown>;
  // Honeypot: people never see this field. Bots get a normal "thanks" and nothing is saved.
  // Package requests are checked in contact.ts instead: a password manager can fill that field for a real customer.
  if (clean(b.company_url, 200) && !isOrder(b.topic)) return { stop: json({ ok: true }) };
  return { body: b };
}

/** Steps 3 and 4. Returns the answer to send back, or null when everything is fine. */
export async function guard(request: Request, env: Env, body: Record<string, unknown>, action: string, perDay: number, count = action): Promise<Response | null> { // count: the name its limits are kept under
  const token = typeof body.token === 'string' ? body.token : '';
  if (!token || token.length > 2048) return json({ error: 'Please wait for the spam check to finish, then send again.', again: true }, 400);
  type Check = { success?: boolean; hostname?: string; action?: string };
  let v = null as Check | null;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined }),
      signal: AbortSignal.timeout(8000),
    });
    v = (await r.json()) as Check;
  } catch { /* handled below */ }
  if (!v) return json({ error: 'The spam check could not be reached. Please try again in a minute.', again: true }, 503);
  if (!v.success || v.hostname !== new URL(request.url).hostname || v.action !== action) return json({ error: 'The spam check didn\'t pass. Please try again.', again: true }, 403);
  const who = await visitor(request, env), day = new Date().toISOString().slice(0, 10);
  if (!(await allow(env, `${count}:${who}`, perDay, 86400))) return json({ error: 'You\'ve sent quite a few today. Please send the rest tomorrow.' }, 429);
  if (!(await allow(env, `all:${count}:${day}`, 300, 86400))) return json({ error: 'We\'re getting a lot of messages today. Please try again tomorrow.' }, 429);
  return null;
}

/** Looks like advertising: kept, but in the Spam folder, so a real message is never lost. */
export function looksSpam(message: string, name: string): boolean {
  const links = (message.match(/https?:\/\/|www\./gi) || []).length;
  const words = /\b(backlinks?|guest post|seo (services?|agency|expert)|rank (your|#?1)|web ?design services|crypto|casino|loan offer|whats ?app|telegram|viagra)\b/i;
  const letters = message.replace(/[^\p{L}]/gu, ''), foreign = letters.replace(/[\p{Script=Latin}]/gu, '').length;
  return links >= 3 || (links >= 1 && words.test(message)) || /https?:\/\//i.test(name) || (letters.length > 20 && foreign / letters.length > 0.5);
}
