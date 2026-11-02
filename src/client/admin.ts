// Admin page script. Talks to /api/admin/* (Cloudflare Pages Functions, password login).
// Kept light on purpose: jobs only auto-refresh while one is running and the tab is open.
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

function wire(formId: string, msgId: string, path: string, read: (f: HTMLFormElement) => unknown) {
  const f = $<HTMLFormElement>(formId);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = f.querySelector('button[type=submit]') as HTMLButtonElement;
    btn.disabled = true;
    try { const j = await api(path, read(f)); say(msgId, j.message || 'Done.', true); setTimeout(loadRuns, 4000); }
    catch (e) { say(msgId, (e as Error).message, false); }
    finally { btn.disabled = false; }
  });
}
const val = (f: HTMLFormElement, n: string) => (f.elements.namedItem(n) as HTMLInputElement).value;
const chk = (f: HTMLFormElement, n: string) => (f.elements.namedItem(n) as HTMLInputElement).checked;

wire('scrape', 'scrape-msg', 'scrape', (f) => ({ state: val(f, 'state'), city: val(f, 'city'), services: val(f, 'services'), depth: Number(val(f, 'depth')), neighborhoods: chk(f, 'neighborhoods'), specialties: chk(f, 'specialties') }));
wire('publish', 'publish-msg', 'publish', (f) => ({ count: Number(val(f, 'count')) }));
wire('scrapeall', 'scrapeall-msg', 'scrape-all', (f) => ({ services: val(f, 'services'), depth: Number(val(f, 'depth')), neighborhoods: chk(f, 'neighborhoods'), specialties: chk(f, 'specialties') }));

// Deep scrape one city from the Coverage table (city + neighborhood ZIPs + specialties, deep scroll)
document.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-deep]');
  if (!b) return;
  b.disabled = true;
  try {
    const j = await api('scrape', { state: b.dataset.st, city: b.dataset.deep, services: 'all', depth: 10, neighborhoods: true, specialties: true });
    say('deep-msg', j.message + ' Takes about an hour; the table updates after the next site build.', true); setTimeout(loadRuns, 4000);
  } catch (err) { say('deep-msg', (err as Error).message, false); }
  finally { b.disabled = false; }
});

// ---------- recent jobs ----------
let timer: number | undefined;
async function loadRuns() {
  clearTimeout(timer);
  const ul = $('runs');
  try {
    const { runs } = await api('runs');
    ul.innerHTML = runs.length ? runs.map((r: any) => {
      const state = r.status === 'completed' ? r.conclusion || 'done' : r.status;
      const when = new Date(r.created).toLocaleString();
      return `<li><span><b>${esc(r.name)}</b> <span class="muted">· ${esc(when)}</span></span><span><span class="pill ${esc(state)}">${esc(state.replace('_', ' '))}</span> <a href="${esc(r.url)}" target="_blank" rel="noopener">Log</a></span></li>`;
    }).join('') : '<li class="muted">No jobs yet.</li>';
    // Only keep checking while something is running, and only while this tab is visible.
    if (runs.some((r: any) => r.status !== 'completed')) timer = window.setTimeout(() => { if (!document.hidden) loadRuns(); else document.addEventListener('visibilitychange', loadRuns, { once: true }); }, 30000);
  } catch (e) { ul.innerHTML = `<li class="msg err">${esc((e as Error).message)}</li>`; }
}
$('runs-refresh').addEventListener('click', loadRuns);
loadRuns();

// ---------- fix a business ----------
type Row = [id: string, name: string, place: string, service: string, phone: string, slug: string];
let BIZ: Row[] | null = null;
let FIXES: Record<string, { hide?: boolean; noPhotos?: boolean; phone?: string; description?: string }> = {};
const loadBiz = async (): Promise<Row[]> => (BIZ ??= (await fetch('/admin/businesses.json').then((r) => r.json())) as Row[]);
const q = $<HTMLInputElement>('biz-q'), res = $('biz-res'), form = $<HTMLFormElement>('fix');

q.addEventListener('focus', () => { loadBiz(); }, { once: true });
q.addEventListener('input', async () => {
  const s = q.value.trim().toLowerCase(), digits = s.replace(/\D/g, '');
  if (s.length < 2) { res.innerHTML = ''; return; }
  const rows = (await loadBiz()).filter((r) => (r[1] + ' ' + r[2]).toLowerCase().includes(s) || (digits.length >= 4 && r[4].replace(/\D/g, '').includes(digits))).slice(0, 30);
  res.innerHTML = rows.length ? rows.map((r) => `<li><button type="button" data-id="${esc(r[0])}">${esc(r[1])}<small>${esc(r[3])} · ${esc(r[2])} · ${esc(r[4])}${r[5] ? '' : ' · not on a live list'}${FIXES[r[0]] ? ' · has fixes' : ''}</small></button></li>`).join('') : '<li class="muted" style="padding:10px 4px">No match.</li>';
});
async function pick(ev: Event) {
  const b = (ev.target as HTMLElement).closest('button[data-id]') as HTMLElement | null; if (!b) return;
  const rows = await loadBiz();
  const r: Row = rows.find((x) => x[0] === b.dataset.id) || [b.dataset.id!, b.dataset.id!, '', '', '', ''], cur = FIXES[r[0]] || {};
  ($('fix-name')).textContent = r[1];
  ($('fix-sub')).innerHTML = `${esc(r[3])} · ${esc(r[2])} · ${esc(r[4])}` + (r[5] ? ` · <a href="/pro/${esc(r[5])}/" target="_blank">View page</a>` : '');
  (form.elements.namedItem('id') as HTMLInputElement).value = r[0];
  (form.elements.namedItem('hide') as HTMLInputElement).checked = !!cur.hide;
  (form.elements.namedItem('noPhotos') as HTMLInputElement).checked = !!cur.noPhotos;
  (form.elements.namedItem('phone') as HTMLInputElement).value = cur.phone || '';
  (form.elements.namedItem('description') as HTMLTextAreaElement).value = cur.description || '';
  form.hidden = false; $('fix-msg').textContent = '';
  form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
res.addEventListener('click', pick);
$('fixes').addEventListener('click', pick);
async function saveFix(body: Record<string, unknown>) {
  const btns = form.querySelectorAll('button'); btns.forEach((b) => (b.disabled = true));
  try { const j = await api('override', body); FIXES = j.overrides; drawFixes(); say('fix-msg', j.message, true); }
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
    const what = [f.hide ? 'hidden' : '', f.noPhotos ? 'no photos' : '', f.phone ? 'phone ' + f.phone : '', f.description ? 'description' : ''].filter(Boolean).join(', ');
    return `<li><span><b>${esc(r ? r[1] : id)}</b> <span class="muted">${esc(r ? r[2] : '')}</span></span><span><span class="pill">${esc(what)}</span> <button class="btn" type="button" data-id="${esc(id)}">Edit</button></span></li>`;
  }).join('');
}
api('override').then((j) => { FIXES = j.overrides || {}; drawFixes(); }).catch((e) => { $('fixes').innerHTML = `<li class="msg err">${esc((e as Error).message)}</li>`; });

// ---------- scrape plan ----------
type Task = { id: string; state: string; city: string; neighborhoods: boolean; specialties: boolean; status: string; ran?: string; note?: string };
function drawPlan(plan: Task[]) {
  const ul = $('plan');
  const nextId = plan.find((t) => t.status === 'pending')?.id;
  ul.innerHTML = plan.length ? plan.map((t) => {
    const what = [t.neighborhoods ? 'neighborhoods' : '', t.specialties ? 'specialties' : ''].filter(Boolean).join(' + ') || 'city only';
    const st = t.id === nextId ? 'tonight' : t.status;
    return `<li><span><b>${esc(t.city)}, ${esc(t.state)}</b> <span class="muted">· ${esc(what)}${t.ran ? ' · ran ' + esc(t.ran) : ''}${t.note ? ' · ' + esc(t.note) : ''}</span></span>` +
      `<span class="acts"><span class="pill ${esc(t.status)}">${esc(st)}</span>` +
      (t.status === 'pending' ? `<button type="button" data-plan="up" data-id="${t.id}" aria-label="Move up">\u2191</button><button type="button" data-plan="down" data-id="${t.id}" aria-label="Move down">\u2193</button>` : '') +
      (t.status === 'failed' ? `<button type="button" data-plan="retry" data-id="${t.id}">Retry</button>` : '') +
      `<button type="button" data-plan="remove" data-id="${t.id}" aria-label="Remove">\u2715</button></span></li>`;
  }).join('') : '<li class="muted">Nothing planned. Add a city below.</li>';
}
api('plan').then((j) => drawPlan(j.plan || [])).catch((e) => { $('plan').innerHTML = `<li class="msg err">${esc((e as Error).message)}</li>`; });
$('plan').addEventListener('click', async (ev) => {
  const b = (ev.target as HTMLElement).closest('button[data-plan]') as HTMLButtonElement | null; if (!b) return;
  if (b.dataset.plan === 'remove' && !confirm('Remove this task from the plan?')) return;
  b.disabled = true;
  try { const j = await api('plan', { action: b.dataset.plan, id: b.dataset.id }); drawPlan(j.plan); say('plan-msg', 'Saved.', true); }
  catch (e) { say('plan-msg', (e as Error).message, false); b.disabled = false; }
});
const planForm = $<HTMLFormElement>('plan-add');
planForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const btn = planForm.querySelector('button') as HTMLButtonElement; btn.disabled = true;
  try {
    const j = await api('plan', { action: 'add', state: val(planForm, 'state'), city: val(planForm, 'city'), neighborhoods: chk(planForm, 'neighborhoods'), specialties: chk(planForm, 'specialties') });
    drawPlan(j.plan); say('plan-msg', j.message, true); planForm.reset();
  } catch (e) { say('plan-msg', (e as Error).message, false); }
  finally { btn.disabled = false; }
});
