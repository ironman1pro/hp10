// Takes the payment for the Premium listing on our own page, with Whop's checkout (Whop Elements). Card details go to Whop, never to us.
// Docs: https://docs.whop.com/elements/latest/checkout/overview. Only a plan ID is needed, no secret key. The script loads only when someone pays.
import { PREMIUM_PLAN } from '../lib/packages';
type Group = { create(k: 'checkout', o: Record<string, unknown>): { mount(el: HTMLElement): void }; destroy(): void };
type Whop = (o?: Record<string, unknown>) => { checkout: { create(o: Record<string, unknown>): Group } };
const w = window as unknown as { WhopElements?: Whop };
let script: Promise<Whop> | null = null;
const load = () => (script ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.whop.com/elements/amber/elements.js'; s.async = true; s.dataset.whopElements = '';
  s.onload = () => w.WhopElements ? ok(w.WhopElements) : no(new Error('load'));
  s.onerror = () => { script = null; s.remove(); no(new Error('load')); };
  document.head.append(s);
}));
let now: Group | null = null;
export const stop = () => { now?.destroy(); now = null; };
/** Shows the checkout in `box`. `paid` runs once the payment went through, `failed` if the checkout can't be shown. */
export async function pay(box: HTMLElement, who: { email: string; business: string; link: string }, paid: () => void, failed: () => void) {
  stop();
  try {
    const whop = (await load())({ appearance: { theme: { appearance: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', accentColor: 'amber' } } });
    now = whop.checkout.create({ plan: PREMIUM_PLAN, returnUrl: `${location.origin}/for-business/?paid`, metadata: { business: who.business, link: who.link }, onComplete: paid });
    now.create('checkout', { buyerEmail: who.email, onError: failed }).mount(box);
  } catch { failed(); }
}
