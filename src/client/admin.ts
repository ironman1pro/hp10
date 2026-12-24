// Admin page script: Overview, Inbox, Cities, Businesses. Talks to /api/admin/* (Cloudflare Pages Functions, password login).
// Kept light: opening the page makes 1 request (home); the Inbox adds 1, the Businesses tab 2. Nothing refreshes by itself.
// The business table itself is a static file built with the site.
import { SERVICES } from '../data/services';
import { turns, openAfter, perWeekOf } from '../lib/city-pace';
import { dayOf } from '../lib/day';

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
const TABS: Record<string, [string, string]> = { overview: ['t-home', 'p-home'], inbox: ['t-inbox', 'p-inbox'], cities: ['t-cities', 'p-cities'], businesses: ['t-biz', 'p-biz'] };
function showTab(name: string) {
  if (!TABS[name]) name = 'overview';
  for (const [k, [t, p]] of Object.entries(TABS)) { $(t).setAttribute('aria-selected', String(k === name)); $(p).hidden = k !== name; }
  if (name === 'businesses') loadBiz();
  if (name === 'inbox') loadBox(BOX);
  window.scrollTo({ top: 0 });
  history.replaceState(null, '', '#' + name);
}
for (const [k, [t]] of Object.entries(TABS)) $(t).addEventListener('click', () => showTab(k));

// ================= Cities =================
type Task = { id: string; state: string; city: string; status: string; note?: string };
type Run = { name: string; status: string; conclusion: string | null; started: string; url: string; title: string; quick: boolean };
let PLAN: Task[] = [], RUNS: Run[] = [];
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' CT';
// The weekly limit (src/lib/city-pace.ts). `days` = when the latest cities went live, from the last build; the number itself comes fresh with 'home'.
const PACE = JSON.parse(document.querySelector<HTMLElement>('.adm')!.dataset.pace || '{"days":[],"perWeek":1}') as { days: string[]; perWeek: number };
let WANT = PACE.perWeek; // picked but maybe not saved yet: the dates below follow it right away
const turn = (i: number) => turns(i + 1, PACE.days, dayOf(), WANT)[i] || ''; // '' = paused
function drawPace() {
  document.querySelectorAll<HTMLElement>('#pace button').forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.n) === WANT)));
  $('pace-hint').textContent = WANT === 0 ? 'Paused. Cities stay in line, and live cities still update every week.' : WANT === 1 ? 'Safest for Google. Recommended while the site recovers.'
    : `At least ${Math.floor(7 / WANT)} day${Math.floor(7 / WANT) === 1 ? '' : 's'} apart.${WANT > 2 ? ' Riskier: a jump in new pages is likely what hurt the site in November.' : ''}`;
  $('pace-acts').hidden = WANT === PACE.perWeek;
}
$('pace').addEventListener('click', (ev) => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-n]'); if (b) { WANT = Number(b.dataset.n); drawPace(); drawPlan(); } });
$('pace-undo').addEventListener('click', () => { WANT = PACE.perWeek; drawPace(); drawPlan(); });
$('pace-save').addEventListener('click', (ev) => busy(ev.currentTarget as HTMLButtonElement, async () => {
  try { const j = await api('plan', { action: 'pace', perWeek: WANT }); PACE.perWeek = WANT = j.perWeek; drawPace(); drawPlan(); toast(j.message); } catch (e) { toast((e as Error).message, false); }
}));
drawPace();
const dayText = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', ...(d.slice(0, 4) !== dayOf().slice(0, 4) ? { year: 'numeric' } : {}) });
const isLive = (t: Task) => LIVE.has(`${t.state}|${norm(t.city)}`); // a re-scrape: not held back by the weekly limit
const dayLabel = (d: string) => (!d ? 'Paused' : d === dayOf() ? 'Tonight, or now with Start now' : dayText(d));
function drawPlan() {
  queueMicrotask(() => refreshPicker()); // the picker skips queued cities
  const running = RUNS.find((r) => r.status !== 'completed');
  const waiting = PLAN.filter((t) => t.status === 'pending');
  const failed = PLAN.filter((t) => t.status === 'failed');
  // The nightly run takes the first waiting city, so that's the one being scraped
  const cur = running && running.name.startsWith('Scrape plan') ? waiting[0] : null;
  $('now').hidden = !running;
  if (running) $('now-txt').innerHTML = `<b>${running.name.startsWith('Weekly') ? 'Weekly update running' : 'Scraping now' + (cur ? ': ' + esc(cur.city) + ', ' + esc(cur.state) : '')}</b> <span class="muted">· started ${esc(when(running.started))} · ${running.name.startsWith('Weekly') ? 'usually about 20 minutes' : 'usually 1–3 hours'}</span>`;
  const next = cur ? waiting.slice(1) : waiting;
  let nth = cur && !isLive(cur) ? 1 : 0;
  const day = next.map((t) => (isLive(t) ? dayOf() : turn(nth++)));
  // "Start now": only when a city is waiting and nothing is being scraped
  const start = $<HTMLButtonElement>('plan-start');
  start.hidden = !!running || WANT !== PACE.perWeek || !next.length || !day.includes(dayOf());
  $('plan').innerHTML = (next.map((t, i) =>
    `<li><span><b>${esc(t.city)}, ${esc(t.state)}</b><small>${dayLabel(day[i])}${isLive(t) ? ' (update of a live city)' : ''}</small></span><span class="acts">` +
    (i > 0 ? `<button type="button" class="mini-btn" data-plan="up" data-id="${t.id}" aria-label="Move ${esc(t.city)} up">↑</button>` : '') +
    `<button type="button" class="mini-btn" data-plan="remove" data-id="${t.id}">Remove</button></span></li>`).join('') +
    failed.map((t) => `<li><span><b>${esc(t.city)}, ${esc(t.state)}</b><small class="danger">Failed${t.note ? ': ' + esc(t.note) : ''}</small></span><span class="acts">` +
      `<button type="button" class="mini-btn" data-plan="retry" data-id="${t.id}">Retry</button><button type="button" class="mini-btn" data-plan="remove" data-id="${t.id}">Remove</button></span></li>`).join(''))
    || `<li class="muted">${cur ? 'Nothing else waiting.' : `Nothing waiting. ${WANT ? `The next new city can go live ${openAfter(PACE.days, WANT) > dayOf() ? 'from ' + dayText(turn(0)) : 'any time'}.` : 'New cities are paused.'}`}</li>`;
  drawOverview();
}
// "Add a business: <whatever was pasted>": the link can be very long, so show the business name from a
// Google Maps link (…/maps/place/<Name>/…), else the site and a shortened path, else the text as typed.
function addedLabel(what: string) {
  try {
    const u = new URL(what);
    const m = u.pathname.match(/\/maps\/place\/([^/]+)/);
    if (m) return decodeURIComponent(m[1].replace(/\+/g, ' '));
    const rest = u.pathname.length > 1 ? u.pathname.slice(0, 24) + (u.pathname.length > 24 ? '…' : '') : '';
    return u.hostname.replace(/^www\./, '') + rest;
  } catch { return what.length > 80 ? what.slice(0, 80) + '…' : what; }
}
function runLabel(name: string) {
  const m = name.match(/^Add a business:\s*(.+)$/);
  if (m) return `<b>Add a business</b><small class="run-what">${esc(addedLabel(m[1].trim()))}</small>`;
  return `<b>${esc(name.replace(/ \(.*\)$/, ''))}</b>`;
}
function drawRuns() {
  const list = RUNS.filter((r) => !r.quick).slice(0, 5);
  $('runs').innerHTML = list.length ? list.map((r) => {
    const pill = r.status !== 'completed' ? '<span class="tag run">Running</span>' : r.conclusion === 'success' ? '<span class="tag good">Done</span>'
      : r.conclusion === 'cancelled' ? '<span class="tag">Stopped</span>' : '<span class="tag bad">Failed</span>';
    return `<li><span class="run-name">${runLabel(r.name)}<small>${esc(when(r.started))}</small></span><span class="acts">${pill}<a class="mini-btn" href="${esc(r.url)}" target="_blank" rel="noopener">Log</a></span></li>`;
  }).join('') : '<li class="muted">No jobs yet.</li>';
}
// ---------- weekly update: last run + "Run now" ----------
type Weekly = { status: string; conclusion: string | null; started: string; url: string } | null;
function drawWeekly(w: Weekly) {
  const btn = $<HTMLButtonElement>('wk-run'), running = !!w && w.status !== 'completed';
  const state = !w ? 'No run yet.' : running ? '<b>Running now</b> (about 20 minutes)'
    : w.conclusion === 'success' ? 'done' : w.conclusion === 'cancelled' ? 'stopped' : '<b class="danger">failed</b>';
  // Next scheduled run: Tuesday 08:41 UTC (see .github/workflows/check.yml). If today's run already happened, next week.
  const now = new Date(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 8, 41));
  next.setUTCDate(next.getUTCDate() + ((2 - next.getUTCDay() + 7) % 7));
  const ranToday = !!w && w.started.slice(0, 10) === now.toISOString().slice(0, 10) && now.getUTCDay() === 2;
  if (ranToday || (next < now && !(now.getUTCDay() === 2 && !ranToday))) next.setUTCDate(next.getUTCDate() + 7);
  const nextTxt = next < now ? 'today (any moment, GitHub sometimes starts late)' : next.toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
  $('wk-status').innerHTML = `Next run: <b>${esc(nextTxt)}</b><br>Last run: ${w ? esc(when(w.started)) + ' · ' : ''}${state}${w ? ` · <a href="${esc(w.url)}" target="_blank" rel="noopener">Log</a>` : ''}`;
  btn.disabled = running; btn.textContent = running ? 'Running…' : 'Run it now'; delete btn.dataset.sure;
}
$('wk-run').addEventListener('click', (ev) => {
  const b = ev.currentTarget as HTMLButtonElement;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Start it'; setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Run it now'; } }, 4000); return; }
  busy(b, async () => {
    try { const j = await api('update', {}); toast(j.message); return j.url as string; }
    catch (e) { toast((e as Error).message, false); delete b.dataset.sure; b.textContent = 'Run it now'; return ''; }
  }).then((url) => { if (url) drawWeekly({ status: 'queued', conclusion: null, started: new Date().toISOString(), url }); });
});

// ================= Overview =================
type Counts = { messages: number; spam: number; listings: number; listed: number; scans?: number } | null;
let INBOX: Counts = null, INBOX_ERR = '', WEEK: Weekly = null, READY = false;
function drawOverview() {
  if (!READY) return;
  const waiting = PLAN.filter((t) => t.status === 'pending'), failed = PLAN.filter((t) => t.status === 'failed').length, fresh = waiting.filter((t) => !isLive(t));
  $('ct-inbox').textContent = INBOX?.messages ? String(INBOX.messages) : '';
  const card = (tab: string, k: string, v: string, d: string, need = false) => `<button type="button" data-go="${tab}"${need ? ' class="need"' : ''}><span class="k">${k}</span><span class="v">${v}</span><span class="d">${d}</span></button>`;
  const forms = document.querySelector<HTMLElement>('.adm')!.dataset.forms;
  $('ov').innerHTML =
    (INBOX ? card('inbox', 'New messages', String(INBOX.messages), INBOX.messages ? 'Waiting for a reply' : 'All answered', INBOX.messages > 0) +
      card('inbox:listings', 'Listings and scans', String(INBOX.listings), INBOX.listings ? 'Being done now' : `${INBOX.listed} added, ${INBOX.scans || 0} scanned lately`)
      : card('inbox', 'Messages', forms ? 'Unavailable' : 'Not set up', forms ? esc(INBOX_ERR || 'Connect the forms database') : 'Still using Formspree', !!forms)) +
    card('cities', 'Next new city', fresh.length ? esc(fresh[0].city) : 'None', fresh.length ? `${dayLabel(turn(0)).replace(/,.*with Start now/, '')}${fresh.length > 1 ? `, then ${fresh.length - 1} more` : ''}` : 'Add one when you\u2019re ready') +
    (failed ? card('cities', 'Needs a look', String(failed), failed === 1 ? 'A city failed. You can retry it' : 'Cities failed. You can retry them', true) : '') +
    (WEEK?.conclusion === 'failure' ? card('overview', 'Weekly update', 'Failed', 'Run it again below', true) : '');
}
$('ov').addEventListener('click', (ev) => {
  const go = (ev.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go?.split(':'); if (!go) return;
  if (go[0] === 'inbox') BOX = go[1] || 'new';
  showTab(go[0]);
});
{ const b = $('built') as HTMLTimeElement; b.textContent = when(b.dateTime); }
api('home').then((h) => {
  READY = true;
  if (typeof h.perWeek === 'number') { const same = WANT === PACE.perWeek; PACE.perWeek = perWeekOf({ citiesPerWeek: h.perWeek }); if (same) WANT = PACE.perWeek; drawPace(); }
  if (h.runs) { RUNS = h.runs; WEEK = h.weekly; drawRuns(); drawWeekly(h.weekly); } else { $('runs').innerHTML = `<li class="msg err">${esc(h.runsError || 'Could not load the jobs.')}</li>`; $<HTMLButtonElement>('wk-run').disabled = true; }
  INBOX = h.inbox; INBOX_ERR = h.inboxError || '';
  if (h.plan) { PLAN = h.plan; drawPlan(); } else { $('plan').innerHTML = `<li class="msg err">${esc(h.planError || 'Could not load the queue.')}</li>`; drawOverview(); }
}).catch((e) => { for (const x of ['ov', 'runs', 'plan']) $(x).innerHTML = `<li class="msg err" style="list-style:none">${esc((e as Error).message)}</li>`; });

// ================= Inbox =================
type Msg = { id: string; kind?: string; status: string; created: number; topic?: string; name?: string; email?: string; business?: string; page?: string; message?: string; link?: string; slug?: string; note?: string };
let BOX = 'new', MSGS: Msg[] = [];
const TOPIC: Record<string, string> = { fix: 'Still wrong after a scan', remove: 'Remove a business', question: 'Question', other: 'Other' };
const NONE: Record<string, string> = { new: 'No new messages.', done: 'Nothing here yet.', spam: 'No spam.', listings: 'No new listings or scans yet.' };
const ago = (t: number) => new Date(t * 1000).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function drawBox() {
  document.querySelectorAll<HTMLElement>('[data-box]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.box === BOX)));
  if (!MSGS.length) { $('msgs').innerHTML = `<p class="empty">${NONE[BOX]}</p>`; return; }
  $('msgs').innerHTML = `<ul class="msgs">${MSGS.map((m) => {
    if (BOX === 'listings') {
      const tag = m.status === 'live' ? `<span class="tag good">${m.kind === 'scan' ? 'Scanned' : 'Added'}</span>` : m.status === 'rejected' ? `<span class="tag bad">${m.kind === 'scan' ? 'Not scanned' : 'Not added'}</span>` : '<span class="tag run">In line</span>';
      return `<li><details><summary><span class="who">${esc(m.business || (m.kind === 'scan' ? (m.slug || '').replace(/-/g, ' ') : addedLabel(m.link || '')))}</span><span>${tag}</span><span class="pre">${esc(m.note || ago(m.created))}</span></summary><div class="body">` +
        `<p class="meta2">Sent ${ago(m.created)}${m.note ? `<br>${esc(m.note)}` : ''}</p><p class="acts">${m.link ? `<a class="mini-btn" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Google Maps</a>` : ''}${m.slug ? `<a class="mini-btn" href="/pro/${esc(m.slug)}/" target="_blank">See page</a>` : ''}<button type="button" class="mini-btn danger" data-msg="delete" data-id="${m.id}">Delete</button></p></div></details></li>`;
    }
    const about = [TOPIC[m.topic || 'other'], m.business].filter(Boolean).join(': ');
    const mail = `mailto:${encodeURIComponent(m.email || '')}?subject=${encodeURIComponent('Re: your message to HomePros10')}&body=${encodeURIComponent(`\n\n> ${(m.message || '').slice(0, 800).replace(/\n/g, '\n> ')}`)}`;
    return `<li><details><summary><span class="who">${esc(m.name)}</span><time>${ago(m.created)}</time><span class="pre">${esc(about)}. ${esc((m.message || '').slice(0, 160))}</span></summary><div class="body">` +
      `<p class="meta2">${esc(about)} · ${esc(m.email)}${m.page ? ` · <a href="${esc(m.page)}" target="_blank" rel="noopener">Page they were on</a>` : ''}</p><p class="text">${esc(m.message)}</p><p class="acts">` +
      `<a class="primary" style="text-decoration:none;display:inline-flex;align-items:center" href="${esc(mail)}">Reply by email</a>` +
      (m.business ? `<button type="button" class="mini-btn" data-find-biz="${esc(m.business)}">Find business</button>` : '') +
      (BOX === 'new' ? `<button type="button" class="mini-btn" data-msg="done" data-id="${m.id}">Mark done</button><button type="button" class="mini-btn" data-msg="spam" data-id="${m.id}">Spam</button>` : `<button type="button" class="mini-btn" data-msg="new" data-id="${m.id}">Move to New</button>`) +
      `<button type="button" class="mini-btn danger" data-msg="delete" data-id="${m.id}">Delete</button></p></div></details></li>`;
  }).join('')}</ul>`;
}
async function loadBox(box: string) {
  BOX = box; MSGS = [];
  document.querySelectorAll<HTMLElement>('[data-box]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.box === box)));
  $('msgs').innerHTML = '<p class="muted">Loading…</p>';
  try {
    const j = await api('messages?box=' + box); if (BOX !== box) return;
    if (j.setup) { $('msgs').innerHTML = '<div class="setup"><b>The forms aren\u2019t connected yet</b>Follow the 4 steps under \u201cForms\u201d in the README. Until then, messages still go to Formspree.</div>'; return; }
    MSGS = j.items; INBOX = j.counts; drawBox(); drawOverview();
  } catch (e) { $('msgs').innerHTML = `<p class="msg err">${esc((e as Error).message)}</p>`; }
}
document.querySelector('.seg[aria-label=Show]')!.addEventListener('click', (ev) => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-box]'); if (b) loadBox(b.dataset.box!); });
$('msgs').addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement, f = t.closest<HTMLElement>('[data-find-biz]'), b = t.closest('button[data-msg]') as HTMLButtonElement | null;
  if (f) { $<HTMLInputElement>('q').value = f.dataset.findBiz!; for (const x of ['f-city', 'f-svc', 'f-show']) $<HTMLSelectElement>(x).value = ''; showTab('businesses'); if (BIZ.length) draw(true); return; }
  if (!b) return;
  const action = b.dataset.msg!, id = b.dataset.id!;
  if (action === 'delete' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Delete'; return; }
  busy(b, async () => {
    try { const j = await api('messages', { id, action }); MSGS = MSGS.filter((m) => m.id !== id); INBOX = j.counts; drawBox(); drawOverview(); toast({ delete: 'Deleted.', done: 'Marked done.', spam: 'Moved to Spam.', new: 'Moved to New.' }[action]!); }
    catch (e) { toast((e as Error).message, false); }
  });
});

// ---------- the city queue ----------
$('plan-start').addEventListener('click', (ev) => {
  const b = ev.currentTarget as HTMLButtonElement;
  busy(b, async () => {
    try {
      const j = await api('plan', { action: 'start' }); toast(j.message);
      // Shows "Scraping now" right away (the run list itself refreshes on the next page load)
      RUNS = [{ name: 'Scrape plan', status: 'queued', conclusion: null, started: new Date().toISOString(), url: '', title: '', quick: true }, ...RUNS];
      drawPlan();
    } catch (e) { toast((e as Error).message, false); }
    return '';
  });
});
$('plan').addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest('button[data-plan]') as HTMLButtonElement | null; if (!b) return;
  const action = b.dataset.plan!;
  if (action === 'remove' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
  busy(b, async () => {
    try { PLAN = (await api('plan', { action, id: b.dataset.id })).plan; drawPlan(); toast(action === 'remove' ? 'Removed.' : action === 'retry' ? 'Back in line.' : 'Moved up.'); }
    catch (e) { toast((e as Error).message, false); }
  });
});
// ---------- scrape new cities: several cities in a state, or the biggest cities of whole states ----------
// Size (big/small) comes from the population; typed-in cities not on our list count as small (under ~50K people).
const planForm = $<HTMLFormElement>('plan-add');
const IDEAS: { ideas: Record<string, [string, number][]>; big: number; live: string[]; states: [string, string][] } = JSON.parse(planForm.dataset.ideas || '{}');
const stateSel = $<HTMLSelectElement>('pc-state'), otherIn = $<HTMLInputElement>('pc-other');
const fmtPop = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.round(n / 1000) + 'K');
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const LIVE = new Set(IDEAS.live || []);
const queued = () => new Set(PLAN.filter((t) => t.status === 'pending' || t.status === 'running' || t.status === 'failed').map((t) => `${t.state}|${norm(t.city)}`));
/** Why a city can't be added: already live or already waiting */
const taken = (st: string, name: string) => (LIVE.has(`${st}|${norm(name)}`) ? 'Live' : queued().has(`${st}|${norm(name)}`) ? 'In the queue' : '');
const tierOf = (st: string, name: string): 'big' | 'small' => ((IDEAS.ideas?.[st] || []).find(([n]) => norm(n) === norm(name))?.[1] || 0) >= IDEAS.big ? 'big' : 'small';
/** Cities of a state that can still be added, biggest first */
const freeIn = (st: string) => (IDEAS.ideas?.[st] || []).filter(([n]) => !taken(st, n)).sort((a, b) => b[1] - a[1]);
const liveCount = (st: string) => [...LIVE].filter((k) => k.startsWith(st + '|')).length;

let MODE: 'cities' | 'states' = 'cities';
const PICKED = new Set<string>(); // city names, in the chosen state
const STATES_PICKED = new Set<string>(); // state codes
let PER = 3;
let TOUCHED = false; // the city picks were changed by hand (then the queue loading doesn't reset them)

function setMode(m: 'cities' | 'states') {
  MODE = m;
  $('pm-cities').setAttribute('aria-selected', String(m === 'cities')); $('pm-states').setAttribute('aria-selected', String(m === 'states'));
  $('pc-cities').hidden = m !== 'cities'; $('pc-states').hidden = m !== 'states';
  drawSummary();
}
function pickTop(n: number) { PICKED.clear(); freeIn(stateSel.value).slice(0, n).forEach(([c]) => PICKED.add(c)); }
function drawCities() {
  const st = stateSel.value, all = (IDEAS.ideas?.[st] || []).slice().sort((a, b) => b[1] - a[1]);
  $('pc-list').innerHTML = all.length ? all.map(([n, p]) => {
    const why = taken(st, n), on = PICKED.has(n);
    return `<button type="button" class="pick" data-city="${esc(n)}" aria-pressed="${on}"${why ? ' disabled' : ''}><span class="box" aria-hidden="true">✓</span>` +
      `<span class="t"><b>${esc(n)}</b><small>${why ? esc(why) : `${fmtPop(p)} people`}</small></span></button>`;
  }).join('') : '<p class="muted" style="margin:0">No suggestions for this state yet. Type the cities below.</p>';
  const free = freeIn(st).length;
  $('pc-count').textContent = all.length ? `${free} of ${all.length} suggested cities not added yet` : '';
  drawSummary();
}
function drawStates() {
  $('pc-per').textContent = String(PER);
  $('ps-list').innerHTML = (IDEAS.states || []).map(([ab, name]) => {
    const free = freeIn(ab).length, lv = liveCount(ab), on = STATES_PICKED.has(ab);
    const sub = !free ? (lv ? `${lv} live · all suggested added` : 'No suggestions yet') : lv ? `${lv} live · ${free} more to add` : `${free} cities to add`;
    return `<button type="button" class="pick" data-state="${ab}" aria-pressed="${on}"${free ? '' : ' disabled'}><span class="box" aria-hidden="true">✓</span>` +
      `<span class="t"><b>${esc(name)}</b><small>${esc(sub)}</small></span></button>`;
  }).join('');
  drawSummary();
}
/** What "Add" will queue, in order */
function toAdd(): { state: string; city: string; tier: 'big' | 'small' }[] {
  if (MODE === 'states') return [...STATES_PICKED].flatMap((st) => freeIn(st).slice(0, PER).map(([city]) => ({ state: st, city, tier: tierOf(st, city) })));
  const st = stateSel.value, seen = new Set<string>(), out: { state: string; city: string; tier: 'big' | 'small' }[] = [];
  const typed = otherIn.value.split(',').map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean).map((x) => x.replace(/\b\w/g, (c) => c.toUpperCase()));
  for (const city of [...PICKED, ...typed]) {
    if (seen.has(norm(city)) || taken(st, city)) continue;
    seen.add(norm(city)); out.push({ state: st, city, tier: tierOf(st, city) });
  }
  return out;
}
function drawSummary() {
  const list = toAdd(), go = $<HTMLButtonElement>('pc-go');
  go.disabled = !list.length;
  go.textContent = list.length ? `Add ${list.length} ${list.length === 1 ? 'city' : 'cities'}` : 'Add cities';
  const names = list.map((c) => c.city + (MODE === 'states' ? ', ' + c.state : ''));
  const ahead = PLAN.filter((t) => t.status === 'pending' && !isLive(t)).length;
  $('pc-sum').innerHTML = !list.length ? (MODE === 'states' ? 'Pick one or more states.' : 'Pick cities above, or type them in.')
    : `<b>${esc(names.slice(0, 8).join(', '))}${names.length > 8 ? ` and ${names.length - 8} more` : ''}</b><br>` +
      (!WANT ? 'New cities are paused, so they wait in line.' : list.length === 1 ? `Goes live around ${dayText(turn(ahead))}.` : `The first goes live around ${dayText(turn(ahead))}, the last around ${dayText(turn(ahead + list.length - 1))}.`);
}
$('pm-cities').addEventListener('click', () => setMode('cities'));
$('pm-states').addEventListener('click', () => { drawStates(); setMode('states'); });
stateSel.addEventListener('change', () => { TOUCHED = false; pickTop(3); otherIn.value = ''; drawCities(); });
otherIn.addEventListener('input', drawSummary);
planForm.addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement, b = t.closest('button') as HTMLButtonElement | null;
  if (!b || b.disabled) return;
  if (b.dataset.city || b.dataset.pick) TOUCHED = true;
  if (b.dataset.city) { PICKED.has(b.dataset.city) ? PICKED.delete(b.dataset.city) : PICKED.add(b.dataset.city); drawCities(); }
  else if (b.dataset.state) { STATES_PICKED.has(b.dataset.state) ? STATES_PICKED.delete(b.dataset.state) : STATES_PICKED.add(b.dataset.state); drawStates(); }
  else if (b.dataset.pick) { b.dataset.pick === 'none' ? PICKED.clear() : pickTop(b.dataset.pick === 'all' ? 999 : 3); drawCities(); }
  else if (b.dataset.per) { PER = Math.min(10, Math.max(1, PER + Number(b.dataset.per))); drawStates(); }
});
// Start on the first state that still has cities to add, with its 3 biggest picked
stateSel.value = (IDEAS.states || []).map(([ab]) => ab).find((ab) => freeIn(ab).length) || stateSel.value;
pickTop(3); drawCities();
/** Redraw after the queue loads or changes (queued cities can't be picked again) */
function refreshPicker() {
  if (!TOUCHED) pickTop(3); else for (const c of [...PICKED]) if (taken(stateSel.value, c)) PICKED.delete(c);
  drawCities(); if (MODE === 'states') drawStates();
}
planForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const list = toAdd(); if (!list.length) return;
  busy($<HTMLButtonElement>('pc-go'), async () => {
    try {
      const j = await api('plan', { action: 'add-many', cities: list });
      TOUCHED = false; STATES_PICKED.clear(); otherIn.value = '';
      PLAN = j.plan; drawPlan(); toast(j.message);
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
  if (r[9] && !FIXES[id]?.hide) { toast('To bring this one back, add it again with Add business.', false); return; }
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
