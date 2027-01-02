// /for-business/: the price calculator, and one "Get started" form for both paid packages (sent like a contact message, src/client/forms.ts).
import { wire } from './forms';
import { AI, GROWTH_PRICE, estimate, usd } from '../lib/packages';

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
function open(ev: Event, topic: 'ai' | 'growth') {
  ev.preventDefault();
  const ai = topic === 'ai';
  el('topic').value = topic;
  $('#fb-on').textContent = ai ? 'AI visibility' : 'Premium listing';
  $('#fb-op').textContent = ai ? `${price()} a month` : `${usd(GROWTH_PRICE)} one time`;
  $('#fb-od').textContent = ai ? picked() + (site() ? `, plus ${site().toLowerCase()} (quoted separately)` : '') : 'An AI-optimized page, ready within 48 hours after payment';
  message = ai ? `Wants to get started with AI visibility. Price shown: ${price()} a month. Cities: ${shown(val('cities'))}. Services: ${shown(val('services'))}. Website work: ${site() ? site() + ', needs a separate quote' : 'none'}.`
    : 'Wants the Premium listing. Not paid yet: send a payment link. Promised: ready within 48 hours after payment.';
  for (const f of form.querySelectorAll<HTMLElement>('[data-growth]')) f.hidden = ai;
  $('#fb-back').hidden = !ai;
  form.hidden = false; done.hidden = true;
  calc.close();
  dlg.showModal();
}
$('#fb-ai').addEventListener('click', (ev) => { ev.preventDefault(); calc.showModal(); });
$('#fb-back').addEventListener('click', () => { dlg.close(); calc.showModal(); });
$('#fb-start').addEventListener('click', (ev) => open(ev, 'ai'));
$('#fb-growth').addEventListener('click', (ev) => open(ev, 'growth'));
form.addEventListener('submit', () => { el('message').value = message; el('page').value = location.origin + location.pathname; });
wire(form, () => { form.hidden = true; done.hidden = false; done.focus(); });
for (const d of [dlg, calc]) d.addEventListener('click', (ev) => { if (ev.target === d || (ev.target as HTMLElement).closest('[data-close]')) d.close(); });
if (location.hash === '#growth') open(new Event('link'), 'growth'); // from the example page
if (location.hash === '#price') calc.showModal();
