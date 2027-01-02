// What happened to a request: shared by /add-business/ and /update-business/. Asks the site every few seconds and shows one of:
// being made, live, "Which one is yours?", waiting for a person, or what to fix. The request's own link (?id=) always opens it again.
import { P } from '../lib/icons';

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const icon = (n: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20">${P[n]}</svg>`;
export const store = {
  get<T>(k: string): T | null { try { return JSON.parse(localStorage.getItem(k) || 'null') as T | null; } catch { return null; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, // false: private mode
  del(k: string) { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};
export const goTo = (el: HTMLElement) => { el.focus({ preventScroll: true }); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 16, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

type Option = { name: string; place: string; rating: number; reviews: number };
type State = { kind: 'scan' | 'listing'; status: 'new' | 'live' | 'rejected' | 'pick' | 'review'; stage: string; slug?: string; business?: string; note?: string; hold?: string; code?: string; tries: number; created: number; options?: Option[] };
/** The last request, kept in this browser so people can leave and come back. */
export type Saved = { id: string; kind: State['kind']; slug?: string; name?: string; t: number; done?: boolean };
const KEY = 'hp10-request', ID = /^[0-9a-f-]{36}$/;
export const lastRequest = () => { const s = store.get<Saved>(KEY); return s && ID.test(s.id) ? s : null; };

/** The email is typed once and remembered in this browser. */
export function rememberEmail(form: HTMLFormElement) {
  const f = form.elements.namedItem('email') as HTMLInputElement;
  try { f.value = localStorage.getItem('hp10-email') || ''; } catch { /* private mode */ }
  for (const ev of ['input', 'submit']) form.addEventListener(ev, () => { try { localStorage.setItem('hp10-email', f.value.trim()); } catch { /* private mode */ } });
}
export function wireCopy(root: HTMLElement) {
  root.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-copylink]'); if (!b) return;
    const f = b.parentElement!.querySelector('input')!, l = b.querySelector('span')!; f.select();
    (navigator.clipboard ? navigator.clipboard.writeText(f.value) : Promise.reject()).catch(() => { f.select(); if (!document.execCommand('copy')) throw 0; })
      .then(() => { l.textContent = 'Copied'; }, () => { l.textContent = 'Select and copy'; }).finally(() => setTimeout(() => { l.textContent = 'Copy'; }, 3000));
  });
}
const copyRow = (value: string, label: string) => `<span class="keep-row"><input readonly value="${esc(value)}" aria-label="${label}"><button type="button" class="btn" data-copylink>${icon('copy')}<span>Copy</span></button></span>`;

/** What is wrong, as a title. The server's note says what to do about it. */
const WRONG: Record<string, string> = { link: 'Let’s fix your link', address: 'Tell us where you work', phone: 'Add a phone number first', service: 'We don’t list this trade yet', closed: 'Google shows it as closed', area: 'We couldn’t add this one', blocked: 'We can’t list this business', rejected: 'We couldn’t confirm this listing' };
/** Going back to the form helps with these. */
const FORM = new Set(['link', 'address', 'phone', 'service', 'closed', 'retry', '']);

/** box: where it shows. again: start over (the button's words). edit: back to the filled-in form. */
export function progress(o: { box: HTMLElement; only(on: boolean): void; again: string; restart(): void; edit?(code: string): void; done?(s: State): void }) {
  const { box } = o, TITLE = document.title;
  let id = '', polls = 0, NOW: Saved | null = null, kept = false, timer = 0, shown = '';
  const contact = (topic: string) => `<a class="btn" href="/contact/?topic=${topic}&amp;business=${encodeURIComponent(NOW?.name || '')}#support">Contact us</a>`;
  const again = (cls = 'btn') => `<button type="button" class="${cls}" data-restart>${o.again}</button>`;
  const draw = (key: string, html: string, mood = '') => { if (shown === key) return false; shown = key; box.className = 'ocard own-status ' + mood; box.innerHTML = html; return true; };
  const card = (sign: string, h: string, p: string, more = '', acts = '') => `<span class="st-sign ${sign}" aria-hidden="true">${icon(sign === 'ok' ? 'check' : sign === 'wait' ? 'clock' : 'info')}</span><h2>${h}</h2><p>${p}</p>${more}${acts ? `<p class="acts">${acts}</p>` : ''}`;
  const comeBack = () => `<p class="st-note">${kept ? 'Come back to this page any time to see the result.' : 'Save this link to see the result later.'}</p>${copyRow(`${location.origin}${location.pathname}?id=${id}`, 'Link to this request')}`;

  function paint(s: State, first: boolean) {
    const scan = s.kind === 'scan', name = esc(NOW?.name || '');
    if (s.status === 'live') {
      const fresh = draw('live', card('ok', scan ? 'Your page is up to date' : 'Your page is live', scan ? esc(s.note) : `${name ? `<b>${name}</b> is` : 'Your business is'} on HomePros10. We keep it up to date from Google every week.`,
        scan || !s.slug ? '' : `<p class="st-note">Your page’s address:</p>${copyRow(`${location.origin}/pro/${s.slug}/`, 'Your page')}`, `${s.slug ? `<a class="call" href="/new/${esc(s.slug)}/">See my page</a>` : ''}${again()}`), 'good');
      if (fresh && !first) goTo(box);
    } else if (s.status === 'pick') {
      const list = (s.options || []).map((x, n) => `<li><button type="button" data-pick="${n}"><span><b>${esc(x.name)}</b><small>${esc([x.place, x.reviews ? `${x.rating} stars, ${x.reviews.toLocaleString('en-US')} review${x.reviews === 1 ? '' : 's'}` : 'No reviews yet'].filter(Boolean).join(' · '))}</small></span><span class="me">This one</span></button></li>`).join('');
      if (draw('pick', `<h2>Which one is yours?</h2><p>Your link fits more than one business.</p><ul class="pick">${list}</ul><p class="cmsg" role="status"></p><p class="acts"><button type="button" class="btn" data-edit="link">None of these</button></p>`) && !first) goTo(box);
    } else if (s.status === 'review') {
      if (draw('review', card('wait', 'Almost there', `We have ${name ? `<b>${name}</b>` : 'your business'}. Someone on our team takes a quick look before it goes live, usually within 1 business day. You don’t need to do anything.`, comeBack(), again())) && !first) goTo(box);
    } else if (s.status === 'rejected') {
      const code = s.code || '', form = !scan && !!o.edit && FORM.has(code), note = esc(s.note || 'We couldn’t find a business we can list for this link.');
      if (draw('rejected', card('fix', scan ? 'This update didn’t go through' : WRONG[code] || 'We couldn’t add this one', note + (scan ? ' It doesn’t count toward your weekly updates.' : form ? ' We kept everything you filled in.' : ''), '',
        `${form ? `<button type="button" class="call" data-edit="${esc(code)}">${code === 'link' ? 'Change my link' : 'Back to the form'}</button>` : again()}${contact(scan ? 'fix' : 'other')}`)) && !first) goTo(box);
    } else {
      const building = s.stage === 'building', late = s.hold === 'fail' || s.tries > 0, age = Date.now() / 1000 - s.created, slow = late || age > 20 * 60;
      const when = slow ? 'This one takes a little longer. It’s safely in line and we keep trying, so there’s no need to send it again.' : 'This usually takes about 5 minutes.';
      const steps = [['We have your request', 'ok'], [scan ? 'Getting your latest details' : 'Getting your details', building ? 'ok' : slow ? 'wait' : 'now'], [scan ? 'Updating your page' : 'Building your page', building ? 'now' : '']];
      draw(`new ${s.stage} ${slow} ${name}`, `<h2>${scan ? 'We’re updating' : 'We’re creating'} ${name ? `${scan ? '' : 'the page for '}${name}` : 'your page'}</h2><p>${when}</p><ol class="prog">${steps.map(([t, c]) => `<li class="${c}"><span>${t}</span></li>`).join('')}</ol><div class="w-go">${icon('check')}<div><b>You can close this page</b>${comeBack()}</div></div>`);
    }
  }
  async function step(first = false) {
    const mine = id;
    const later = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(() => { if (document.hidden) document.addEventListener('visibilitychange', () => { if (mine === id) step(); }, { once: true }); else if (mine === id) step(); }, ms); };
    const r = await fetch('/api/forms/listing?id=' + encodeURIComponent(id), { cache: 'no-store' }).catch(() => null);
    if (mine !== id) return;
    if (r?.status === 404) { if (lastRequest()?.id === id) store.del(KEY); draw('404', card('fix', 'We can’t find that request', 'We keep requests for 180 days. You can start again.', '', again('call'))); return; }
    if (!r?.ok) { if (first) draw('offline', card('wait', 'We couldn’t check right now', 'Your request is safe. This page tries again by itself.')); later(20000); return; }
    const s = (await r.json()) as State;
    if (mine !== id) return;
    NOW = { ...NOW!, kind: s.kind, slug: s.slug || NOW?.slug, name: s.business || NOW?.name, done: s.status !== 'new' }; kept = store.set(KEY, NOW);
    if (s.status !== 'new' && document.hidden) { document.title = (s.status === 'live' ? '✓ Ready: ' : 'Done: ') + TITLE; document.addEventListener('visibilitychange', () => { document.title = TITLE; }, { once: true }); }
    paint(s, first);
    if (s.status === 'live') o.done?.(s);
    // Quick at first, then less and less often. Someone who leaves it open all day costs next to nothing
    if (s.status === 'new') { polls++; later(polls < 50 ? 6000 : polls < 90 ? 20000 : 120000); } else if (s.status === 'review') later(600000);
  }
  box.addEventListener('click', async (ev) => {
    const t = ev.target as HTMLElement, edit = t.closest<HTMLElement>('[data-edit]'), pick = t.closest<HTMLButtonElement>('[data-pick]');
    if (t.closest('[data-restart]')) { stop(); o.restart(); return; }
    if (edit) { stop(); o.edit?.(edit.dataset.edit!); return; }
    if (!pick || pick.disabled) return;
    const all = box.querySelectorAll<HTMLButtonElement>('[data-pick]'), msg = box.querySelector<HTMLElement>('.cmsg')!;
    all.forEach((b) => { b.disabled = true; }); pick.querySelector('.me')!.textContent = 'One moment…';
    const r = await fetch('/api/forms/choose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, n: Number(pick.dataset.pick) }) }).catch(() => null);
    if (r?.ok) { NOW = { ...NOW!, name: pick.querySelector('b')!.textContent! }; polls = 0; step(); return; }
    all.forEach((b) => { b.disabled = false; }); pick.querySelector('.me')!.textContent = 'This one';
    msg.textContent = (await r?.json().catch(() => null))?.error || 'That didn’t go through. Please check your connection and try again.'; msg.className = 'cmsg err';
  });
  wireCopy(box);
  const stop = () => { id = ''; clearTimeout(timer); shown = ''; o.only(false); history.replaceState(null, '', location.pathname); };
  return {
    stop,
    async watch(next: string, about?: Partial<Saved>) {
      const s = lastRequest(); id = next; polls = 0; shown = ''; clearTimeout(timer);
      NOW = s?.id === next ? s : { id: next, kind: 'listing', t: Date.now(), ...about }; kept = store.set(KEY, NOW);
      history.replaceState(null, '', `${location.pathname}?id=${next}`);
      o.only(true); draw('start', '<h2>One moment…</h2>');
      await step(true); goTo(box);
    },
  };
}
