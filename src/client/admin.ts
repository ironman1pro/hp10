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
  queueMicrotask(() => drawPick()); // the pick list skips queued cities
  const running = RUNS.find((r) => r.status !== 'completed');
  const waiting = PLAN.filter((t) => t.status === 'pending');
  const failed = PLAN.filter((t) => t.status === 'failed');
  // The nightly run takes the first waiting city, so that's the one being scraped
  const cur = running && running.name.startsWith('Scrape plan') ? waiting[0] : null;
  $('now').hidden = !running;
  if (running) $('now-txt').innerHTML = `<b>${running.name.startsWith('Weekly') ? 'Weekly update running' : 'Scraping now' + (cur ? ': ' + esc(cur.city) + ', ' + esc(cur.state) : '')}</b> <span class="muted">· started ${esc(when(running.started))} · ${running.name.startsWith('Weekly') ? 'usually about 20 minutes' : 'usually 1–3 hours'}</span>`;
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
// ---------- weekly update: last run + "Run now" ----------
type Weekly = { status: string; conclusion: string | null; started: string; url: string } | null;
function drawWeekly(w: Weekly) {
  const btn = $<HTMLButtonElement>('wk-run'), running = !!w && w.status !== 'completed';
  const state = !w ? 'No run yet.' : running ? '<b>Running now</b> (about 20 minutes)'
    : w.conclusion === 'success' ? '✅ Done' : w.conclusion === 'cancelled' ? 'Stopped' : '❌ Failed';
  // Next scheduled run: Tuesday 08:41 UTC (see .github/workflows/check.yml). If today's run already happened, next week.
  const now = new Date(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 8, 41));
  next.setUTCDate(next.getUTCDate() + ((2 - next.getUTCDay() + 7) % 7));
  const ranToday = !!w && w.started.slice(0, 10) === now.toISOString().slice(0, 10) && now.getUTCDay() === 2;
  if (ranToday || (next < now && !(now.getUTCDay() === 2 && !ranToday))) next.setUTCDate(next.getUTCDate() + 7);
  const nextTxt = next < now ? 'today (any moment, GitHub sometimes starts late)' : next.toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
  $('wk-status').innerHTML = `Next run: <b>${esc(nextTxt)}</b><br>Last run: ${w ? esc(when(w.started)) + ' · ' : ''}${state}${w ? ` · <a href="${esc(w.url)}" target="_blank" rel="noopener">Log</a>` : ''}`;
  btn.disabled = running; btn.textContent = running ? 'Running…' : 'Run weekly update now'; delete btn.dataset.sure;
}
$('wk-run').addEventListener('click', (ev) => {
  const b = ev.currentTarget as HTMLButtonElement;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Start it'; setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Run weekly update now'; } }, 4000); return; }
  busy(b, async () => {
    try { const j = await api('update', {}); toast(j.message); return true; }
    catch (e) { toast((e as Error).message, false); delete b.dataset.sure; b.textContent = 'Run weekly update now'; return false; }
  }).then((ok) => { if (ok) drawWeekly({ status: 'queued', conclusion: null, started: new Date().toISOString(), url: 'https://github.com/ironman1pro/housepros10/actions/workflows/check.yml' }); });
});

Promise.allSettled([api('plan'), api('runs')]).then(([p, r]) => {
  if (r.status === 'fulfilled') { RUNS = r.value.runs || []; drawRuns(); drawWeekly(r.value.weekly || null); } else $('runs').innerHTML = `<li class="msg err">${esc(r.reason.message)}</li>`;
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
// ---------- scrape a new city: pick from a list, size worked out automatically ----------
const planForm = $<HTMLFormElement>('plan-add');
const IDEAS: { ideas: Record<string, [string, number][]>; big: number; live: string[] } = JSON.parse(planForm.dataset.ideas || '{}');
const stateSel = $<HTMLSelectElement>('pc-state'), pickSel = $<HTMLSelectElement>('pc-pick'), otherIn = $<HTMLInputElement>('pc-other');
const fmtPop = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.round(n / 1000) + 'K');
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const LIVE = new Set(IDEAS.live || []);
const queued = () => new Set(PLAN.filter((t) => t.status === 'pending' || t.status === 'failed').map((t) => `${t.state}|${norm(t.city)}`));
/** Why a city can't be added: already live or already waiting */
const taken = (st: string, name: string) => (LIVE.has(`${st}|${norm(name)}`) ? 'already live' : queued().has(`${st}|${norm(name)}`) ? 'already in the queue' : '');
const OTHER = '__other';
function drawPick() {
  const st = stateSel.value, keep = pickSel.value;
  const free = (IDEAS.ideas?.[st] || []).filter(([n]) => !taken(st, n));
  pickSel.innerHTML = '<option value="">Pick a city</option>' +
    free.map(([n, p]) => `<option value="${esc(n)}">${esc(n)} · ${fmtPop(p)} people</option>`).join('') +
    `<option value="${OTHER}">Another city…</option>`;
  if ([...pickSel.options].some((o) => o.value === keep)) pickSel.value = keep;
  syncCity();
}
/** The chosen city, its size (from the population) and whether it can be added */
function chosen() {
  const st = stateSel.value, other = pickSel.value === OTHER;
  const name = other ? otherIn.value.trim() : pickSel.value;
  const known = (IDEAS.ideas?.[st] || []).find(([n]) => norm(n) === norm(name));
  // Cities not on our list are under ~50K people, so they count as small
  const tier: 'big' | 'small' = known && known[1] >= IDEAS.big ? 'big' : 'small';
  return { st, name, known, tier, why: name ? taken(st, name) : '' };
}
function syncCity() {
  const other = pickSel.value === OTHER;
  $('pc-other-l').hidden = !other; otherIn.required = other;
  const c = chosen(), note = $('pc-note');
  note.className = 'pc-note' + (c.why ? ' warn' : '');
  note.innerHTML = !c.name ? 'Pick a city. Its size is worked out from the population.'
    : c.why ? `${esc(c.name)}, ${c.st} is ${c.why}.`
    : `<b>${c.tier === 'big' ? 'Big city' : 'Small city'}</b> · ${c.known ? 'about ' + fmtPop(c.known[1]) + ' people · ' : ''}lists go live once ${c.tier === 'big' ? '40' : '20'}+ businesses are compared.`;
  (planForm.querySelector('button[type=submit]') as HTMLButtonElement).disabled = !c.name || !!c.why;
}
stateSel.addEventListener('change', () => { pickSel.value = ''; otherIn.value = ''; drawPick(); });
pickSel.addEventListener('change', () => { syncCity(); if (pickSel.value === OTHER) otherIn.focus(); });
otherIn.addEventListener('input', syncCity);
drawPick();
planForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const c = chosen(); if (!c.name || c.why) return syncCity();
  busy(planForm.querySelector('button[type=submit]'), async () => {
    try {
      const j = await api('plan', { action: 'add', state: c.st, city: c.name, tier: c.tier });
      PLAN = j.plan; drawPlan(); toast(j.message); pickSel.value = ''; otherIn.value = ''; drawPick();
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
const isHand = (r: Row) => r[9] === 1 && r[0].startsWith('manual-'); // typed in by hand (not from a Google Maps link)
const isOff = (r: Row) => !!FIXES[r[0]]?.hide || (isHand(r) && !!MANUAL && !MANUAL.has(r[0]));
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
const handDlg = $<HTMLDialogElement>('add-hand'), handForm = $<HTMLFormElement>('add-hand-form');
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
for (const d of [editDlg, addDlg, handDlg]) d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });

async function saveFix(body: Record<string, unknown>, btn: HTMLButtonElement | null, done: string) {
  return busy(btn, async () => {
    try { FIXES = (await api('override', body)).overrides; draw(); toast(done); return true; }
    catch (e) { toast((e as Error).message, false); return false; }
  });
}
async function remove(id: string, btn: HTMLButtonElement | null) {
  const r = byId(id); if (!r) return;
  if (isHand(r)) {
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
// From a Google Maps link: a GitHub job looks it up and gives it a page (functions/api/admin/add.ts)
$('add-open').addEventListener('click', () => {
  const s = $<HTMLSelectElement>('f-svc').value;
  field(addForm, 'gservice').value = s;
  openDlg(addDlg);
});
addForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  busy(addForm.querySelector('button[type=submit]'), async () => {
    try {
      const j = await api('add', { link: field(addForm, 'link').value, service: field(addForm, 'gservice').value });
      toast(j.message); addForm.reset(); addDlg.close();
      api('runs').then((r) => { RUNS = r.runs || []; drawRuns(); }).catch(() => {});
    } catch (e) { toast((e as Error).message, false); }
  });
});
// By hand (no Google listing): typed-in details
$('add-hand-open').addEventListener('click', () => {
  addDlg.close();
  const c = $<HTMLSelectElement>('f-city').value, s = $<HTMLSelectElement>('f-svc').value;
  if (c) field(handForm, 'city').value = c;
  if (s) field(handForm, 'service').value = s;
  openDlg(handDlg);
});
handForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const v = (n: string) => field(handForm, n).value;
  const [st, city] = v('city').split('/');
  busy(handForm.querySelector('button[type=submit]'), async () => {
    try {
      const j = await api('manual', { action: 'add', name: v('name'), service: v('service'), st, city, phone: v('phone'), rating: v('rating'), reviews: v('reviews'),
        street: v('street'), zip: v('zip'), website: v('website'), mapsUrl: v('mapsUrl') });
      MANUAL = new Set((j.manual || []).map((x: { id: string }) => x.id)); toast(j.message); handForm.reset(); handDlg.close();
    } catch (e) { toast((e as Error).message, false); }
  });
});

showTab(location.hash.slice(1));
