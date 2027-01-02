// /for-business/: the price calculator, and one "Get started" form for both paid packages (sent like a contact message, src/client/forms.ts).
import { wire } from './forms';
import { AI, GROWTH_PRICE, estimate, usd } from '../lib/packages';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const n: Record<string, number> = { cities: AI.cities, services: AI.services };
const site = () => $<HTMLInputElement>('[name=fb-site]:checked').value;
const range = () => estimate(n.cities, n.services).map(usd).join(' – ');
const many = (k: number, one: string, more: string) => `${k} ${k === 1 ? one : more}`;
const picked = () => `${many(n.cities, 'city', 'cities')} and ${many(n.services, 'service', 'services')}`;
function draw() {
  for (const o of document.querySelectorAll<HTMLOutputElement>('[data-n]')) o.textContent = String(n[o.dataset.n!]);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-step]')) { const k = b.dataset.for!, max = k === 'cities' ? AI.maxCities : AI.maxServices; b.setAttribute('aria-disabled', String(b.dataset.step === '1' ? n[k] >= max : n[k] <= 1)); }
  $('#fb-sum').textContent = range();
  $('#fb-pick').textContent = picked();
  $('#fb-web').textContent = site() === 'Yes' ? 'Work on your current website' : 'Website work quoted separately, one time';
}
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => {
  if (b.getAttribute('aria-disabled') === 'true') return;
  n[b.dataset.for!] += Number(b.dataset.step); draw();
}));
document.querySelectorAll('[name=fb-site]').forEach((r) => r.addEventListener('change', draw));
draw();

const dlg = $<HTMLDialogElement>('#fb-dlg'), form = $<HTMLFormElement>('#fb-form'), done = $('#fb-done');
const el = (k: string) => form.elements.namedItem(k) as HTMLInputElement;
let message = '';
function open(ev: Event, topic: 'ai' | 'growth') {
  ev.preventDefault();
  const ai = topic === 'ai';
  el('topic').value = topic;
  $('#fb-on').textContent = ai ? 'AI visibility' : 'Growth';
  $('#fb-op').textContent = ai ? `${range()} a month` : `${usd(GROWTH_PRICE)} one time`;
  $('#fb-od').textContent = ai ? picked() : 'An AI-optimized page, ready within 48 hours after we have your details and payment';
  message = ai ? `Wants to get started with AI visibility. Estimate shown: ${range()} a month. Cities: ${n.cities}. Services: ${n.services}. Website: ${site()}.`
    : 'Wants the Growth page. Not paid yet: ask for the business details and send a payment link. Promised: ready within 48 hours after that.';
  form.hidden = false; done.hidden = true;
  dlg.showModal();
}
$('#fb-start').addEventListener('click', (ev) => open(ev, 'ai'));
$('#fb-growth').addEventListener('click', (ev) => open(ev, 'growth'));
form.addEventListener('submit', () => { el('message').value = message; el('page').value = location.origin + location.pathname; });
wire(form, () => { form.hidden = true; done.hidden = false; done.focus(); });
dlg.addEventListener('click', (ev) => { if (ev.target === dlg || (ev.target as HTMLElement).closest('[data-close]')) dlg.close(); });
