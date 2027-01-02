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
  const fail = () => { script = null; s.remove(); no(new Error('load')); };
  s.onerror = fail; setTimeout(() => { if (!w.WhopElements) fail(); }, 15000); // never wait forever
  document.head.append(s);
}));
/** Gets the checkout script early, so the payment shows at once. */
export const ready = () => { load().catch(() => {}); };
/** Whop's own payment page for the same plan: the way out when the payment can't show on ours. */
export const PAY_LINK = `https://whop.com/checkout/${PREMIUM_PLAN}/`;
let now: Group | null = null;
export const stop = () => { now?.destroy(); now = null; };
/** Shows the checkout in `box`. `paid` runs once the payment went through, `failed` if the checkout can't be shown. */
export async function pay(box: HTMLElement, who: { email: string; link: string; maps: string; name: string }, paid: (id: string) => void, failed: () => void, shown: () => void) {
  stop();
  try {
    const whop = (await load())({ appearance: { theme: { appearance: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', accentColor: 'amber' },
      // Our own heading already says what it is: only the price stays above the card fields
      classes: { 'whop-CheckoutSummaryHead': { display: 'none' }, 'whop-CheckoutItem': { display: 'none' }, 'whop-CheckoutItemHeadline': { display: 'none' } } } });
    now = whop.checkout.create({ plan: PREMIUM_PLAN, returnUrl: `${location.origin}/for-business/?paid`, metadata: { website: who.link, maps: who.maps.slice(0, 480), name: who.name }, onComplete: (r: { paymentId?: string }) => paid(r?.paymentId || '') });
    if (!box.isConnected || box.closest('[hidden]')) { stop(); return; } // closed while it was loading
    now.create('checkout', { onReady: shown, buyerEmail: who.email, defaultValues: { billingDetails: { name: who.name } }, onError: failed }).mount(box);
  } catch { failed(); }
}
