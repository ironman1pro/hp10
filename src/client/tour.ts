// The guided tour on the Premium listing example page: short pop-ups that say what each part of the page does for a business.
// A small card offers it once. After that, a button at the bottom starts it again. Everything here is added by script, so the page's own text stays as it is.
import { GROWTH_PRICE, usd } from '../lib/packages';

const steps: [string, string, string][] = [
  ['.xt h1', 'Words people search for', '“Plumber in Austin” is what homeowners type. It’s in your main headline, right next to your name.'],
  ['.xt .lead', 'A clear answer for AI', 'Who you are, what you do and where, in two sentences. AI tools can read it and repeat it.'],
  ['#drain-cleaning > div', 'Keywords for each service', 'Every service gets its own headline, bold keywords and useful links, so Google and AI know what you do.'],
  ['.revs', 'Reasons to trust you', 'What your customers say most in their reviews, summed up. People and AI both look for this.'],
  ['.map > svg', 'Every city you serve', 'Your cities are on a map and in the text, so you can come up in more places than your own.'],
  ['#faq .faq', 'Questions customers ask', 'Real questions with short answers. This is how people talk to ChatGPT.'],
  ['.ex-why details', 'Code made for AI', 'Customers don’t see this part. It tells Google and AI exactly who you are, in their own language.'],
];
const KEEP = 'hp-tour', calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 760px)');
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const add = (cls: string) => { const d = document.createElement('div'); d.className = cls; d.hidden = true; document.body.append(d); return d; };
const light = add('tour-light'), card = add('tour-card');
card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'tour-h');
const again = document.createElement('button');
again.type = 'button'; again.className = 'tour-again'; again.textContent = 'Take the tour'; again.hidden = true; document.body.append(again);
let n = -1; // the step on screen; -1 = none

function show(inside: string, focus = true) {
  card.innerHTML = `<button type="button" class="tour-x" data-to="end" aria-label="Close the tour">${X}</button>${inside}`;
  card.hidden = false; again.hidden = true;
  card.classList.remove('tour-in'); void card.offsetWidth; card.classList.add('tour-in');
  if (focus) card.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
}
/** Lights up the part and puts the card under it. When there's no room (phones, tall parts), the card stays at the bottom of the screen. */
function place() {
  if (n < 0 || n >= steps.length) return;
  const r = document.querySelector(steps[n][0])!.getBoundingClientRect(), pad = wide.matches ? 16 : 8;
  const left = Math.max(4, r.left - pad), right = Math.min(document.documentElement.clientWidth - 4, r.right + pad);
  Object.assign(light.style, { left: left + scrollX + 'px', top: r.top + scrollY - pad + 'px', width: right - left + 'px', height: r.height + pad * 2 + 'px' });
  const under = wide.matches && r.height + card.offsetHeight + 190 < innerHeight;
  card.classList.toggle('tour-under', under);
  card.style.left = under ? left + scrollX + 'px' : ''; card.style.top = under ? r.bottom + scrollY + pad + 18 + 'px' : '';
}
function go(to: number) {
  n = to;
  if (n >= steps.length) {
    light.hidden = true; card.classList.remove('tour-under'); card.style.left = card.style.top = '';
    show(`<h2 id="tour-h" tabindex="-1">Want a page like this?</h2><p>An AEO expert makes it for your business. It’s ready within 48 hours.</p><div class="tour-go"><a class="call" href="/for-business/#growth">Get my page for ${usd(GROWTH_PRICE)}</a><button type="button" class="btn" data-to="end">Look around</button></div>`);
    keep(); return;
  }
  const [sel, title, text] = steps[n], part = document.querySelector<HTMLElement>(sel)!;
  if (part instanceof HTMLDetailsElement) part.open = false;
  light.hidden = false;
  show(`<p class="tour-n">${n + 1} of ${steps.length}</p><h2 id="tour-h" tabindex="-1">${title}</h2><p>${text}</p><div class="tour-go">${n ? '<button type="button" class="btn" data-to="back">Back</button>' : ''}<button type="button" class="call" data-to="next">Next</button></div>`);
  place();
  const r = part.getBoundingClientRect();
  scrollTo({ top: Math.max(0, r.top + scrollY - (wide.matches ? 130 : 100)), behavior: calm.matches ? 'auto' : 'smooth' });
}
const keep = () => { try { localStorage.setItem(KEEP, '1'); } catch { /* private window: it may be offered again */ } };
function end() { const had = card.contains(document.activeElement); n = -1; light.hidden = card.hidden = true; card.classList.remove('tour-under'); card.style.left = card.style.top = ''; again.hidden = false; keep(); if (had) again.focus({ preventScroll: true }); }
card.addEventListener('click', (ev) => {
  const to = (ev.target as HTMLElement).closest<HTMLElement>('[data-to]')?.dataset.to;
  if (to === 'next') go(n + 1); else if (to === 'back') go(n - 1); else if (to === 'end') end();
});
again.addEventListener('click', () => go(0));
addEventListener('keydown', (ev) => {
  if (card.hidden) return;
  if (ev.key === 'Escape') end();
  else if (n >= 0 && n < steps.length && ev.key === 'ArrowRight') go(n + 1);
  else if (n > 0 && n < steps.length && ev.key === 'ArrowLeft') go(n - 1);
});
addEventListener('resize', place);
addEventListener('load', place);
new ResizeObserver(place).observe(document.body); // photos that load late move the parts

let seen = false; try { seen = !!localStorage.getItem(KEEP); } catch { /* ask again */ }
if (seen) again.hidden = false;
else setTimeout(() => { if (n < 0 && card.hidden) show('<h2 id="tour-h" tabindex="-1">See what this page does for you</h2><p>A quick tour of the parts that help customers and AI find you.</p><div class="tour-go"><button type="button" class="call" data-to="next">Show me</button><button type="button" class="btn" data-to="end">Not now</button></div>', false); }, 1200);
