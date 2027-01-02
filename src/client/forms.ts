// The public forms (contact and free listing). Sends to functions/api/forms/*, protected by Cloudflare Turnstile.
// Turnstile loads only when someone starts using a form, so these pages stay as fast as the rest.
type Turnstile = { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id: string): void; getResponse(id: string): string | undefined };
const w = window as unknown as { turnstile?: Turnstile; hpTs?: () => void };
let script: Promise<Turnstile> | null = null;
const loadTurnstile = () => (script ??= new Promise((ok, no) => {
  w.hpTs = () => ok(w.turnstile!);
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=hpTs'; s.async = true;
  s.onerror = () => { script = null; s.remove(); no(new Error('load')); };
  document.head.append(s);
}));

export type Answer = { ok?: boolean; error?: string; field?: string; again?: boolean; id?: string; next?: number };
export function wire(form: HTMLFormElement, done: (a: Answer) => void, failed?: (a: Answer) => void, anyway?: () => boolean) {
  // anyway: when we can't send it (spam check or connection), returns true when the visitor already went on without it
  const box = form.querySelector<HTMLElement>('[data-ts]')!, msg = form.querySelector<HTMLElement>('.cmsg')!, btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const action = form.dataset.action!;
  let id = '', starting: Promise<void> | null = null, waiting: ((t: string) => void) | null = null;
  const say = (text: string, cls = '') => { msg.textContent = text; msg.className = 'cmsg ' + cls; };
  const start = () => (starting ??= loadTurnstile().then((t) => {
    id = t.render(box, { sitekey: box.dataset.ts, action, theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', size: 'flexible', appearance: 'interaction-only',
      callback: (tok: string) => { waiting?.(tok); waiting = null; } });
  }).catch((e) => { starting = null; throw e; }));
  form.addEventListener('focusin', () => { start().catch(() => {}); }, { once: true });
  // Fixing a field takes its error away
  form.addEventListener('input', (ev) => { const f = ev.target as HTMLElement; if (f.getAttribute('aria-invalid')) { f.removeAttribute('aria-invalid'); say(''); } });
  const token = async () => {
    await start();
    const have = w.turnstile!.getResponse(id);
    if (have) return have;
    return new Promise<string>((ok, no) => { waiting = ok; setTimeout(() => { if (waiting === ok) { waiting = null; no(new Error('slow')); } }, 30000); });
  };
  // data-must (package requests): sent even when the spam check can't load, tried again when the connection drops, and sent at once
  // when someone closes the page before we are done. The server saves repeats only once.
  const must = form.dataset.must !== undefined;
  const post = (tok: string) => fetch(form.getAttribute('action')!, { method: 'POST', keepalive: must, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), token: tok }) });
  let pending = false;
  if (must) addEventListener('pagehide', () => { if (pending) { pending = false; post('').catch(() => {}); } });
  const deliver = async () => {
    const tok = must ? await Promise.race([token().catch(() => ''), new Promise<string>((ok) => setTimeout(ok, 6000, ''))]) : await token();
    for (let n = 1; ; n++) {
      try { const r = await post(n === 1 ? tok : ''); if (!must || n === 4 || r.status < 500) return r; } catch (e) { if (!must || n === 4) throw e; }
      await new Promise((ok) => setTimeout(ok, n * 1500));
    }
  };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (btn.disabled) return;
    form.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
    const label = btn.innerHTML;
    btn.disabled = true; btn.textContent = form.dataset.busy || 'Sending…'; say(''); pending = true;
    const busy = btn.textContent;
    let a: Answer = {};
    try {
      const r = await deliver();
      a = await r.json().catch(() => ({ error: '' }));
      if (r.ok && a.ok) { say(''); done(a); return; }
      if (!a.field && anyway?.()) { say(''); return; }
      say(a.error || 'Sorry, that didn’t go through. Please try again in a minute.', 'err'); failed?.(a);
      const f = a.field ? (form.elements.namedItem(a.field) as HTMLElement | null) : null;
      if (f && (f as HTMLInputElement).type !== 'hidden') { f.setAttribute('aria-invalid', 'true'); f.focus(); }
    } catch (e) {
      if (anyway?.()) { say(''); return; }
      say((e as Error).message === 'load' ? 'The spam check couldn’t load. An ad blocker may be stopping it. Please allow challenges.cloudflare.com and try again.' : 'Sorry, that didn’t go through. Please check your connection and try again.', 'err');
    } finally {
      pending = false;
      if (btn.textContent === busy) { btn.disabled = false; btn.innerHTML = label; } // else the form was opened again meanwhile
      if (id) w.turnstile?.reset(id); // a check can be used only once
    }
  });
}

// ---------- contact ----------
const contact = document.querySelector<HTMLFormElement>('.cform[data-contact]');
if (contact) {
  const q = new URLSearchParams(location.search), el = (n: string) => contact.elements.namedItem(n) as HTMLInputElement;
  const biz = document.getElementById('c-biz-row')!, topics = [...contact.querySelectorAll<HTMLInputElement>('[name=topic]')];
  if (q.get('business')) el('business').value = q.get('business')!.slice(0, 120);
  if (q.get('page')?.startsWith(location.origin + '/')) el('page').value = q.get('page')!;
  const want = topics.find((t) => t.value === q.get('topic')); if (want) want.checked = true;
  const sync = () => {
    const t = topics.find((x) => x.checked)?.value || '', about = t === 'fix' || t === 'remove';
    biz.hidden = !about; el('business').required = about;
    contact.querySelectorAll<HTMLElement>('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== t; });
  };
  topics.forEach((t) => t.addEventListener('change', sync)); sync();
  if (want) document.getElementById('support')!.scrollIntoView();
  if (contact.dataset.action) wire(contact, () => { contact.hidden = true; const d = document.getElementById('c-done')!; d.hidden = false; d.focus(); });
}
export {};
