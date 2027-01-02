// Admin page script: Overview, Inbox, Cities, Businesses. Talks to /api/admin/* (Cloudflare Pages Functions, password login).
// Kept light: opening the page makes 1 request (home); the Inbox adds 1, the Businesses tab 2. Nothing refreshes by itself.
// The business table itself is a static file built with the site.
import { SERVICES } from '../data/services';
import { turns, openAfter, perWeekOf } from '../lib/city-pace';
import { dayOf } from '../lib/day';
import { hoursLines, type Week } from '../lib/hours';
import type { Override } from '../lib/override';
import { wireServePick, wireServeChoice } from './serve-pick';
import { PHOTO_BASE } from '../config';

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
/** What a running job is, and how long it usually takes */
const job = (name: string, city = ''): [string, string] => /^Listings|^Add a business/.test(name) ? ['Adding or updating businesses', 'usually about 5 minutes'] : /^Weekly/.test(name) ? ['Weekly update running', 'usually about 20 minutes']
  : /^Scrape/.test(name) ? ['Scraping a new city' + (city ? ': ' + city : ''), 'usually 1–3 hours'] : [name + ' is running', ''];
function drawPlan() {
  queueMicrotask(() => refreshPicker()); // the picker skips queued cities
  const running = RUNS.find((r) => r.status !== 'completed');
  const waiting = PLAN.filter((t) => t.status === 'pending');
  const failed = PLAN.filter((t) => t.status === 'failed');
  // The nightly run takes the first waiting city, so that's the one being scraped
  const cur = running && running.name.startsWith('Scrape plan') ? waiting[0] : null;
  $('now').hidden = !running;
  if (running) $('now-txt').innerHTML = `<b>${esc(job(running.name, cur ? `${cur.city}, ${cur.state}` : '')[0])}</b> <span class="muted">· started ${esc(when(running.started))}${job(running.name)[1] ? ' · ' + job(running.name)[1] : ''}</span>`;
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
type Counts = { messages: number; spam: number; review: number; listings: number; listed: number; scans?: number } | null;
let INBOX: Counts = null, INBOX_ERR = '', WEEK: Weekly = null, READY = false;
function drawOverview() {
  if (!READY) return;
  const waiting = PLAN.filter((t) => t.status === 'pending'), failed = PLAN.filter((t) => t.status === 'failed').length, fresh = waiting.filter((t) => !isLive(t));
  const todo = (INBOX?.messages || 0) + (INBOX?.review || 0);
  $('ct-inbox').textContent = todo ? String(todo) : ''; $('ct-review').textContent = INBOX?.review ? String(INBOX.review) : '';
  const card = (tab: string, k: string, v: string, d: string, need = false) => `<button type="button" data-go="${tab}"${need ? ' class="need"' : ''}><span class="k">${k}</span><span class="v">${v}</span><span class="d">${d}</span></button>`;
  const forms = document.querySelector<HTMLElement>('.adm')!.dataset.forms;
  $('ov').innerHTML =
    (INBOX ? card('inbox', 'New messages', String(INBOX.messages), INBOX.messages ? 'Waiting for a reply' : 'All answered', INBOX.messages > 0) +
      (INBOX.review ? card('inbox:review', 'New businesses', String(INBOX.review), 'Waiting for your OK', true) : card('inbox:listings', 'New businesses', String(INBOX.listings), INBOX.listings ? 'Being done now' : `${INBOX.listed} added, ${INBOX.scans || 0} updated lately`))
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
type Msg = { id: string; kind?: string; status: string; created: number; topic?: string; name?: string; email?: string; business?: string; page?: string; message?: string; link?: string; slug?: string; note?: string; hold?: string; phone?: string; serves?: string; code?: string };
let BOX = 'new', MSGS: Msg[] = [];
const TOPIC: Record<string, string> = { fix: 'Listing still wrong', remove: 'Remove a business', question: 'Question', other: 'Other', ai: 'AI visibility request', growth: 'Premium listing request' };
const NONE: Record<string, string> = { new: 'No new messages.', done: 'Nothing here yet.', spam: 'No spam.', listings: 'No new listings or updates yet.', review: 'Nothing to check. New businesses go live by themselves.' };
const ago = (t: number) => new Date(t * 1000).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** "Works in Austin, TX and all of Oklahoma · " */
function areaText(serves?: string) {
  try { const a = JSON.parse(serves || '{}') as { cities?: { city: string; st: string }[]; states?: string[] }, l = [...(a.cities || []).map((c) => `${c.city.replace(/-/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase())}, ${c.st.toUpperCase()}`), ...(a.states || []).map((s) => `all of ${s.toUpperCase()}`)]; return l.length ? `Works in ${l.slice(0, 6).join('; ')}${l.length > 6 ? ` and ${l.length - 6} more` : ''} · ` : ''; } catch { return ''; }
}
function drawBox() {
  document.querySelectorAll<HTMLElement>('[data-box]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.box === BOX)));
  if (!MSGS.length) { $('msgs').innerHTML = `<p class="empty">${NONE[BOX]}</p>`; return; }
  const start = BOX === 'listings' && MSGS.some((m) => m.status === 'new') ? '<p class="acts"><button type="button" class="mini-btn" id="start-waiting">Start waiting requests</button></p>' : '';
  if (BOX === 'review') {
    $('msgs').innerHTML = `<ul class="msgs">${MSGS.map((m) => `<li class="rev"><div class="body"><p class="who">${esc(m.business)}</p><p class="why">${esc(m.note)}</p><p class="meta2">${esc(areaText(m.serves))}${m.phone ? `${esc(m.phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3'))} · ` : ''}${m.email ? `<a href="mailto:${esc(encodeURIComponent(m.email))}">${esc(m.email)}</a> · ` : ''}Sent ${ago(m.created)}</p>` +
      `<p class="acts"><button type="button" class="primary" data-msg="approve" data-id="${m.id}">Approve</button><button type="button" class="mini-btn" data-msg="reject" data-id="${m.id}">Reject</button><button type="button" class="mini-btn danger" data-msg="block" data-id="${m.id}">Block business and phone</button>${m.link ? `<a class="mini-btn" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Open on Google</a>` : ''}</p></div></li>`).join('')}</ul>`;
    return;
  }
  $('msgs').innerHTML = start + `<ul class="msgs">${MSGS.map((m) => {
    if (BOX === 'listings') {
      const late = m.status === 'new' && Date.now() / 1000 - m.created > 90 * 60;
      const queued = m.status === 'new' && m.hold === 'fail';
      const tag = m.status === 'live' ? `<span class="tag good">${m.kind === 'scan' ? 'Updated' : 'Added'}</span>` : m.status === 'rejected' ? `<span class="tag bad">${m.kind === 'scan' ? 'Not updated' : 'Not added'}</span>` : m.status === 'blocked' ? '<span class="tag bad">Blocked</span>' : m.status === 'review' ? '<span class="tag run">Waiting for you</span>' : m.status === 'pick' ? '<span class="tag run">Owner is choosing</span>' : late ? '<span class="tag bad">In line too long</span>' : '<span class="tag run">In line</span>';
      const line = m.note || (queued ? 'Could not start the job. It tries again within the hour.' : ago(m.created));
      return `<li><details><summary><span class="who">${esc(m.business || (m.kind === 'scan' ? (m.slug || '').replace(/-/g, ' ') : addedLabel(m.link || '')))}</span><span>${tag}</span><span class="pre">${esc(line)}</span></summary><div class="body">` +
        `<p class="meta2">${m.email ? `<a href="mailto:${esc(encodeURIComponent(m.email))}">${esc(m.email)}</a> · ` : ''}Sent ${ago(m.created)}${m.note || queued ? `<br>${esc(m.note || line)}` : ''}</p><p class="acts">${m.link ? `<a class="mini-btn" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Google Maps</a>` : ''}${m.slug ? `<a class="mini-btn" href="/pro/${esc(m.slug)}/" target="_blank">See page</a>` : ''}<button type="button" class="mini-btn danger" data-msg="delete" data-id="${m.id}">Delete</button></p></div></details></li>`;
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
  const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('#start-waiting'); if (!b) return;
  busy(b, async () => { try { toast((await api('start', {})).message); loadBox('listings'); } catch (e) { toast((e as Error).message, false); } });
});
$('msgs').addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement, f = t.closest<HTMLElement>('[data-find-biz]'), b = t.closest('button[data-msg]') as HTMLButtonElement | null;
  if (f) { $<HTMLInputElement>('q').value = f.dataset.findBiz!; for (const x of ['f-city', 'f-svc', 'f-show']) $<HTMLSelectElement>(x).value = ''; showTab('businesses'); if (BIZ.length) draw(true); return; }
  if (!b) return;
  const action = b.dataset.msg!, id = b.dataset.id!;
  if ((action === 'delete' || action === 'block') && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = action === 'block' ? 'Sure? Block it' : 'Sure? Delete'; return; }
  busy(b, async () => {
    try { const j = await api('messages', { id, action }); MSGS = MSGS.filter((m) => m.id !== id); INBOX = j.counts; drawBox(); drawOverview(); toast({ delete: 'Deleted.', done: 'Marked done.', spam: 'Moved to Spam.', new: 'Moved to New.', approve: 'Approved. It goes live in about 5 minutes.', reject: 'Rejected. The owner sees that on their page.', block: 'Blocked. It can’t come back by itself.' }[action]!); }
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
// Google's version of each business (src/pages/admin/businesses.json.ts). Your own changes (FIXES) go on top.
// [id, name, service, "st/city", rating, reviews, phone, slug, ranks [[rank, title, key]], manual 0|1, city name, [street, zip, website, hours, photo version, serviceArea 0|1, serves JSON]]
type Row = [string, string, string, string, number, number, string, string, [number, string, string][], number, string, [string, string, string, Week | null, string, number, string]];
type Fix = Override;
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
const CITY: Record<string, string> = Object.fromEntries([...$<HTMLSelectElement>('f-city').options].filter((o) => o.value).map((o) => [o.value, o.text]));
/** What the site shows: Google's version with your changes on top */
const now = (r: Row) => { const f = FIXES[r[0]] || {}, place = f.place || r[3];
  return { name: f.name ?? r[1], service: f.service || r[2], place, city: f.place ? CITY[place] || place : r[10], phone: f.phone || r[6], rating: f.rating || r[4], reviews: f.reviews || r[5] }; };
const edited = (r: Row) => Object.keys(FIXES[r[0]] || {}).some((k) => k !== 'hide' && k !== 'off' && k !== 'at');
const thumb = (r: Row, w = 320) => (r[11][4] && !FIXES[r[0]]?.noPhotos ? `<img src="${PHOTO_BASE}/p/${esc(r[0])}/${esc(r[11][4])}/1-${w}.webp" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '');
const isOff = (r: Row) => !!FIXES[r[0]]?.hide || (isHand(r) && !!MANUAL && !MANUAL.has(r[0]));
const isBlocked = (r: Row) => FIXES[r[0]]?.off === 'block';
function filtered() {
  const q = $<HTMLInputElement>('q').value.trim().toLowerCase(), digits = q.replace(/\D/g, '');
  const city = $<HTMLSelectElement>('f-city').value, svc = $<HTMLSelectElement>('f-svc').value, show = $<HTMLSelectElement>('f-show').value;
  return BIZ.filter((r) => {
    const v = now(r), off = isOff(r);
    if (city && v.place !== city) return false;
    if (svc && v.service !== svc) return false;
    if (show === 'removed' ? !off : show === 'changed' ? !edited(r) || off : show === 'manual' ? !r[9] : off) return false;
    return !q || v.name.toLowerCase().includes(q) || r[1].toLowerCase().includes(q) || (digits.length >= 4 && (v.phone + ' ' + r[6]).replace(/[^\d ]/g, '').includes(digits));
  });
}
function rowHtml(r: Row) {
  const off = isOff(r), v = now(r);
  const rank = r[8][0] ? `<span class="tag">#${r[8][0][0]} ${esc(r[8][0][1])}</span>${r[8].length > 1 ? `<span class="muted">+${r[8].length - 1} more</span>` : ''}` : '<span class="muted">Own page only</span>';
  const tags = (off ? `<span class="tag bad">${isBlocked(r) ? 'Blocked' : 'Removed'}</span>` : '') + (edited(r) && !off ? '<span class="tag run">Edited by you</span>' : '') + (r[9] ? '<span class="tag">Added</span>' : '');
  const body = `<span class="ph" aria-hidden="true">${thumb(r) || esc(v.name.slice(0, 1))}</span><span class="bz"><b>${esc(v.name)}</b><small>${esc(SVC[v.service] || v.service)} in ${esc(v.city)}</small>` +
    `<small>${v.rating.toFixed(1)}★ (${v.reviews.toLocaleString('en-US')}) · <span style="white-space:nowrap">${esc(v.phone)}</span></small><span class="where">${tags}${rank}</span></span>`;
  return `<li class="biz${off ? ' off' : ''}">` + (off ? `<div class="bz-row">${body}</div><button type="button" class="mini-btn" data-restore="${esc(r[0])}">Restore</button>${isBlocked(r) || isHand(r) ? '' : `<button type="button" class="mini-btn" data-block="${esc(r[0])}">Block</button>`}`
    : `<button type="button" class="bz-row" data-edit="${esc(r[0])}">${body}<span class="bz-go" aria-hidden="true">Edit</span></button>`) + '</li>';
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
  if (t.closest('[data-close]')) { const d = t.closest('dialog') as HTMLDialogElement | null; if (d === editDlg) closeEditor(); else d?.close(); return; }
  if ((el = t.closest('[data-city]'))) {
    $<HTMLSelectElement>('f-city').value = el.dataset.city!; showTab('businesses'); draw(true); window.scrollTo({ top: 0 }); return;
  }
  if ((el = t.closest('[data-edit]'))) {
    const r = byId(el.dataset.edit!); if (r) openEditor(r);
  } else if ((el = t.closest('[data-restore]'))) restore(el.dataset.restore!, el as HTMLButtonElement);
  else if ((el = t.closest('[data-block]'))) block(el.dataset.block!, el as HTMLButtonElement);
});
// Tap outside a dialog closes it
for (const d of [editDlg, addDlg, handDlg]) d.addEventListener('click', (ev) => { if (ev.target === d) { if (d === editDlg) closeEditor(); else d.close(); } });
editDlg.addEventListener('cancel', (ev) => { ev.preventDefault(); closeEditor(); });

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
  // Keeps any other changes, and marks this as an admin removal so adding it again can bring it back
  return saveFix({ ...(FIXES[id] || {}), id, hide: true, off: 'admin' }, btn, `Removed ${r[1]}. The next business moves up in a few minutes.`);
}
function block(id: string, btn: HTMLButtonElement) {
  const r = byId(id); if (!r) return;
  return saveFix({ ...(FIXES[id] || {}), id, hide: true, off: 'block' }, btn, `Blocked ${r[1]}. It stays off if someone tries to add it again.`);
}
function restore(id: string, btn: HTMLButtonElement) {
  const r = byId(id); if (!r) return;
  if (r[9] && !FIXES[id]?.hide) { toast('To bring this one back, add it again with Add business.', false); return; }
  const { hide: _hide, off: _off, at: _at, ...rest } = FIXES[id] || {};
  saveFix({ ...rest, id }, btn, `Restored ${r[1]}. Back on the site in a few minutes.`);
}

// ---------- the editor ----------
// Every field shows what's on the site. Only what differs from Google is saved, so everything else keeps updating by itself.
let CUR: Row | null = null, HOURS: Week | null = null, OPENED = '';
const TEXT = ['name', 'phone', 'website', 'street', 'zip', 'service', 'place', 'rating', 'reviews'] as const;
type TextKey = (typeof TEXT)[number];
const G = (r: Row): Record<TextKey, string> => ({ name: r[1], phone: r[6], website: r[11][2], street: r[11][0], zip: r[11][1], service: r[2], place: r[3], rating: String(r[4]), reviews: String(r[5]) });
const ctl = (n: string) => editForm.elements.namedItem(n) as HTMLInputElement;
const same = (k: TextKey, a: string, b: string) => {
  const n = (s: string) => (k === 'phone' ? s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '') : k === 'website' ? s.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '').toLowerCase() : s.trim().replace(/\s+/g, ' '));
  return n(a) === n(b);
};
const wk = (w: Week | null) => JSON.stringify(w);
const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']] as const;
const hhmm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function drawHours() {
  const w = HOURS || [[], [], [], [], [], [], []];
  $('e-days').innerHTML = DAYS.map(([i, n]) => {
    const d = w[i], all = d.length === 1 && d[0][0] === 0 && d[0][1] >= 1440, kind = !d.length ? 'closed' : all ? 'all' : 'open';
    const opt = (v: string, t: string) => `<option value="${v}"${v === kind ? ' selected' : ''}>${t}</option>`;
    return `<div class="day" data-day="${i}"><span>${n}</span><select aria-label="${n}">${opt('open', 'Open')}${opt('all', '24 hours')}${opt('closed', 'Closed')}</select><span class="slots">${kind !== 'open' ? '' :
      d.map(([o, c]) => `<span class="slot"><input type="time" value="${hhmm(o)}" aria-label="${n} opens" required><i>to</i><input type="time" value="${hhmm(c)}" aria-label="${n} closes" required></span>`).join('')}</span></div>`;
  }).join('');
}
/** The hours as set in the form; null = still "not listed" */
function readHours(): Week | null {
  const w: Week = [[], [], [], [], [], [], []];
  document.querySelectorAll<HTMLElement>('#e-days .day').forEach((el) => {
    const i = Number(el.dataset.day), kind = el.querySelector('select')!.value;
    if (kind === 'all') w[i] = [[0, 1440]];
    if (kind === 'open') el.querySelectorAll('.slot').forEach((s) => { const [o, c] = [...s.querySelectorAll('input')].map((x) => mins(x.value || '')); if (!isNaN(o) && !isNaN(c)) w[i].push([o, c <= o ? c + 1440 : c]); });
  });
  return w.some((d) => d.length) ? w : null;
}
/** Everything that differs from Google right now */
function changes(): Fix {
  const r = CUR!, g = G(r), o: Record<string, unknown> = {};
  for (const k of TEXT) { if ((k === 'rating' || k === 'reviews') && !isHand(r)) continue; const v = ctl(k).value; if (!same(k, v, g[k])) o[k] = k === 'rating' || k === 'reviews' ? Number(v) : v.trim(); }
  if (HOURS && wk(HOURS) !== wk(r[11][3])) o.hours = HOURS;
  const d = ctl('description').value.trim(); if (d) o.description = d;
  if (ctl('noPhotos').checked) o.noPhotos = true;
  const area = !!editForm.querySelector<HTMLInputElement>('input[name=serviceArea][value=on]')?.checked, baseArea = !!r[11][5];
  if (area !== baseArea) o.serviceArea = area;
  const serves = (editForm.elements.namedItem('serves') as HTMLInputElement).value;
  if (area && serves !== (r[11][6] || '{"cities":[],"states":[]}')) o.serves = serves;
  return o as Fix;
}
/** Shows, next to each changed field, what Google says and a way back to it */
function paint() {
  const r = CUR!, g = G(r), o = changes() as Record<string, unknown>, from = isHand(r) ? 'First entered' : 'Google says';
  const text = (k: string) => (k === 'service' ? SVC[g.service] || g.service : k === 'place' ? CITY[g.place] || r[10] : k === 'hours' ? (r[11][3] ? hoursLines(r[11][3]).join('; ') : 'no hours') : k === 'serviceArea' ? (r[11][5] ? 'hides the street address' : 'shows the street address') : k === 'serves' ? 'the saved service area' : g[k as TextKey] || 'nothing');
  document.querySelectorAll<HTMLElement>('#edit-form [data-for]').forEach((el) => {
    const k = el.dataset.for!, on = o[k] !== undefined;
    el.innerHTML = on ? `<span>${from}: <b>${esc(text(k))}</b></span><button type="button" class="undo" data-back="${k}">Use this</button>` : '';
    el.closest('.fld')?.classList.toggle('is-ed', on);
  });
  const n = Object.keys(o).length;
  $('e-hours').textContent = HOURS ? hoursLines(HOURS).join('; ') : 'Not listed';
  $('e-count').textContent = JSON.stringify(o) !== OPENED ? 'Not saved yet' : n ? `${n} ${n === 1 ? 'detail' : 'details'} set by you` : isHand(r) ? '' : 'All from Google';
  $('e-undo').hidden = !edited(r);
  ($('e-save') as HTMLButtonElement).disabled = JSON.stringify(o) === OPENED;
  $('e-left').textContent = String(600 - ctl('description').value.length);
}
function openEditor(r: Row) {
  const f = FIXES[r[0]] || {}, g = G(r), v = now(r); CUR = r;
  editForm.reset(); $('e-err').textContent = '';
  $('e-name').textContent = v.name; $('e-sub').textContent = `${v.rating.toFixed(1)}★ from ${v.reviews.toLocaleString('en-US')} Google reviews${r[8][0] ? ` · #${r[8][0][0]} ${r[8][0][1]}` : ' · Own page only'}`;
  $('e-ph').innerHTML = thumb(r) || esc(v.name.slice(0, 1));
  const page = $<HTMLAnchorElement>('e-page'), maps = $<HTMLAnchorElement>('e-maps');
  page.hidden = !r[7]; page.href = `/pro/${r[7]}/`; maps.hidden = !r[0].startsWith('ChIJ'); maps.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r[1])}&query_place_id=${encodeURIComponent(r[0])}`;
  $('e-scan').hidden = !r[0].startsWith('ChIJ') || !r[7]; $('e-own').hidden = !isHand(r);
  // A town without its own lists isn't in the choices: add the one this business is in
  const place = ctl('place') as unknown as HTMLSelectElement;
  place.querySelectorAll('[data-extra]').forEach((x) => x.remove());
  for (const p of new Set([g.place, f.place || g.place])) if (![...place.options].some((x) => x.value === p)) { const x = new Option(p === g.place ? r[10] : p, p); x.dataset.extra = '1'; place.prepend(x); }
  for (const k of TEXT) ctl(k).value = String((f as Record<string, unknown>)[k] ?? g[k]);
  ctl('description').value = f.description || ''; ctl('noPhotos').checked = !!f.noPhotos;
  const areaOn = f.serviceArea ?? !!r[11][5];
  editForm.querySelector<HTMLInputElement>(`input[name=serviceArea][value="${areaOn ? 'on' : ''}"]`)!.checked = true;
  const savedServes = typeof f.servesCities !== 'undefined' || typeof f.servesStates !== 'undefined' ? { cities: f.servesCities || [], states: f.servesStates || [] } : JSON.parse(r[11][6] || '{"cities":[],"states":[]}');
  const [homeSt, homeCity] = (f.place || r[3]).split('/');
  editPick.set(savedServes, homeCity && homeSt ? { city: homeCity, st: homeSt } : null); syncEdit();
  HOURS = f.hours || r[11][3]; ($('e-hours-box') as HTMLDetailsElement).open = false; drawHours();
  $('e-del').textContent = 'Remove from site'; delete $('e-del').dataset.sure;
  OPENED = JSON.stringify(changes()); paint();
  openDlg(editDlg); $('e-scroll').scrollTop = 0; $('e-name').focus();
}
function closeEditor() {
  if (CUR && JSON.stringify(changes()) !== OPENED && !confirm('Close without saving your changes?')) return;
  editDlg.close();
}
editForm.addEventListener('input', (ev) => {
  $('e-err').textContent = '';
  const day = (ev.target as HTMLElement).closest<HTMLElement>('.day');
  if (day) {
    const sel = ev.target as HTMLSelectElement;
    if (sel.tagName === 'SELECT') { const w = readHours() || [[], [], [], [], [], [], []], i = Number(day.dataset.day); if (sel.value === 'open') w[i] = [[480, 1020]]; HOURS = w.some((d) => d.length) ? w : null; const at = i; drawHours(); document.querySelector<HTMLElement>(`#e-days [data-day="${at}"] select`)?.focus(); }
    else HOURS = readHours();
  }
  paint();
});
editForm.addEventListener('click', (ev) => {
  const k = (ev.target as HTMLElement).closest<HTMLElement>('[data-back]')?.dataset.back;
  if (k) { if (k === 'hours') { HOURS = CUR![11][3]; drawHours(); } else if (k === 'serviceArea') { editForm.querySelector<HTMLInputElement>(`input[name=serviceArea][value="${CUR![11][5] ? 'on' : ''}"]`)!.checked = true; syncEdit(); } else if (k === 'serves') editPick.set(JSON.parse(CUR![11][6] || '{"cities":[],"states":[]}')); else ctl(k).value = G(CUR!)[k as TextKey]; paint(); if (k !== 'hours' && k !== 'serviceArea' && k !== 'serves') ctl(k).focus(); }
});
$('e-copy').addEventListener('click', () => { const w = readHours() || [[], [], [], [], [], [], []]; for (let i = 2; i < 6; i++) w[i] = w[1].map((s) => [...s]); HOURS = w.some((d) => d.length) ? w : null; drawHours(); paint(); });
editForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const id = CUR![0], o = changes(), blank = [...document.querySelectorAll<HTMLInputElement>('#e-days input')].find((x) => !x.value);
  $('e-err').textContent = blank ? 'Fill in every opening and closing time, or set the day to Closed.' : '';
  if (blank) { blank.focus(); return; }
  await busy($<HTMLButtonElement>('e-save'), async () => {
    try {
      FIXES = (await api('override', Object.keys(o).length || FIXES[id]?.hide ? { ...o, id, hide: !!FIXES[id]?.hide, ...(FIXES[id]?.off ? { off: FIXES[id].off } : {}) } : { id, remove: true })).overrides;
      draw(); editDlg.close(); toast('Saved. Live in a few minutes.');
    } catch (e) { $('e-err').textContent = (e as Error).message; }
  });
});
$('e-undo').addEventListener('click', async (ev) => {
  const b = ev.currentTarget as HTMLButtonElement;
  if (await saveFix({ id: CUR![0], remove: true }, b, 'Back to Google\u2019s version. Live in a few minutes.')) editDlg.close();
});
$('e-scan').addEventListener('click', (ev) => busy(ev.currentTarget as HTMLButtonElement, async () => {
  try { toast((await api('rescan', { slug: CUR![7] })).message); } catch (e) { toast((e as Error).message, false); }
}));
$('e-del').addEventListener('click', async (ev) => {
  const b = ev.currentTarget as HTMLButtonElement;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Remove it'; return; }
  await remove(CUR![0], b); editDlg.close();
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
      const j = await api('add', { link: field(addForm, 'link').value, service: field(addForm, 'gservice').value, serviceArea: !!addForm.querySelector<HTMLInputElement>('input[name=serviceArea][value=on]')?.checked, serves: (addForm.elements.namedItem('serves') as HTMLInputElement).value });
      toast(j.message); addForm.reset(); addPick.set({ cities: [], states: [] }); syncAdd(); addDlg.close();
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
        street: v('street'), zip: v('zip'), website: v('website'), mapsUrl: v('mapsUrl'), serviceArea: !!handForm.querySelector<HTMLInputElement>('input[name=serviceArea][value=on]')?.checked, serves: (handForm.elements.namedItem('serves') as HTMLInputElement).value });
      MANUAL = new Set((j.manual || []).map((x: { id: string }) => x.id)); toast(j.message); handForm.reset(); handPick.set({ cities: [], states: [] }); syncHand(); handDlg.close();
    } catch (e) { toast((e as Error).message, false); }
  });
});

const editPick = wireServePick($('e-serve'));
const addPick = wireServePick($('a-serve'));
const handPick = wireServePick($('ah-serve'));
const syncEdit = wireServeChoice(editForm, $('e-serve'));
const syncAdd = wireServeChoice(addForm, $('a-serve'));
const syncHand = wireServeChoice(handForm, $('ah-serve'));
const handHome = () => { const [st, city] = field(handForm, 'city').value.split('/'); handPick.setHome(city && st ? { city, st } : null); };
field(handForm, 'city').addEventListener('change', handHome);
handHome();
editForm.addEventListener('change', () => { syncEdit(); paint(); });
$('e-serve').addEventListener('click', () => paint());

showTab(location.hash.slice(1));
