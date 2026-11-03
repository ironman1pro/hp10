// Admin page script. Talks to /api/admin/* (Cloudflare Pages Functions, password login).
// Kept light: a page view makes 3 small requests (changes, hand-added, plan); the listings load from a static file.
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

async function api(path: string, body?: unknown) {
  const r = await fetch('/api/admin/' + path, body === undefined ? { credentials: 'same-origin' } : {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({ error: `Unexpected response (${r.status})` }));
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  return j;
}
function say(id: string, text: string, ok: boolean) { const el = $(id); el.textContent = text; el.className = 'msg ' + (ok ? 'ok' : 'err'); }
const val = (f: HTMLFormElement, n: string) => (f.elements.namedItem(n) as HTMLInputElement).value;
const chk = (f: HTMLFormElement, n: string) => (f.elements.namedItem(n) as HTMLInputElement).checked;

type Fix = { hide?: boolean; noPhotos?: boolean; phone?: string; description?: string };
let FIXES: Record<string, Fix> = {};

// ---------- listings ----------
type Item = [id: string, name: string, rating: number, reviews: number, phone: string, slug: string];
type CityLists = { id: string; name: string; lists: { key: string; title: string; kind: string; items: Item[] }[] };
let CITIES: CityLists[] = [];
const citySel = $<HTMLSelectElement>('ls-city'), listSel = $<HTMLSelectElement>('ls-list');
const curCity = () => CITIES.find((c) => c.id === citySel.value);
function drawLists() {
  const c = curCity(); if (!c) return;
  const kinds: Record<string, string> = { city: 'City lists', h24: '24-hour lists', spec: 'Specialty lists', hood: 'Neighborhood lists' };
  listSel.innerHTML = Object.entries(kinds).map(([k, label]) => {
    const ls = c.lists.filter((l) => l.kind === k);
    return ls.length ? `<optgroup label="${label}">${ls.map((l) => `<option value="${esc(l.key)}">${esc(l.title)}</option>`).join('')}</optgroup>` : '';
  }).join('');
  drawRows();
}
function drawRows() {
  const l = curCity()?.lists.find((x) => x.key === listSel.value); const ol = $('ls-rows');
  if (!l) { ol.innerHTML = ''; return; }
  ($('ls-open') as HTMLAnchorElement).href = '/' + l.key + '/';
  ol.innerHTML = l.items.map((b, i) => `<li><span class="n">${i + 1}</span><span><b>${esc(b[1])}</b><small>${b[2].toFixed(1)}★ · ${b[3].toLocaleString('en-US')} reviews · ${esc(b[4])}${FIXES[b[0]] ? ' · <b>changed</b>' : ''}</small></span>` +
    `<span class="acts"><a class="mini-btn" href="/pro/${esc(b[5])}/" target="_blank">View</a><button type="button" class="mini-btn" data-edit="${esc(b[0])}" data-name="${esc(b[1])}" data-sub="${esc(l.title)} · ${esc(b[4])}" data-slug="${esc(b[5])}">Edit</button></span></li>`).join('');
}
citySel.addEventListener('change', drawLists);
listSel.addEventListener('change', drawRows);
fetch('/admin/lists.json').then((r) => r.json()).then((j: CityLists[]) => { CITIES = j; drawLists(); })
  .catch(() => { $('ls-rows').innerHTML = '<li class="msg err">Could not load the lists.</li>'; });

// ---------- search any business ----------
type Row = [id: string, name: string, place: string, service: string, phone: string, slug: string];
let BIZ: Row[] | null = null;
const loadBiz = async (): Promise<Row[]> => (BIZ ??= (await fetch('/admin/businesses.json').then((r) => r.json())) as Row[]);
const q = $<HTMLInputElement>('biz-q'), res = $('biz-res');
q.addEventListener('focus', () => { loadBiz(); }, { once: true });
q.addEventListener('input', async () => {
  const s = q.value.trim().toLowerCase(), digits = s.replace(/\D/g, '');
  if (s.length < 2) { res.innerHTML = ''; return; }
  const rows = (await loadBiz()).filter((r) => (r[1] + ' ' + r[2]).toLowerCase().includes(s) || (digits.length >= 4 && r[4].replace(/\D/g, '').includes(digits))).slice(0, 30);
  res.innerHTML = rows.length ? rows.map((r) => `<li><button type="button" data-edit="${esc(r[0])}" data-name="${esc(r[1])}" data-sub="${esc(r[3])} · ${esc(r[2])} · ${esc(r[4])}" data-slug="${esc(r[5])}">${esc(r[1])}<small>${esc(r[3])} · ${esc(r[2])} · ${esc(r[4])}${r[5] ? '' : ' · not on a live list'}</small></button></li>`).join('') : '<li class="muted" style="padding:10px 4px">No match.</li>';
});

// ---------- edit a business ----------
const form = $<HTMLFormElement>('fix'), panel = $('fix-panel');
document.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest('[data-edit]') as HTMLElement | null; if (!b) return;
  const id = b.dataset.edit!, cur = FIXES[id] || {};
  $('fix-name').textContent = b.dataset.name || id;
  $('fix-sub').innerHTML = esc(b.dataset.sub || '') + (b.dataset.slug ? ` · <a href="/pro/${esc(b.dataset.slug)}/" target="_blank">View page</a>` : '');
  (form.elements.namedItem('id') as HTMLInputElement).value = id;
  (form.elements.namedItem('hide') as HTMLInputElement).checked = !!cur.hide;
  (form.elements.namedItem('noPhotos') as HTMLInputElement).checked = !!cur.noPhotos;
  (form.elements.namedItem('phone') as HTMLInputElement).value = cur.phone || '';
  (form.elements.namedItem('description') as HTMLTextAreaElement).value = cur.description || '';
  panel.hidden = false; $('fix-msg').textContent = '';
  panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
});
$('fix-close').addEventListener('click', () => { panel.hidden = true; });
async function saveFix(body: Record<string, unknown>) {
  const btns = form.querySelectorAll('button'); btns.forEach((b) => (b.disabled = true));
  try { const j = await api('override', body); FIXES = j.overrides; drawFixes(); drawRows(); say('fix-msg', j.message, true); }
  catch (e) { say('fix-msg', (e as Error).message, false); }
  finally { btns.forEach((b) => (b.disabled = false)); }
}
form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  saveFix({ id: val(form, 'id'), hide: chk(form, 'hide'), noPhotos: chk(form, 'noPhotos'), phone: val(form, 'phone'), description: (form.elements.namedItem('description') as HTMLTextAreaElement).value });
});
$('fix-clear').addEventListener('click', () => saveFix({ id: val(form, 'id'), remove: true }));

async function drawFixes() {
  const ul = $('fixes'), ids = Object.keys(FIXES);
  if (!ids.length) { ul.innerHTML = '<li class="muted">None yet.</li>'; return; }
  const rows = await loadBiz().catch(() => [] as Row[]);
  ul.innerHTML = ids.map((id) => {
    const r = rows.find((x) => x[0] === id), f = FIXES[id];
    const what = [f.hide ? 'removed' : '', f.noPhotos ? 'no photos' : '', f.phone ? 'phone ' + f.phone : '', f.description ? 'description' : ''].filter(Boolean).join(', ');
    return `<li><span><b>${esc(r ? r[1] : id)}</b> <span class="muted">${esc(r ? r[2] : '')}</span></span><span><span class="pill">${esc(what)}</span> <button class="mini-btn" type="button" data-edit="${esc(id)}" data-name="${esc(r ? r[1] : id)}" data-sub="${esc(r ? r[3] + ' · ' + r[2] : '')}" data-slug="${esc(r ? r[5] : '')}">Edit</button></span></li>`;
  }).join('');
}
api('override').then((j) => { FIXES = j.overrides || {}; drawFixes(); drawRows(); }).catch((e) => { $('fixes').innerHTML = `<li class="msg err">${esc((e as Error).message)}</li>`; });

// ---------- add a business by hand ----------
type Manual = { id: string; name: string; service: string; city: string; st: string; rating: number; reviews: number; added: string };
function drawManual(list: Manual[]) {
  $('manual').innerHTML = list.length ? list.map((x) => `<li><span><b>${esc(x.name)}</b> <span class="muted">· ${esc(x.service)} · ${esc(x.city)}, ${esc(x.st.toUpperCase())} · ${x.rating}★ ${x.reviews} reviews · added ${esc(x.added)}</span></span>` +
    `<button class="mini-btn" type="button" data-manual-rm="${esc(x.id)}">Remove</button></li>`).join('') : '<li class="muted">None yet.</li>';
}
api('manual').then((j) => drawManual(j.manual || [])).catch((e) => { $('manual').innerHTML = `<li class="msg err">${esc((e as Error).message)}</li>`; });
const addForm = $<HTMLFormElement>('add-biz');
addForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const btn = addForm.querySelector('button') as HTMLButtonElement; btn.disabled = true;
  const [st, city] = val(addForm, 'city').split('/');
  try {
    const j = await api('manual', { action: 'add', name: val(addForm, 'name'), service: val(addForm, 'service'), st, city, phone: val(addForm, 'phone'),
      rating: val(addForm, 'rating'), reviews: val(addForm, 'reviews'), street: val(addForm, 'street'), zip: val(addForm, 'zip'), website: val(addForm, 'website'), mapsUrl: val(addForm, 'mapsUrl') });
    drawManual(j.manual); say('add-msg', j.message, true); addForm.reset();
  } catch (e) { say('add-msg', (e as Error).message, false); }
  finally { btn.disabled = false; }
});
$('manual').addEventListener('click', async (ev) => {
  const b = (ev.target as HTMLElement).closest('[data-manual-rm]') as HTMLButtonElement | null; if (!b) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Remove'; return; }
  b.disabled = true;
  try { const j = await api('manual', { action: 'remove', id: b.dataset.manualRm }); drawManual(j.manual); say('add-msg', j.message, true); }
  catch (e) { say('add-msg', (e as Error).message, false); b.disabled = false; }
});

// ---------- add a city / waiting ----------
type Task = { id: string; state: string; city: string; status: string };
function drawPlan(plan: Task[]) {
  const ul = $('plan'), next = plan.filter((t) => t.status === 'pending' || t.status === 'failed');
  ul.innerHTML = next.length ? next.map((t, i) =>
    `<li><span><b>${esc(t.city)}, ${esc(t.state)}</b> <span class="muted">${t.status === 'failed' ? '· failed' : i === 0 ? '· tonight' : '· night ' + (i + 1)}</span></span>` +
    `<span class="acts"><button type="button" data-plan="remove" data-id="${t.id}">Remove</button></span></li>`).join('')
    : '<li class="muted">Nothing waiting.</li>';
}
api('plan').then((j) => drawPlan(j.plan || [])).catch((e) => { $('plan').innerHTML = `<li class="msg err">${esc((e as Error).message)}</li>`; });
$('plan').addEventListener('click', async (ev) => {
  const b = (ev.target as HTMLElement).closest('button[data-plan]') as HTMLButtonElement | null; if (!b) return;
  b.disabled = true;
  try { const j = await api('plan', { action: 'remove', id: b.dataset.id }); drawPlan(j.plan); say('plan-msg', 'Removed.', true); }
  catch (e) { say('plan-msg', (e as Error).message, false); b.disabled = false; }
});
const planForm = $<HTMLFormElement>('plan-add');
planForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const btn = planForm.querySelector('button') as HTMLButtonElement; btn.disabled = true;
  try {
    const j = await api('plan', { action: 'add', state: val(planForm, 'state'), city: val(planForm, 'city'), tier: val(planForm, 'tier') });
    drawPlan(j.plan); say('plan-msg', j.message, true); planForm.reset();
  } catch (e) { say('plan-msg', (e as Error).message, false); }
  finally { btn.disabled = false; }
});
