// /for-business/: the price estimator, and the two request forms (they use the contact form's address, src/client/forms.ts).
import { wire } from './forms';
import { AI, estimate, usd } from '../lib/packages';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const n: Record<string, number> = { cities: AI.cities, services: AI.services };
const site = () => $<HTMLInputElement>('[name=fb-site]:checked').value;
const range = () => estimate(n.cities, n.services).map(usd).join(' – ');
function draw() {
  for (const o of document.querySelectorAll<HTMLOutputElement>('[data-n]')) o.textContent = String(n[o.dataset.n!]);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-step]')) { const k = b.dataset.for!, max = k === 'cities' ? AI.maxCities : AI.maxServices; b.setAttribute('aria-disabled', String(b.dataset.step === '1' ? n[k] >= max : n[k] <= 1)); }
  $('#fb-sum').textContent = range();
  $('#fb-setup').hidden = site() === 'Yes';
}
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => {
  if (b.getAttribute('aria-disabled') === 'true') return;
  n[b.dataset.for!] += Number(b.dataset.step); draw();
}));
document.querySelectorAll('[name=fb-site]').forEach((r) => r.addEventListener('change', draw));
draw();

function request(form: HTMLFormElement, message: () => string) {
  const el = (k: string) => form.elements.namedItem(k) as HTMLInputElement;
  form.addEventListener('submit', () => { el('message').value = message(); el('page').value = location.origin + location.pathname; });
  wire(form, () => { const d = form.parentElement!.querySelector<HTMLElement>('.fb-done')!; form.hidden = true; d.hidden = false; d.focus(); });
}
request($('#fb-ai'), () => `Free AI check. Estimate shown: ${range()} a month. Cities: ${n.cities}. Services: ${n.services}. Website: ${site()}.`);
request($('#fb-gr'), () => 'Wants the Growth package (two pages). No payment made yet: send the questions and a payment link.');

const dlg = $<HTMLDialogElement>('#fb-dlg');
$('#fb-growth').addEventListener('click', (ev) => { ev.preventDefault(); dlg.showModal(); });
dlg.addEventListener('click', (ev) => { if (ev.target === dlg || (ev.target as HTMLElement).closest('[data-close]')) dlg.close(); });
