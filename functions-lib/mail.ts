// Emails each new contact message to the owner, through Cloudflare Email Sending (free to an address verified in the same account).
// The message is always saved in the inbox first, so an email problem never loses one. Off until the three settings exist.
import type { Env } from './auth';

export const mailReady = (env: Env) => !!(env.EMAIL_TO && env.EMAIL_TOKEN && env.CF_ACCOUNT_ID);
export async function mailOwner(env: Env, host: string, m: { topic: string; name: string; email: string; business: string; message: string; page: string }): Promise<boolean> {
  if (!mailReady(env)) return false;
  const topic = ({ fix: 'Listing still wrong', remove: 'Remove a business', question: 'Question' } as Record<string, string>)[m.topic] || 'Message';
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID!.trim()}/email/sending/send`, {
      method: 'POST', headers: { Authorization: `Bearer ${env.EMAIL_TOKEN!.trim()}`, 'Content-Type': 'application/json' },
      // Plain text only, so nothing in a message can run or hide in the email. "Reply" goes straight to the sender.
      body: JSON.stringify({ from: { address: `forms@${host.replace(/^www\./, '')}`, name: 'HomePros10' }, to: env.EMAIL_TO!.trim(), reply_to: m.email, subject: `${topic}: ${m.business || m.name}`.slice(0, 150),
        text: `${m.message}\n\n--\n${m.name} <${m.email}>${m.business ? `\nBusiness: ${m.business}` : ''}${m.page ? `\nPage: ${m.page}` : ''}\n\nReply to this email to answer them. All messages: https://${host}/admin/#inbox` }),
      signal: AbortSignal.timeout(10000),
    });
    const j = (await r.json().catch(() => ({}))) as { success?: boolean; result?: { delivered?: unknown[]; queued?: unknown[] }; errors?: unknown };
    const ok = r.ok && j.success === true && !!(j.result?.delivered?.length || j.result?.queued?.length);
    if (!ok) console.error('contact email', r.status, JSON.stringify(j.errors || j).slice(0, 400));
    return ok;
  } catch (e) { console.error('contact email', e); return false; }
}
