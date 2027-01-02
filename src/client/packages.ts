// /for-business/ and /for-business/ai-visibility/ (src/components/PackagePopups.astro): the price calculator, and one "Get started" form for both paid packages (sent like a contact message, src/client/forms.ts).
import { wire } from './forms';
import { PAY_LINK, pay, ready, stop } from './pay';
import { AI, GROWTH_PRICE, PREMIUM_PLAN, estimate, usd } from '../lib/packages';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const sliders = [...document.querySelectorAll<HTMLInputElement>('.fb-range')];
const val = (k: string) => Number($<HTMLInputElement>('#fb-' + k).value);
const shown = (k: number) => k >= AI.max ? AI.max + '+' : String(k);
const many = (k: number, one: string, more: string) => `${shown(k)} ${k === 1 ? one : more}`;
const picked = () => `${many(val('cities'), 'city', 'cities')}, ${many(val('services'), 'service', 'services')}`;
// "+" when a slider is at its end: it can be more than what we can show
const plus = () => val('cities') >= AI.max || val('services') >= AI.max ? '+' : '';
const price = () => usd(estimate(val('cities'), val('services'))) + plus();
const site = () => $<HTMLInputElement>('[name=fb-site]:checked').value; // '' = no website work
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let at = AI.base, frame = 0;
function draw(move = true) {
  const extra = $('#fb-plus'); extra.hidden = !site(); extra.textContent = '+ website, quoted separately';
  for (const s of sliders) {
    const v = Number(s.value), unit = s.id === 'fb-cities' ? many(v, 'city', 'cities') : many(v, 'service', 'services');
    s.style.setProperty('--at', (v - 1) / (AI.max - 1) + '');
    s.setAttribute('aria-valuetext', unit);
    $('#' + s.id + '-n').textContent = unit;
  }
  // The price counts up or down to its new value
  cancelAnimationFrame(frame);
  const from = at, to = estimate(val('cities'), val('services')), t0 = performance.now(), sum = $('#fb-sum');
  const step = (t: number) => {
    const k = move && !calm.matches ? Math.min(1, Math.max(0, (t - t0) / 260)) : 1;
    at = k === 1 ? to : Math.round(from + (to - from) * (1 - (1 - k) ** 3));
    sum.textContent = usd(at) + (k === 1 ? plus() : '');
    if (k < 1) frame = requestAnimationFrame(step);
  };
  step(t0);
}
for (const s of sliders) {
  s.addEventListener('input', () => draw());
  s.addEventListener('change', () => { $('#fb-say').textContent = `${price()} a month`; }); // read aloud once, not at every step
}
document.querySelectorAll('[name=fb-site]').forEach((r) => r.addEventListener('change', () => { draw(); $('#fb-say').textContent = site() ? $('#fb-plus').textContent : ''; }));
draw(false); // the browser may have kept earlier choices

const calc = $<HTMLDialogElement>('#price'); // the calculator, a pop-up too
const dlg = $<HTMLDialogElement>('#fb-dlg'), form = $<HTMLFormElement>('#fb-form'), done = $('#fb-done');
const el = (k: string) => form.elements.namedItem(k) as HTMLInputElement;
let message = '';
// One part of the pop-up at a time. Paying happens in a non-modal one: bank and PayPal windows open on the page itself and must stay on top.
const parts = [form, done, $('#fb-pay'), $('#fb-paid'), $('#fb-later')];
function part(show: HTMLElement) {
  const paying = show.id === 'fb-pay';
  if (!paying) stop();
  for (const x of parts) x.hidden = x !== show;
  dlg.classList.toggle('fb-new', !dlg.open); // it glides in once, not at every step
  dlg.close(); dlg.toggleAttribute('data-pay', paying); document.documentElement.classList.toggle('fb-lock', paying);
  if (paying) dlg.show(); else dlg.showModal();
  // Ready to type on a computer. On a phone the keyboard would cover the form, so it waits for a tap.
  if (show === form) (matchMedia('(pointer: fine)').matches ? el('name') : $('#fb-dh')).focus();
  else (show.querySelector<HTMLElement>('h2[tabindex]') || show).focus();
}
// What was ordered, kept in this tab until the payment is done: a bank page can take people away from ours and back.
const KEEP = 'hp-order';
const ordered = (): Record<string, string> | null => { try { return JSON.parse(sessionStorage.getItem(KEEP) || 'null'); } catch { return null; } };
/** Paid: tell the owner once more, with the payment's number, so an order never depends on the first message alone. */
async function paid(id: string) {
  part($('#fb-paid'));
  const o = ordered(); if (!o || !/^pay_/.test(id)) return;
  for (let n = 1; n < 5; n++) {
    try { const r = await fetch('/api/forms/contact', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...o, topic: 'growth', paid: id }) }); if (r.status < 500) { sessionStorage.removeItem(KEEP); return; } } catch { /* try again */ }
    await new Promise((ok) => setTimeout(ok, n * 1500));
  }
}
/** declined: the bank or the buyer stopped it. Otherwise we can't know, so nobody is told to just pay again. */
function trouble(declined: boolean) {
  $('#fb-lh').textContent = declined ? 'The payment didn’t go through' : 'The payment form stopped working';
  $('#fb-lt').textContent = declined ? 'You can try again, or use another card.' : 'Got a receipt by email? Then you’re all set. If not, you can try again.';
  part($('#fb-later'));
}
let slow = 0;
const checkout = () => {
  const o = { link: el('link').value.trim(), maps: el('maps').value.trim(), name: el('name').value.trim(), email: el('email').value.trim() };
  try { sessionStorage.setItem(KEEP, JSON.stringify({ ...o, page: location.origin + location.pathname })); } catch { /* private window: Whop still has it */ }
  part($('#fb-pay'));
  $('#fb-slow').hidden = true; clearTimeout(slow); slow = window.setTimeout(() => { $('#fb-slow').hidden = false; }, 10000);
  pay($('#fb-pay-box'), o, paid, () => { clearTimeout(slow); if (!$('#fb-pay').hidden) trouble(false); }, () => { clearTimeout(slow); $('#fb-slow').hidden = true; });
};
for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-whop]')) a.href = PAY_LINK;
// Closes softly. Only the X (or the Esc key) closes a pop-up: a click next to it must not lose what someone typed.
function shut(d: HTMLDialogElement) {
  if (!d.open || d.classList.contains('fb-out')) return;
  const end = () => { d.classList.remove('fb-out'); if (d === dlg) leave(); else d.close(); };
  if (calm.matches) { end(); return; }
  d.classList.add('fb-out'); setTimeout(end, 200);
}
const leave = () => { stop(); dlg.close(); document.documentElement.classList.remove('fb-lock'); };
function open(ev: Event, topic: 'ai' | 'growth') {
  ev.preventDefault();
  const ai = topic === 'ai';
  el('topic').value = topic;
  $('#fb-on').textContent = ai ? 'AI visibility' : 'Premium listing';
  $('#fb-op').textContent = ai ? `${price()} a month` : `${usd(GROWTH_PRICE)} one time`;
  $('#fb-od').textContent = ai ? picked() + (site() ? `, plus ${site().toLowerCase()} (quoted separately)` : '') : 'Your page is ready within 48 hours';
  message = ai ? `Wants to get started with AI visibility. Price shown: ${price()} a month. Cities: ${shown(val('cities'))}. Services: ${shown(val('services'))}. Website work: ${site() ? site() + ', needs a separate quote' : 'none'}.`
    : PREMIUM_PLAN ? 'Premium listing: went on to the payment. Check Whop that it is paid before you start. Promised: ready within 48 hours after payment.' : 'Wants the Premium listing. Not paid yet: send a payment link. Promised: ready within 48 hours after payment.';
  for (const f of form.querySelectorAll<HTMLElement>('[data-growth]')) f.hidden = ai;
  $('#fb-dh').textContent = ai ? 'Get started' : 'Get your page';
  $('#fb-back').hidden = !ai;
  $('#fb-form [type=submit]').textContent = !ai && PREMIUM_PLAN ? 'Continue to payment' : ai ? 'Send my request' : 'Get my page';
  const secure = !ai && !!PREMIUM_PLAN;
  $('#fb-ft').textContent = secure ? 'Secure payment' : 'We reply within 2 business days.'; $('.fb-lk').hidden = !secure;
  form.querySelector<HTMLButtonElement>('[type=submit]')!.disabled = false;
  if (!ai && PREMIUM_PLAN) ready();
  calc.close();
  part(form);
}
for (const a of document.querySelectorAll('[data-calc]')) a.addEventListener('click', (ev) => { ev.preventDefault(); calc.showModal(); });
$('#fb-back').addEventListener('click', () => { dlg.close(); calc.showModal(); });
$('#fb-start').addEventListener('click', (ev) => open(ev, 'ai'));
document.querySelector('#fb-growth')?.addEventListener('click', (ev) => open(ev, 'growth'));
const buying = () => el('topic').value === 'growth' && !!PREMIUM_PLAN;
form.addEventListener('submit', (ev) => {
  el('message').value = message; el('page').value = location.origin + location.pathname;
  const ai = el('topic').value === 'ai';
  // Checked here first, so a mistake shows at once. One of the two links is enough: not every business has both.
  const has = (k: string) => !!el(k).value.trim();
  const bad: [string, string] | null = el('name').value.trim().length < 2 ? ['name', 'Please enter your name.']
    : !/^[^\s@<>",;]{1,64}@[^\s@]+\.[a-z]{2,24}$/i.test(el('email').value.trim()) ? ['email', 'Please check your email address.']
    : !has('link') && (ai || !has('maps')) ? ['link', ai ? 'Please add your website or social media profile.' : 'Please add your website, social media profile or Google Maps link.']
    : /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(el('link').value.trim()) ? ['link', 'That’s an email address. Please add your website or social media profile.'] : null;
  if (!bad) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const msg = form.querySelector('.cmsg')!; msg.textContent = bad[1]; msg.className = 'cmsg err';
  el(bad[0]).setAttribute('aria-invalid', 'true'); el(bad[0]).focus();
});
// Paying never waits for our own form. It is sent in the background, and the order on Whop holds the same details.
wire(form, () => { if (!buying()) part(done); }, undefined, buying);
form.addEventListener('submit', () => { if (buying()) checkout(); });
$('#fb-retry').addEventListener('click', () => { if (el('email').value) checkout(); else open(new Event('retry'), 'growth'); });
for (const d of [dlg, calc]) {
  d.addEventListener('click', (ev) => { if ((ev.target as HTMLElement).closest('[data-close]')) shut(d); });
  d.addEventListener('cancel', (ev) => { ev.preventDefault(); shut(d); });
}
if (location.hash === '#growth') open(new Event('link'), 'growth'); // from the example page
// Back from a bank or PayPal page
const back = new URLSearchParams(location.search);
if (back.has('paid')) {
  const st = back.get('status');
  const o = ordered(); if (o) for (const k of ['link', 'maps', 'name', 'email']) el(k).value = o[k] || ''; // ready for another try
  el('topic').value = 'growth';
  if (st === 'succeeded') paid(back.get('payment') || ''); else trouble(st === 'failed' || st === 'canceled');
  history.replaceState(null, '', location.pathname);
}
if (location.hash === '#price') calc.showModal();
