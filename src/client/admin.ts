// Admin page script. Two tabs: Cities and Businesses. Talks to /api/admin/* (Cloudflare Pages Functions, password login).
// Kept light: opening the page makes 2 small requests (plan, runs); the Businesses tab adds 2 more (changes, hand-added).
// The business table itself is a static file built with the site.
import { SERVICES } from '../data/services';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const SVC: Record<string, string> = Object.fromEntries(SERVICES.map((s) => [s.slug, s.title]));

async function api(path: string, body?: unknown) {
  const r = await fetch('/api/admin/' + path, body === undefined ? { credentials: 'same-origin' } : {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({ error: `Unexpected response (${r.status})` }));
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  return j;
}
let toastT = 0;
function toast(text: string, ok = true) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast' + (ok ? '' : ' err'); t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t); clearTimeout(toastT); toastT = window.setTimeout(() => t.remove(), 4500);
}
const field = (f: HTMLFormElement, n: string) => f.elements.namedItem(n) as HTMLInputElement;
async function busy<T>(btn: HTMLButtonElement | null, fn: () => Promise<T>) {
  if (btn) btn.disabled = true;
  try { return await fn(); } finally { if (btn) btn.disabled = false; }
}

// ---------- tabs ----------
const TABS: Record<string, [string, string]> = { cities: ['t-cities', 'p-cities'], businesses: ['t-biz', 'p-biz'] };
function showTab(name: string) {
  if (!TABS[name]) name = 'cities';
  for (const [k, [t, p]] of Object.entries(TABS)) { $(t).setAttribute('aria-selected', String(k === name)); $(p).hidden = k !== name; }
  if (name === 'businesses') loadBiz();
  history.replaceState(null, '', '#' + name);
}
$('t-cities').addEventListener('click', () => showTab('cities'));
$('t-biz').addEventListener('click', () => showTab('businesses'));

// ================= Cities =================
type Task = { id: string; state: string; city: string; status: string; note?: string };
type Run = { name: string; status: string; conclusion: string | null; started: string; url: string; title: string; quick: boolean };
let PLAN: Task[] = [], RUNS: Run[] = [];
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' CT';
const dayLabel = (i: number) => {
  if (i === 0) return 'Tonight';
  if (i === 1) return 'Tomorrow night';
  return new Date(Date.now() + i * 864e5).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' });
};
function drawPlan() {
  queueMicrotask(() => { drawIdeas(); syncCity(); }); // suggestions skip queued cities
  const running = RUNS.find((r) => r.status !== 'completed');
  const waiting = PLAN.filter((t) => t.status === 'pending');
  const failed = PLAN.filter((t) => t.status === 'failed');
  // The nightly run takes the first waiting city, so that's the one being scraped
  const cur = running && running.name.startsWith('Scrape plan') ? waiting[0] : null;
  $('now').hidden = !running;
  if (running) $('now-txt').innerHTML = `<b>Scraping now${cur ? ': ' + esc(cur.city) + ', ' + esc(cur.state) : ''}</b> <span class="muted">· started ${esc(when(running.started))} · usually 1–3 hours</span>`;
  const next = cur ? waiting.slice(1) : waiting;
  $('plan').innerHTML = (next.map((t, i) =>
    `<li><span><b>${esc(t.city)}, ${esc(t.state)}</b><small>${dayLabel(cur ? i + 1 : i)}</small></span><span class="acts">` +
    (i > 0 ? `<button type="button" class="mini-btn" data-plan="up" data-id="${t.id}" aria-label="Move ${esc(t.city)} up">↑</button>` : '') +
    `<button type="button" class="mini-btn" data-plan="remove" data-id="${t.id}">Remove</button></span></li>`).join('') +
    failed.map((t) => `<li><span><b>${esc(t.city)}, ${esc(t.state)}</b><small class="danger">Failed${t.note ? ': ' + esc(t.note) : ''}</small></span><span class="acts">` +
      `<button type="button" class="mini-btn" data-plan="retry" data-id="${t.id}">Retry</button><button type="button" class="mini-btn" data-plan="remove" data-id="${t.id}">Remove</button></span></li>`).join(''))
    || `<li class="muted">${cur ? 'Nothing else waiting.' : 'Nothing waiting. Add a city above.'}</li>`;
}
function drawRuns() {
  const list = RUNS.filter((r) => !r.quick).slice(0, 5);
  $('runs').innerHTML = list.length ? list.map((r) => {
    const pill = r.status !== 'completed' ? '<span class="tag run">Running</span>' : r.conclusion === 'success' ? '<span class="tag good">Done</span>'
      : r.conclusion === 'cancelled' ? '<span class="tag">Stopped</span>' : '<span class="tag bad">Failed</span>';
    return `<li><span><b>${esc(r.name.replace(/ \(.*\)$/, ''))}</b><small>${esc(when(r.started))}</small></span><span class="acts">${pill}<a class="mini-btn" href="${esc(r.url)}" target="_blank" rel="noopener">Log</a></span></li>`;
  }).join('') : '<li class="muted">No scrapes yet.</li>';
}
Promise.allSettled([api('plan'), api('runs')]).then(([p, r]) => {
  if (r.status === 'fulfilled') { RUNS = r.value.runs || []; drawRuns(); } else $('runs').innerHTML = `<li class="msg err">${esc(r.reason.message)}</li>`;
  if (p.status === 'fulfilled') { PLAN = p.value.plan || []; drawPlan(); } else $('plan').innerHTML = `<li class="msg err">${esc(p.reason.message)}</li>`;
});
$('plan').addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest('button[data-plan]') as HTMLButtonElement | null; if (!b) return;
  const action = b.dataset.plan!;
  if (action === 'remove' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
  busy(b, async () => {
    try { PLAN = (await api('plan', { action, id: b.dataset.id })).plan; drawPlan(); toast(action === 'remove' ? 'Removed.' : action === 'retry' ? 'It will run on an upcoming night.' : 'Moved up.'); }
    catch (e) { toast((e as Error).message, false); }
  });
});
// ---------- scrape a new city: suggestions, auto size, duplicate check ----------
const planForm = $<HTMLFormElement>('plan-add');
const IDEAS: { ideas: Record<string, [string, number][]>; big: number; live: string[] } = JSON.parse(planForm.dataset.ideas || '{}');
const cityIn = $<HTMLInputElement>('pc-city'), comboList = $('pc-list'), stateSel = field(planForm, 'state') as unknown as HTMLSelectElement;
const fmtPop = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.round(n / 1000) + 'K');
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const LIVE = new Set(IDEAS.live || []);
const queued = () => new Set(PLAN.filter((t) => t.status === 'pending' || t.status === 'failed').map((t) => `${t.state}|${norm(t.city)}`));
/** Why a city can't be added: already live or already waiting */
const taken = (st: string, name: string) => LIVE.has(`${st}|${norm(name)}`) ? 'Already live' : queued().has(`${st}|${norm(name)}`) ? 'Already in the queue' : '';
const ideasFor = (st: string) => (IDEAS.ideas?.[st] || []).filter(([n]) => !taken(st, n));
function setTier(t: 'big' | 'small') { (planForm.querySelector(`input[name=tier][value=${t}]`) as HTMLInputElement).checked = true; }
function syncCity() {
  const st = stateSel.value, name = cityIn.value, why = name.trim() ? taken(st, name) : '';
  const known = (IDEAS.ideas?.[st] || []).find(([n]) => norm(n) === norm(name));
  if (known) setTier(known[1] >= IDEAS.big ? 'big' : 'small');
  const note = $('pc-note');
  note.className = 'pc-note' + (why ? ' warn' : '');
  note.textContent = why ? `${name.trim()}, ${st}: ${why.toLowerCase()}.`
    : known ? `${known[0]} has about ${fmtPop(known[1])} people, so it's a ${known[1] >= IDEAS.big ? 'big' : 'small'} city (lists go live with ${known[1] >= IDEAS.big ? '40' : '20'}+ businesses compared).`
    : 'Big cities need 40+ businesses per list to go live, small ones 20+. Picked automatically for suggested cities; change it if you like.';
  (planForm.querySelector('button[type=submit]') as HTMLButtonElement).disabled = !!why;
}
function drawIdeas() {
  const st = stateSel.value, list = ideasFor(st).slice(0, 8);
  $('pc-ideas-l').textContent = list.length ? `Suggested in ${stateSel.selectedOptions[0].text}:` : '';
  $('pc-ideas').innerHTML = list.map(([n, p]) => `<button type="button" class="idea" data-idea="${esc(n)}">${esc(n)}<small>${fmtPop(p)}</small></button>`).join('');
}
let active = -1;
function drawCombo() {
  const st = stateSel.value, q = norm(cityIn.value);
  const all = (IDEAS.ideas?.[st] || []).filter(([n]) => !q || norm(n).includes(q)).slice(0, 8);
  active = -1;
  comboList.innerHTML = all.map(([n, p], i) => {
    const why = taken(st, n);
    return `<li role="option" id="pc-o${i}" data-pick="${esc(n)}"${why ? ' class="off" aria-disabled="true"' : ''} aria-selected="false"><span>${esc(n)}</span><small>${why || fmtPop(p) + ' · ' + (p >= IDEAS.big ? 'Big' : 'Small')}</small></li>`;
  }).join('');
  const show = all.length > 0 && document.activeElement === cityIn;
  comboList.hidden = !show; cityIn.setAttribute('aria-expanded', String(show));
}
function pick(name: string) {
  cityIn.value = name; comboList.hidden = true; cityIn.setAttribute('aria-expanded', 'false'); syncCity();
  (planForm.querySelector('button[type=submit]') as HTMLButtonElement).focus();
}
cityIn.addEventListener('focus', drawCombo);
cityIn.addEventListener('input', () => { drawCombo(); syncCity(); });
cityIn.addEventListener('blur', () => setTimeout(() => { comboList.hidden = true; cityIn.setAttribute('aria-expanded', 'false'); }, 150));
cityIn.addEventListener('keydown', (ev) => {
  const opts = [...comboList.querySelectorAll<HTMLElement>('li:not(.off)')]; if (comboList.hidden || !opts.length) return;
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    ev.preventDefault(); active = (active + (ev.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === active))); cityIn.setAttribute('aria-activedescendant', opts[active].id);
  } else if (ev.key === 'Enter' && active >= 0) { ev.preventDefault(); pick(opts[active].dataset.pick!); }
  else if (ev.key === 'Escape') { comboList.hidden = true; }
});
comboList.addEventListener('mousedown', (ev) => { const li = (ev.target as HTMLElement).closest('li[data-pick]:not(.off)') as HTMLElement | null; if (li) { ev.preventDefault(); pick(li.dataset.pick!); } });
$('pc-ideas').addEventListener('click', (ev) => { const b = (ev.target as HTMLElement).closest('[data-idea]') as HTMLElement | null; if (b) pick(b.dataset.idea!); });
stateSel.addEventListener('change', () => { cityIn.value = ''; drawIdeas(); syncCity(); });
drawIdeas();
planForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const name = cityIn.value.trim(); if (!name || taken(stateSel.value, name)) return syncCity();
  busy(planForm.querySelector('button[type=submit]'), async () => {
    try {
      const tier = (planForm.querySelector('input[name=tier]:checked') as HTMLInputElement).value;
      const j = await api('plan', { action: 'add', state: stateSel.value, city: name, tier });
      PLAN = j.plan; drawPlan(); toast(j.message); cityIn.value = ''; setTier('small'); drawIdeas(); syncCity();
    } catch (e) { toast((e as Error).message, false); }
  });
});

// ================= Businesses =================
// [id, name, service, "st/city", rating, reviews, phone, slug, ranks [[rank, title, key]], manual 0|1, city name]
type Row = [string, string, string, string, number, number, string, string, [number, string, string][], number, string];
type Fix = { hide?: boolean; noPhotos?: boolean; phone?: string; description?: string };
let BIZ: Row[] = [], FIXES: Record<string, Fix> = {}, MANUAL: Set<string> | null = null, loaded: Promise<void> | null = null, LIMIT = 50;
function loadBiz() {
  return (loaded ??= Promise.all([
    fetch('/admin/businesses.json').then((r) => r.json()),
    api('override').then((j) => j.overrides || {}).catch(() => ({})),
    api('manual').then((j) => new Set<string>((j.manual || []).map((x: { id: string }) => x.id))).catch(() => null),
  ]).then(([rows, fixes, manual]) => {
    BIZ = (rows as Row[]).sort((a, b) => a[10].localeCompare(b[10]) || a[2].localeCompare(b[2]) || ((a[8][0]?.[0] ?? 99) - (b[8][0]?.[0] ?? 99)) || a[1].localeCompare(b[1]));
    FIXES = fixes; MANUAL = manual; draw(true);
  }).catch(() => { $('count').textContent = 'Could not load the businesses. Reload the page.'; }));
}
// Removed = hidden by you, or added by hand and then removed (since the last build)
const isOff = (r: Row) => !!FIXES[r[0]]?.hide || (r[9] === 1 && !!MANUAL && !MANUAL.has(r[0]));
function filtered() {
  const q = $<HTMLInputElement>('q').value.trim().toLowerCase(), digits = q.replace(/\D/g, '');
  const city = $<HTMLSelectElement>('f-city').value, svc = $<HTMLSelectElement>('f-svc').value, show = $<HTMLSelectElement>('f-show').value;
  return BIZ.filter((r) => {
    if (city && r[3] !== city) return false;
    if (svc && r[2] !== svc) return false;
    const off = isOff(r);
    if (show === 'removed' ? !off : show === 'changed' ? !FIXES[r[0]] || off : show === 'manual' ? !r[9] : off) return false;
    return !q || r[1].toLowerCase().includes(q) || (digits.length >= 4 && r[6].replace(/\D/g, '').includes(digits));
  });
}
function rowHtml(r: Row) {
  const f = FIXES[r[0]], off = isOff(r);
  const rank = r[8][0] ? `<span class="tag">#${r[8][0][0]} ${esc(r[8][0][1])}</span>${r[8].length > 1 ? `<span class="muted">+${r[8].length - 1} more</span>` : ''}` : '<span class="muted">Not on a list yet</span>';
  const tags = (off ? '<span class="tag bad">Removed</span>' : '') + (f && !off ? '<span class="tag run">Changed</span>' : '') + (r[9] ? '<span class="tag">Added by hand</span>' : '');
  const name = r[7] && !off ? `<a href="/pro/${esc(r[7])}/" target="_blank">${esc(r[1])}</a>` : esc(r[1]);
  return `<li class="biz${off ? ' off' : ''}"><span><b>${name}</b><small>${esc(SVC[r[2]] || r[2])} · ${esc(r[10])} · ${r[4].toFixed(1)}★ ${r[5].toLocaleString('en-US')} reviews · <span style="white-space:nowrap">${esc(f?.phone || r[6])}</span></small>` +
    `<span class="where">${tags}${rank}</span></span><span class="acts">` +
    (off ? `<button type="button" class="mini-btn" data-restore="${esc(r[0])}">Restore</button>`
      : `<button type="button" class="mini-btn" data-edit="${esc(r[0])}">Edit</button><button type="button" class="mini-btn danger" data-del="${esc(r[0])}">Remove</button>`) + '</span></li>';
}
function draw(reset = false) {
  if (reset) LIMIT = 50;
  const rows = filtered();
  $('count').textContent = `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'business' : 'businesses'}`;
  $('biz').innerHTML = rows.length ? rows.slice(0, LIMIT).map(rowHtml).join('') : '<li class="empty">No businesses match.</li>';
  $('more').hidden = rows.length <= LIMIT;
}
let qT = 0;
$('q').addEventListener('input', () => { clearTimeout(qT); qT = window.setTimeout(() => draw(true), 150); });
['f-city', 'f-svc', 'f-show'].forEach((id) => $(id).addEventListener('change', () => draw(true)));
$('more').addEventListener('click', () => { LIMIT += 100; draw(); });
const byId = (id: string) => BIZ.find((r) => r[0] === id);

// ---------- edit / remove / restore ----------
const editDlg = $<HTMLDialogElement>('edit'), editForm = $<HTMLFormElement>('edit-form');
const addDlg = $<HTMLDialogElement>('add'), addForm = $<HTMLFormElement>('add-form');
const openDlg = (d: HTMLDialogElement) => { try { d.showModal(); } catch { d.setAttribute('open', ''); } };
document.addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement;
  let el: HTMLElement | null;
  if (t.closest('[data-close]')) { (t.closest('dialog') as HTMLDialogElement | null)?.close(); return; }
  if ((el = t.closest('[data-city]'))) {
    $<HTMLSelectElement>('f-city').value = el.dataset.city!; showTab('businesses'); draw(true); window.scrollTo({ top: 0 }); return;
  }
  if ((el = t.closest('[data-edit]'))) {
    const r = byId(el.dataset.edit!); if (!r) return; const f = FIXES[r[0]] || {};
    $('e-name').textContent = r[1];
    $('e-sub').textContent = `${SVC[r[2]] || r[2]} · ${r[10]}`;
    field(editForm, 'id').value = r[0]; field(editForm, 'phone').value = f.phone || '';
    (editForm.elements.namedItem('description') as HTMLTextAreaElement).value = f.description || '';
    field(editForm, 'noPhotos').checked = !!f.noPhotos;
    $('e-undo').hidden = !FIXES[r[0]]; $('e-del').textContent = 'Remove from site'; delete $('e-del').dataset.sure;
    openDlg(editDlg);
  } else if ((el = t.closest('[data-del]'))) {
    const b = el as HTMLButtonElement;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sure; b.textContent = 'Remove'; } }, 4000); return; }
    remove(b.dataset.del!, b);
  } else if ((el = t.closest('[data-restore]'))) restore(el.dataset.restore!, el as HTMLButtonElement);
});
// Tap outside a dialog closes it
for (const d of [editDlg, addDlg]) d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });

async function saveFix(body: Record<string, unknown>, btn: HTMLButtonElement | null, done: string) {
  return busy(btn, async () => {
    try { FIXES = (await api('override', body)).overrides; draw(); toast(done); return true; }
    catch (e) { toast((e as Error).message, false); return false; }
  });
}
async function remove(id: string, btn: HTMLButtonElement | null) {
  const r = byId(id); if (!r) return;
  if (r[9]) {
    return busy(btn, async () => {
      try { MANUAL = new Set(((await api('manual', { action: 'remove', id })).manual || []).map((x: { id: string }) => x.id)); draw(); toast(`Removed ${r[1]}. Live in a few minutes.`); }
      catch (e) { toast((e as Error).message, false); }
    });
  }
  // Keeps any other changes, just adds "hide"
  return saveFix({ ...(FIXES[id] || {}), id, hide: true }, btn, `Removed ${r[1]}. The next business moves up in a few minutes.`);
}
function restore(id: string, btn: HTMLButtonElement) {
  const r = byId(id); if (!r) return;
  if (r[9] && !FIXES[id]?.hide) { toast('To bring this one back, add it again with + Add business.', false); return; }
  const { hide: _hide, ...rest } = FIXES[id] || {};
  saveFix({ ...rest, id }, btn, `Restored ${r[1]}. Back on the site in a few minutes.`);
}
editForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const id = field(editForm, 'id').value;
  const ok = await saveFix({ id, hide: !!FIXES[id]?.hide, noPhotos: field(editForm, 'noPhotos').checked, phone: field(editForm, 'phone').value,
    description: (editForm.elements.namedItem('description') as HTMLTextAreaElement).value }, editForm.querySelector('button[type=submit]'), 'Saved. Live in a few minutes.');
  if (ok) editDlg.close();
});
$('e-undo').addEventListener('click', async (ev) => {
  const ok = await saveFix({ id: field(editForm, 'id').value, remove: true }, ev.currentTarget as HTMLButtonElement, 'Changes undone. Live in a few minutes.');
  if (ok) editDlg.close();
});
$('e-del').addEventListener('click', async (ev) => {
  const b = ev.currentTarget as HTMLButtonElement;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Remove'; return; }
  await remove(field(editForm, 'id').value, b); editDlg.close();
});

// ---------- add a business ----------
$('add-open').addEventListener('click', () => {
  const c = $<HTMLSelectElement>('f-city').value, s = $<HTMLSelectElement>('f-svc').value;
  if (c) field(addForm, 'city').value = c;
  if (s) field(addForm, 'service').value = s;
  openDlg(addDlg);
});
addForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const v = (n: string) => field(addForm, n).value;
  const [st, city] = v('city').split('/');
  busy(addForm.querySelector('button[type=submit]'), async () => {
    try {
      const j = await api('manual', { action: 'add', name: v('name'), service: v('service'), st, city, phone: v('phone'), rating: v('rating'), reviews: v('reviews'),
        street: v('street'), zip: v('zip'), website: v('website'), mapsUrl: v('mapsUrl') });
      MANUAL = new Set((j.manual || []).map((x: { id: string }) => x.id)); toast(j.message); addForm.reset(); addDlg.close();
    } catch (e) { toast((e as Error).message, false); }
  });
});

showTab(location.hash.slice(1));
