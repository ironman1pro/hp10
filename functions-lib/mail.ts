// Emails the owner of the site, through Cloudflare Email Sending (free to an address verified in the same account): each new contact
// message, and each business that was added or updated through the forms. Everything is saved in the inbox first, so an email problem
// never loses anything. Off until the three settings exist.
import type { Env } from './auth';

export const mailReady = (env: Env) => !!(env.EMAIL_TO && env.EMAIL_TOKEN && env.CF_ACCOUNT_ID);
/** Plain text only, so nothing in a message can run or hide in the email. "Reply" goes straight to the sender. */
async function send(env: Env, host: string, m: { subject: string; text: string; replyTo: string }): Promise<boolean> {
  if (!mailReady(env)) return false;
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID!.trim()}/email/sending/send`, {
      method: 'POST', headers: { Authorization: `Bearer ${env.EMAIL_TOKEN!.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: { address: `forms@${host.replace(/^www\./, '')}`, name: 'HomePros10' }, to: env.EMAIL_TO!.trim(), reply_to: m.replyTo, subject: m.subject.replace(/\s+/g, ' ').slice(0, 150), text: m.text }),
      signal: AbortSignal.timeout(10000),
    });
    const j = (await r.json().catch(() => ({}))) as { success?: boolean; result?: { delivered?: unknown[]; queued?: unknown[] }; errors?: unknown };
    const ok = r.ok && j.success === true && !!(j.result?.delivered?.length || j.result?.queued?.length);
    if (!ok) console.error('email', r.status, JSON.stringify(j.errors || j).slice(0, 400));
    return ok;
  } catch (e) { console.error('email', e); return false; }
}
export function mailOwner(env: Env, host: string, m: { topic: string; name: string; email: string; business: string; message: string; page: string }) {
  const topic = ({ fix: 'Listing still wrong', remove: 'Remove a business', question: 'Question', ai: 'AI visibility request', growth: 'Premium listing request', paid: 'PAID Premium listing' } as Record<string, string>)[m.topic] || 'Message';
  return send(env, host, { replyTo: m.email, subject: `${topic}: ${m.business || m.name}`,
    text: `${m.message}\n\n--\n${m.name} <${m.email}>${m.business ? `\nBusiness: ${m.business}` : ''}${m.page ? `\nPage: ${m.page}` : ''}\n\nReply to this email to answer them. All messages: https://${host}/admin/#inbox` });
}
export function mailListing(env: Env, host: string, m: { kind: string; ok: boolean; review?: boolean; email: string; business: string; slug: string; link: string; note: string }) {
  const what = m.review ? 'Please check this new business' : m.kind === 'scan' ? (m.ok ? 'Business updated' : 'Update didn\'t work') : m.ok ? 'New business added' : 'Business not added', name = m.business || m.slug.replace(/-/g, ' ') || 'unknown';
  return send(env, host, { replyTo: m.email, subject: `${what}: ${name}`,
    text: `${what}: ${name}\nTheir email: ${m.email}${m.slug ? `\nPage: https://${host}/pro/${m.slug}/` : ''}${m.link ? `\nGoogle Maps: ${m.link}` : ''}${m.note ? `\n\n${m.note}` : ''}\n\nReply to this email to write to them. All of them: https://${host}/admin/#inbox` });
}
