// POST: a contact message. Saved in the forms database, shown in the admin inbox and emailed to the owner.
import type { Env } from '../../../functions-lib/auth';
import { q } from '../../../functions-lib/db';
import { mailOwner } from '../../../functions-lib/mail';
import { json } from '../../../functions-lib/github';
import { clean, oneLine, isEmail, sha, readForm, guard, looksSpam } from '../../../functions-lib/forms';

const TOPICS = ['fix', 'remove', 'question', 'other', 'ai', 'growth']; // ai, growth: requests from /for-business/

// What the inbox calls a Premium order: the name in the Google Maps link, the name as typed, or the website
const nameFrom = (link: string, maps: string) => {
  const place = maps.match(/\/maps\/place\/([^/@?]+)/)?.[1];
  if (place) { try { return oneLine(decodeURIComponent(place.replace(/\+/g, ' ')), 120); } catch { /* not readable: use the website */ } }
  return oneLine(maps && !/^https?:|^\S+\.\S+\//.test(maps) ? maps : (link || maps).replace(/^https?:\/\/(www\.)?/, ''), 120);
};

export const onRequestPost = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil?: (p: Promise<unknown>) => void }) => {
  try {
    const f = await readForm(request, env);
    if ('stop' in f) return f.stop;
    const b = f.body;
    const topic = TOPICS.includes(String(b.topic)) ? String(b.topic) : 'other';
    const name = oneLine(b.name, 80), email = oneLine(b.email, 160).toLowerCase(), typed = oneLine(b.business, 120);
    // AI visibility asks for the website or social media profile only. Premium listing (topic `growth`): the page is written from the business's own website or social media profile and its Google Maps profile
    const link = topic === 'growth' || topic === 'ai' ? oneLine(b.link, 300) : '', maps = topic === 'growth' ? oneLine(b.maps, 600) : '';
    const business = typed || (link || maps ? nameFrom(link, maps) : '');
    const message = clean(b.message, 4000) + (link ? `\nWebsite: ${link}` : '') + (maps ? `\nGoogle Maps: ${maps}` : '');
    const page = oneLine(b.page, 300);
    if (name.length < 2) return json({ error: 'Please enter your name.', field: 'name' }, 400);
    if (!isEmail(email)) return json({ error: 'Please check your email address.', field: 'email' }, 400);
    if (topic === 'growth' && link.length < 3 && maps.length < 3) return json({ error: 'Please add your website, social media profile or Google Maps link.', field: 'link' }, 400);
    if (topic === 'ai' && !typed && link.length < 3) return json({ error: 'Please add your website or social media profile.', field: 'link' }, 400);
    if (topic !== 'question' && topic !== 'other' && business.length < 2) return json({ error: 'Please enter the business name.', field: 'business' }, 400);
    if (message.length < 10) return json({ error: 'Please write a little more.', field: 'message' }, 400);
    const no = await guard(request, env, b, 'contact', 5);
    if (no) return no;
    const hash = await sha(['contact', email, topic, business, message].join('|').toLowerCase());
    const now = Math.floor(Date.now() / 1000);
    // The same message twice within a day (double click, back button) is saved once
    const from = page.startsWith(new URL(request.url).origin + '/') ? page : '', spam = topic !== 'growth' && topic !== 'ai' && looksSpam(message, name); // package requests hold links by design: they always reach the inbox and the owner's email
    const r = await q(env, (db) => db.prepare(`INSERT INTO inbox (id, kind, status, created, topic, name, email, business, page, message, hash)
      SELECT ?1, 'contact', ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10 WHERE NOT EXISTS (SELECT 1 FROM inbox WHERE hash = ?10 AND created > ?11)`)
      .bind(crypto.randomUUID(), spam ? 'spam' : 'new', now, topic, name, email, business, from, message, hash, now - 86400).run());
    // Emailed once, after the answer is sent; repeats and spam are not
    if (r.meta?.changes && !spam) { const go = mailOwner(env, new URL(request.url).hostname, { topic, name, email, business, message, page: from }); if (waitUntil) waitUntil(go); else await go; }
    return json({ ok: true });
  } catch (e) { console.error('contact form', e); return json({ error: 'Sorry, that didn\'t go through. Please try again in a minute.' }, 500); }
};
