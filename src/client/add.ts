// /add-business/: one short form, then its progress on the same page (src/client/progress.ts).
import { wire } from './forms';
import { MAPS, cleanLink } from '../lib/maps-link';
import { wireServePick, wireServeChoice } from './serve-pick';
import { progress, lastRequest, rememberEmail, store, esc } from './progress';

const $ = (id: string) => document.getElementById(id)!;
const q = new URLSearchParams(location.search), home = $('a-home'), form = $('a-form') as HTMLFormElement | null;
const go = (html = '') => { document.documentElement.classList.remove('own-go'); return html; };
const only = (on: boolean) => { go(); $('a-status').hidden = !on; home.hidden = on; if (!on) { back(); window.scrollTo({ top: 0 }); } };

/** What was filled in stays in this browser until the business is live, so nobody types anything twice. */
const DRAFT = 'hp10-add';
type Draft = { link?: string; area?: string; serves?: string; service?: string };
const P = progress({ box: $('a-status'), only, again: 'Add another business', restart: () => { clear(); field('link').focus({ preventScroll: true }); }, edit: (code) => {
  const f = code === 'address' ? $('a-serve').querySelector<HTMLInputElement>('[data-serve-q]')! : field('link');
  if (code === 'address') choose('on');
  if (code === 'link') { f.setAttribute('aria-invalid', 'true'); (f as HTMLInputElement).select(); }
  f.focus();
}, done: () => store.del(DRAFT) });

const field = (n: string) => form!.elements.namedItem(n) as HTMLInputElement;
const choose = (v: string) => { const r = form!.querySelector<HTMLInputElement>(`input[name=serviceArea][value="${v}"]`)!; r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); };
let clear = () => {};
/** A way back to the last request */
function back() {
  const s = lastRequest(), box = $('a-last'); box.hidden = !s || s.kind !== 'listing' || !!s.done; if (box.hidden) return;
  box.innerHTML = `<a href="?id=${s!.id}"><i class="spin" aria-hidden="true"></i><span>${s!.name ? `<b>${esc(s!.name)}</b>` : 'Your business'} is being added. See progress</span></a>`;
}

if (form) {
  const pick = wireServePick($('a-serve')), sync = wireServeChoice(form, $('a-serve')), link = field('link'), tip = $('a-tip'), TIP = tip.innerHTML;
  const say = (text: string, cls = '') => { tip.className = 'own-tip ' + cls; if (text) tip.textContent = text; else tip.innerHTML = TIP; };
  const good = () => MAPS.test(cleanLink(link.value));
  // The link is checked the moment it is pasted, not after sending
  const look = (left = false) => {
    const t = link.value.trim();
    link.removeAttribute('aria-invalid');
    if (!t) say(''); else if (good()) { say('Got it. That’s a Google Maps link.', 'ok'); } else if (left || t.length > 12) { say('That isn’t a Google Maps link. In Google Maps, open your business, tap Share, then Copy link.', 'bad'); if (left) link.setAttribute('aria-invalid', 'true'); } else say('');
  };
  link.addEventListener('input', () => look());
  link.addEventListener('blur', () => { if (good()) link.value = cleanLink(link.value); look(true); });
  // Phones: one tap to paste
  const paste = $('a-paste');
  if (typeof navigator.clipboard?.readText === 'function' && matchMedia('(pointer:coarse)').matches) paste.hidden = false;
  paste.addEventListener('click', async () => { try { link.value = cleanLink(await navigator.clipboard.readText()); look(true); } catch { link.focus(); } });

  rememberEmail(form);
  const d = store.get<Draft>(DRAFT);
  const fill = (x: Draft) => { link.value = x.link || ''; field('service').value = x.service || ''; choose(x.area ?? 'on'); let a = { cities: [], states: [] }; try { a = { ...a, ...JSON.parse(x.serves || '{}') }; } catch { /* start empty */ } pick.set(a); look(); };
  if (d) fill(d);
  clear = () => { store.del(DRAFT); fill({}); };
  const keep = () => store.set(DRAFT, { link: link.value, service: field('service').value, serves: field('serves').value, area: form.querySelector<HTMLInputElement>('input[name=serviceArea]:checked')?.value } satisfies Draft);
  form.addEventListener('input', keep); form.addEventListener('change', keep);

  // Everything that can be checked here is checked before sending. First in line, so nothing goes out until it's right
  let checked = false;
  form.addEventListener('submit', async (ev) => {
    if (checked) { checked = false; return; }
    ev.preventDefault(); ev.stopImmediatePropagation();
    link.value = cleanLink(link.value); look(true);
    if (!link.value) { say('Paste your Google Maps link here.', 'bad'); link.setAttribute('aria-invalid', 'true'); }
    if (!good()) { link.focus(); return; }
    if (!$('a-serve').hidden && !(await pick.settle())) return;
    keep();
    // After this event is over: browsers ignore a form that is sent again while it is being sent
    setTimeout(() => { checked = true; form.requestSubmit(); });
  }, { capture: true });
  wire(form, (a) => { if (a.id) P.watch(a.id, { kind: 'listing' }); }, (a) => { if (a.field === 'serves') pick.settle(); });
  sync();
}

// Old links to /free-listing/ arrive here: ?b=<page> belongs to the update page
if (q.get('b')) location.replace(`/update-business/?b=${encodeURIComponent(q.get('b')!)}`);
else if (q.get('id')) P.watch(q.get('id')!); else { go(); back(); }
