// The owners' page (/free-listing/): find a business, see its details, scan it again, add a new one, get the badge.
// Light on purpose: searching and details come from static files. Only picking a business (scans left) and sending a form ask the server.
import { wire } from './forms';
import { MAPS, cleanLink } from '../lib/maps-link';
import { wireServePick, wireServeChoice } from './serve-pick';
import { rotateSlots } from './rotate';
import { BRAND, SITE_URL } from '../config';
import { P } from '../lib/icons';

const $ = (id: string) => document.getElementById(id)!;
const root = $('own'), LIVE = !!root.dataset.live, MAX = Number(root.dataset.max);
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const icon = (n: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20">${P[n]}</svg>`;
const show = (id: string, on: boolean) => { document.documentElement.classList.remove('own-go'); $(id).hidden = !on; };
const go = (el: HTMLElement) => { el.focus({ preventScroll: true }); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 16, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const url = (q: string) => history.replaceState(null, '', location.pathname + q);

// ---------- search ----------
// [slug, name, place, badge key, title, rank]. Rank 0 = listed, not on a Top 10.
type Row = [string, string, string, string, string, number];
let rows: Promise<Row[]> | null = null;
const load = (fresh = false) => (rows = !fresh && rows ? rows : fetch('/badges/businesses.json', fresh ? { cache: 'no-cache' } : {}).then((r): Promise<Row[]> => { if (!r.ok) throw 0; return r.json(); }).catch((e) => { rows = null; throw e; }));
const input = $('o-q') as HTMLInputElement, res = $('o-res');
const addRow = `<li><button type="button" class="add" data-add>${icon('plus')}<span>Add my business</span></button></li>`;
/** "Austin's A&B Plumbing, LLC" and "austins a b plumbing llc" are the same to someone typing. */
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’‘`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
let turn = 0;
input.addEventListener('focus', () => { load().catch(() => {}); }, { once: true });
input.addEventListener('input', async () => {
  const words = plain(input.value).split(' ').filter(Boolean), me = ++turn;
  if (words.join('').length < 2) { res.innerHTML = ''; return; }
  const all = await load().catch(() => null);
  if (me !== turn) return;
  if (!all) { res.innerHTML = '<li class="none">The search couldn’t load. Please try again.</li>'; return; }
  const hits = all.filter((r) => { const t = plain(r[1] + ' ' + r[2]); return words.every((x) => t.includes(x)); });
  const first = (r: Row) => (plain(r[1]).startsWith(words[0]) ? 0 : 1);
  res.innerHTML = (hits.length ? hits.sort((a, b) => first(a) - first(b)).slice(0, 6).map((r) => `<li><button type="button" data-b="${esc(r[0])}"><span><b>${esc(r[1])}</b><small>${esc(r[4])} in ${esc(r[2])}</small></span><span class="me">This is me</span></button></li>`).join('')
    : '<li class="none"><b>We don’t have that one yet.</b>Check the spelling, or add it.</li>') + addRow;
});
root.addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement, b = t.closest<HTMLElement>('[data-b]');
  if (b) { open(b.dataset.b!); return; }
  if (t.closest('[data-add]')) { res.innerHTML = ''; home(false); show('o-add', true); url('?add'); go($('o-add')); $('o-add').querySelector<HTMLElement>('input')?.focus({ preventScroll: true }); return; }
  const cp = t.closest<HTMLElement>('[data-copylink]');
  if (cp) {
    const f = cp.parentElement!.querySelector('input')!, l = cp.querySelector('span')!; f.select();
    (navigator.clipboard ? navigator.clipboard.writeText(f.value) : Promise.reject()).catch(() => { f.select(); if (!document.execCommand('copy')) throw 0; }).then(() => { l.textContent = 'Copied'; }, () => { l.textContent = 'Select and copy'; }); setTimeout(() => { l.textContent = 'Copy'; }, 3000);
    return;
  }
  if (t.closest('[data-again]')) { home(true); url(''); input.value = ''; window.scrollTo({ top: 0 }); input.focus(); }
});
/** The start (search) or one of the steps: only one thing on screen at a time. */
function home(on: boolean) { show('o-home', on); show('o-band', on); show('o-status', false); show('o-biz', false); show('o-add', false); if (on) { res.innerHTML = ''; last(); } }

// ---------- one business ----------
type Facts = { phone: string; hours: string[]; address: string; site: string; rating: string; reviews: string; checked: string; photos: string[] };
/** What customers see, read from the public page itself, so this can never disagree with it. */
async function facts(slug: string): Promise<Facts | null> {
  const r = await fetch(`/pro/${slug}/`, { cache: 'no-cache' }).catch(() => null);
  if (!r?.ok) return null;
  const d = new DOMParser().parseFromString(await r.text(), 'text/html'), text = (s: string) => d.querySelector(s)?.textContent?.trim() || '';
  const lines = (n: number) => [...(d.querySelectorAll('.pro-card .pc-row')[n]?.querySelectorAll('.pc-line') || [])].map((x) => x.textContent!.trim());
  let site = '';
  try { site = new URL(d.querySelector('.pc-quick a[rel*=nofollow]')?.getAttribute('href') || '').hostname.replace(/^www\./, ''); } catch { /* no website */ }
  // The business's own stored photos, main one first
  const photos = [...d.querySelectorAll('.gal [data-main]')].map((x) => (/^(https:\/\/photos\.homepros10\.com\/.+)-\d+\.webp$/.exec(x.getAttribute('data-main') || '') || [])[1]).filter(Boolean);
  return { phone: text('.pro-card .call small'), hours: lines(0), address: lines(1).join(', '), site, rating: text('.pro-head .meta b'), reviews: text('.pro-head .meta b + span'), checked: text('.pro-fine time'), photos };
}
/** Its own photos, fading like the homepage tiles. None yet, or none that load: the picture of its trade, marked as an example. */
function paintPhotos(photos: string[], r: Row) {
  const box = document.getElementById('o-photo'); if (!box) return;
  const own = photos[0], stock = (JSON.parse(root.dataset.stock || '{}') as Record<string, string>)[r[4]];
  const img = new Image(); img.alt = own ? `Photo from ${r[1]}` : ''; img.sizes = '(min-width:820px) 460px, 100vw';
  img.onerror = () => { if (own) paintPhotos(photos.slice(1), r); };
  const slot = document.createElement('span'); slot.className = 'photo-slot' + (own ? ' real' : '');
  if (own) { img.referrerPolicy = 'no-referrer'; img.srcset = `${own}-800.webp 800w, ${own}-1200.webp 1200w`; img.src = `${own}-800.webp`; }
  else if (stock) { img.srcset = `${stock.replace('.webp', '-480w.webp')} 480w, ${stock} 960w`; img.src = stock; }
  if (own || stock) slot.append(img);
  if (!own && stock) slot.insertAdjacentHTML('beforeend', '<span class="pcap">Example photo</span>');
  box.replaceChildren(slot);
  if (photos.length > 1) { slot.dataset.rot = JSON.stringify(photos.map((b) => ({ b, n: r[1], p: '', k: 1 }))); slot.dataset.w = '800,1200'; rotateSlots([slot]); }
}
function paintFacts(f: Facts | null, r: Row) {
  const box = document.getElementById('o-facts'); if (!box) return;
  if (!f) { box.innerHTML = '<p>The details couldn’t load. Please reload the page.</p>'; return; }
  const row = (k: string, v: string) => `<div><dt>${k}</dt><dd>${v || '<em>Not shown</em>'}</dd></div>`;
  box.innerHTML = `<dl class="facts">${row('Phone', esc(f.phone))}${row('Hours', f.hours.map((h) => `<span>${esc(h)}</span>`).join(''))}${row('Address', esc(f.address))}${row('Website', esc(f.site))}${row('Service', esc(r[4]))}${row('Rating', f.rating ? esc(`${f.rating} stars ${f.reviews}`) : '')}${row('Photos', f.photos.length ? String(f.photos.length) : '')}</dl>`;
  if (f.checked) $('o-checked').textContent = `Checked on Google ${f.checked}. We check every week.`;
  if (f.rating) $('o-rate').innerHTML = `<span class="stars" aria-hidden="true"><i style="width:${Number(f.rating) * 20}%"></i></span><b>${esc(f.rating)}</b> <span>${esc(f.reviews)}</span>`;
}
async function open(slug: string, status = false) {
  const all = await load().catch(() => null), r = all?.find((x) => x[0] === slug);
  if (!r) { if (!status) { home(true); input.focus(); } return; }
  res.innerHTML = ''; input.value = '';
  show('o-home', false); show('o-band', false); show('o-add', false); if (!status) { show('o-status', false); url('?b=' + slug); }
  const box = $('o-biz'); box.hidden = false;
  const support = `/contact/?topic=fix&business=${encodeURIComponent(r[1])}&page=${encodeURIComponent(`${location.origin}/pro/${slug}/`)}#support`;
  box.innerHTML = status ? favor(r) : `<header class="ocard lst"><div class="lst-ph" id="o-photo"></div><div class="lst-in">` +
    `<p class="lst-tag">${icon('check')}${r[5] ? `#${r[5]} of the 10 best ${low(r[4])} in ${esc(r[2])}` : `Listed on ${BRAND}`}</p>` +
    `<h1>${esc(r[1])}</h1><p class="lst-meta"><span id="o-rate"></span><span>${esc(r[4])} in ${esc(r[2])}</span></p>` +
    `<div class="lst-go"><a class="btn" href="/pro/${esc(slug)}/">See my page</a><button type="button" class="textbtn" data-again>Not my business</button></div></div></header>` +
    `<div class="own-grid"><section class="ocard"><h2>What customers see</h2><p id="o-checked">Copied from Google every week.</p><div id="o-facts"><p>Loading…</p></div></section>` +
    `<section class="ocard"><h2>Something wrong?</h2><p>Fix it in two steps.</p><ol class="fix"><li><b>Change it on Google</b><p>Phone, hours, address, service, photos: we copy it all from there.</p><a class="btn" href="https://business.google.com/" target="_blank" rel="noopener">Open my Google profile</a></li>` +
    `<li><b>Update your page here</b><p>It takes about 15 minutes.</p><div id="o-scan-slot">${LIVE ? '' : `<a class="call" href="${esc(support)}">Ask us to update it</a>`}</div></li></ol><p class="fix-help">Updated it and something is still wrong? <a href="${esc(support)}">Contact us</a></p></section></div>${favor(r)}`;
  wireFavor(r);
  if (status) return;
  facts(slug).then((f) => { if (new URLSearchParams(location.search).get('b') === slug) { paintFacts(f, r); paintPhotos(f?.photos || [], r); } });
  if (LIVE) scanBox(slug);
  window.scrollTo({ top: 0 }); box.focus({ preventScroll: true });
}

// ---------- scan again ----------
type Left = { left: number; next: number; active: string };
const dayOfNext = (t: number) => new Date(t * 1000).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
function scanBox(slug: string) {
  const slot = $('o-scan-slot'); slot.append(($('o-scan') as HTMLTemplateElement).content.cloneNode(true));
  const form = slot.querySelector('form')!, left = form.querySelector<HTMLElement>('.left')!, btn = form.querySelector('button')!;
  (form.elements.namedItem('b') as HTMLInputElement).value = slug;
  const paint = (s: { left: number; next: number }) => {
    left.innerHTML = `<span aria-hidden="true">${Array.from({ length: MAX }, (_, i) => `<i${i < s.left ? ' class="on"' : ''}></i>`).join('')}</span>` + (s.left ? `${s.left} of ${MAX} updates left this week` : `No updates left. Next one: ${esc(dayOfNext(s.next))}`);
    btn.disabled = !s.left;
  };
  left.textContent = `${MAX} updates a week`;
  fetch('/api/forms/scan?b=' + slug).then((r) => (r.ok ? r.json() : null)).then((s: Left | null) => { if (!s) return; if (s.active) { watch(s.active, false, { kind: 'scan', slug }); return; } paint(s); }).catch(() => {});
  email(form);
  wire(form, (a) => { if (a.id) watch(a.id, true, { kind: 'scan', slug }); }, (a) => { if (a.next) paint({ left: 0, next: a.next }); });
}

// ---------- progress of an update or a new listing ----------
type State = { kind: 'scan' | 'listing'; status: string; stage: 'looking' | 'building' | 'done'; slug?: string; business?: string; note?: string; hold?: string; code?: string; tries: number; created: number };
/** The last request, kept in this browser so people can leave and come back. */
type Saved = { id: string; kind: State['kind']; slug?: string; name?: string; t: number; done?: boolean; link?: string };
const KEY = 'hp10-request';
function saved(): Saved | null { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null') as Saved | null; return s && /^[0-9a-f-]{36}$/.test(s.id) ? s : null; } catch { return null; } }
function keep(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } } // false: private mode
/** The email is typed once and remembered in this browser */
function email(form: HTMLFormElement) {
  const f = form.elements.namedItem('email') as HTMLInputElement;
  try { f.value = localStorage.getItem('hp10-email') || ''; } catch { /* private mode */ }
  form.addEventListener('submit', () => { try { localStorage.setItem('hp10-email', f.value.trim()); } catch { /* private mode */ } });
}
/** Under the search: a way back to the last request */
function last() {
  const s = saved(), box = $('o-last'); box.hidden = !s; if (!s) return;
  const n = s.name ? `<b>${esc(s.name)}</b>` : 'Your business';
  box.innerHTML = s.done ? `<a href="${s.slug ? `?b=${esc(s.slug)}` : `?id=${s.id}`}"><span>${n}: ${s.slug ? 'manage it' : 'see the result'}</span></a>` : `<a href="?id=${s.id}"><i class="spin" aria-hidden="true"></i><span>${n} is ${s.kind === 'scan' ? 'updating' : 'being added'}. See progress</span></a>`;
}
let polls = 0, watching = '', NOW: Saved | null = null, STORED = false, TITLE = document.title;
async function watch(id: string, focus = false, about?: { kind: State['kind']; slug?: string; name?: string; t?: number; link?: string }) {
  const s = saved(); watching = id; polls = 0; url('?id=' + id);
  NOW = s?.id === id ? s : { id, kind: about?.kind || 'listing', slug: about?.slug, name: about?.name, link: about?.link, t: Date.now() };
  STORED = keep(NOW);
  const box = $('o-status'); delete box.dataset.stage; $('o-biz').innerHTML = '';
  await step(id, true); if (focus) go(box);
}
const STEPS = { looking: 1, building: 2 } as const;
/** The waiting screen. Every step is real: the server knows when Google was read and when the site started rebuilding. */
function waiting(s: State, stage: 'looking' | 'building', slow: '' | 'slow' | 'night' | 'queued') {
  const scan = s.kind === 'scan', name = esc(NOW?.name || ''), at = STEPS[stage];
  const queued = slow === 'queued';
  const rows = [['Request received', ''], [scan ? 'Checking your Google profile' : 'Looking up your business', queued ? 'Queued for tonight' : scan ? 'Phone, hours, address, reviews and photos' : 'This usually takes about 10 minutes'], [scan ? 'Updating your page' : 'Building your page', 'It goes live as soon as this is done']];
  const page = s.slug ? `${location.host}/pro/${s.slug}/` : '';
  const when = queued ? 'We’re busy right now. Your page will be ready by tomorrow morning.' : slow === 'night' ? 'Google didn’t answer the first time. We try again tonight. You don’t need to do anything.' : slow ? 'This takes longer than usual. It’s still in line and should be done by tomorrow. No need to send it again.' : 'Most are done in about 15 minutes.';
  return `<div class="w-top"><div class="w-art${slow ? ' calm' : ''}" aria-hidden="true"><span class="w-pic">${icon('pin')}</span><span class="w-l"></span><span class="w-l s"></span><span class="w-b"></span></div>` +
    `<div><h2>${scan ? 'Updating' : 'Adding'} ${name || (scan ? 'your page' : 'your business')}</h2><p>${when}</p></div></div>` +
    `<ol class="prog">${rows.map(([t, p], i) => `<li class="${i < at ? 'ok' : i === at ? (slow ? 'wait' : 'now') : ''}"><span>${t}${i === at && p ? `<small>${p}</small>` : ''}</span></li>`).join('')}</ol>` +
    `<div class="w-go">${icon('check')}<div><b>You can close this page</b><p>${STORED ? 'We saved your place. Come back to this page in this browser to see the result.' : 'Save this link. It shows you the result.'}` +
    `${page ? ` Or open your page in a little while:` : STORED ? ' On another device, use this link:' : ''}</p>` +
    `<span class="keep-row"><input readonly value="${esc(page ? `${location.protocol}//${page}` : `${location.origin}/free-listing/?id=${NOW!.id}`)}" aria-label="${page ? 'Your page' : 'Your link'}"><button type="button" class="btn" data-copylink>${icon('copy')}<span>Copy</span></button></span></div></div>` +
    `<p class="w-alt"><button type="button" class="textbtn" data-again>Look up another business</button></p>`;
}
/** What the sender can put right in the form. The form opens with their link filled in and the field to change in focus. */
const FIX = new Set(['address', 'zip', 'link']);
let fix = (_code: string, _note: string) => {};
async function step(id: string, first = false) {
  if (watching !== id) return;
  const box = $('o-status'), again = '<button type="button" class="btn" data-again>Back to search</button>';
  const say = (h: string, p: string, more = '', good = false) => { delete box.dataset.stage; box.classList.toggle('good', good); box.innerHTML = `<h2>${h}</h2><p>${p}</p>${more}`; };
  const later = (ms: number) => { if (polls++ >= 90) return; const next = () => { if (document.hidden) document.addEventListener('visibilitychange', next, { once: true }); else step(id); }; setTimeout(next, ms); };
  if (first) { home(false); box.hidden = false; say('One moment…', ''); }
  const r = await fetch('/api/forms/listing?id=' + encodeURIComponent(id), { cache: 'no-store' }).catch(() => null);
  if (watching !== id || box.hidden) return;
  if (r?.status === 404) { try { if (saved()?.id === id) localStorage.removeItem(KEY); } catch { /* private mode */ } say('We can’t find that request', 'Requests are kept for 180 days. You can start again.', `<p class="acts">${again}</p>`); return; }
  if (!r?.ok) { if (first) say('We couldn’t check right now', 'Your request is safe. This page tries again by itself.'); later(60000); return; }
  const s = (await r.json()) as State, scan = s.kind === 'scan';
  // What we know so far, for the headline here and for the next visit
  if (!s.business && scan && s.slug && !NOW?.name) s.business = (await load().catch(() => null))?.find((x) => x[0] === s.slug)?.[1];
  if (watching !== id) return;
  NOW = { ...NOW!, kind: s.kind, slug: s.slug || NOW?.slug, name: s.business || NOW?.name, done: s.status !== 'new' }; STORED = keep(NOW);
  if (s.status !== 'new' && document.hidden) { document.title = (s.status === 'live' ? '✓ Ready: ' : 'Done: ') + TITLE; document.addEventListener('visibilitychange', () => { document.title = TITLE; }, { once: true }); }
  if (s.status === 'live') {
    say(scan ? `${esc(NOW.name || 'Your page')} is up to date` : `${esc(NOW.name || 'Your business')} is listed`, scan ? esc(s.note) : 'We’ll keep it up to date from Google every week.', `<p class="acts">${s.slug ? `<a class="call" href="/pro/${esc(s.slug)}/">See my page</a>` : ''}${again}</p>`, true);
    if (!first) go(box);
    if (s.slug) { await load(true).catch(() => {}); if (watching === id && !box.hidden) open(s.slug, true); }
    return;
  }
  if (s.status === 'rejected') {
    say(scan ? 'This update didn’t go through' : 'We couldn’t add this one', esc(s.note || 'Google Maps didn’t show a business we can list for this link.') + (scan ? ' It doesn’t count toward your weekly updates.' : ''),
      `<p class="acts">${!scan && FIX.has(s.code || '') ? '<button type="button" class="call" data-fix>Fix it and send again</button>' : again}<a class="btn" href="/contact/?topic=${scan ? 'fix' : 'other'}&amp;business=${encodeURIComponent(NOW.name || '')}#support">Contact us</a></p>`);
    box.querySelector('[data-fix]')?.addEventListener('click', () => fix(s.code!, s.note || ''));
    return;
  }
  const stage = s.stage === 'building' ? 'building' : 'looking', slow = s.hold === 'cap' || s.hold === 'fail' ? 'queued' : s.tries ? 'night' : Date.now() / 1000 - s.created > 3600 ? 'slow' : '', now = [stage, slow, NOW.name, s.slug].join('|');
  if (box.dataset.stage !== now) { box.classList.remove('good'); box.innerHTML = waiting(s, stage, slow); box.dataset.stage = now; }
  // The wait is a good moment for the favor: a listed business already has its badge
  if (scan && s.slug && first) open(s.slug, true);
  if (!s.tries) later(polls < 20 ? 20000 : 60000);
}

// ---------- the badge favor ----------
type Look = 'light' | 'dark' | 'seal';
/** Its own badge file: changes from Featured to Top 10 by itself, so the words and the link around it must stay true either way */
const own = (r: Row) => r[3].startsWith('my/');
const badgeCode = (r: Row, look: Look) => {
  const alt = esc(own(r) ? `${r[1]} on ${BRAND}` : `${r[1]}, ${r[5] ? 'Top 10' : 'featured'} on ${BRAND}`), px = look === 'seal' ? [150, 150] : [300, 104];
  return `<a href="${SITE_URL}/${r[5] && !own(r) ? r[3] : 'pro/' + r[0]}/" target="_blank" rel="noopener" title="${alt}"><img src="${SITE_URL}/badges/${r[3]}/${look}.svg" alt="${alt}" width="${px[0]}" height="${px[1]}"></a>`;
};
const low = (t: string) => esc(t.toLowerCase().replace(/hvac/, 'HVAC'));
function favor(r: Row) {
  return `<section class="ocard favor" id="o-favor" aria-labelledby="o-fav-h"><div class="fv-b"><div class="ft"><img id="o-img" alt="Your badge"></div>` +
    `<div class="looks" role="group" aria-label="Badge style"><button type="button" data-look="dark">Dark</button><button type="button" data-look="light">Light</button><button type="button" data-look="seal">Round</button></div></div>` +
    `<div class="fv-t"><h2 id="o-fav-h">${r[5] ? 'Get your Top 10 badge' : 'Get your featured badge'}</h2>` +
    `<p>Add it to your website. It shows visitors you’re one of ${r[5] ? 'the 10 best' : 'our featured'} ${low(r[4])} in ${esc(r[2])} and <b>helps them choose you.</b></p>` +
    `<div class="acts"><button type="button" class="call" id="o-copy">${icon('copy')}<span>Copy my badge</span></button><a class="btn" id="o-mail">${icon('mail')}Email it to my web person</a></div>` +
    `<div class="paste" id="o-paste" tabindex="-1" hidden></div><p class="fine">Free and optional. It doesn’t change your ranking.${own(r) && !r[5] ? ' If you reach a Top 10, your badge changes by itself.' : ''}</p></div></section>`;
}
function wireFavor(r: Row) {
  const box = $('o-favor'), img = $('o-img') as HTMLImageElement, copy = $('o-copy'), paste = $('o-paste');
  let look: Look = 'dark';
  const draw = () => {
    img.src = `/badges/${r[3]}/${look}.svg`; img.width = look === 'seal' ? 130 : 280; img.parentElement!.classList.toggle('dk', look === 'light');
    box.querySelectorAll<HTMLElement>('[data-look]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === look)));
    ($('o-mail') as HTMLAnchorElement).href = `mailto:?subject=${encodeURIComponent(`Please add this badge to our website`)}&body=${encodeURIComponent(`Hi,\n\nCould you add our ${BRAND} badge to our website? The footer is a good spot. Just paste this code:\n\n${badgeCode(r, look)}\n\nThank you!`)}`;
    const t = paste.querySelector('textarea'); if (t) t.value = badgeCode(r, look);
  };
  box.querySelectorAll<HTMLElement>('[data-look]').forEach((b) => b.addEventListener('click', () => { look = b.dataset.look as Look; draw(); }));
  copy.addEventListener('click', async () => {
    const ok = await (navigator.clipboard ? navigator.clipboard.writeText(badgeCode(r, look)).then(() => true, () => false) : Promise.resolve(false));
    paste.innerHTML = `<b>${ok ? 'Copied, thank you! Paste it in your website’s footer:' : 'Copy this code and paste it in your website’s footer:'}</b><ul><li><b style="display:inline">WordPress:</b> Custom HTML block</li><li><b style="display:inline">Wix:</b> Add, Embed code, Embed HTML</li><li><b style="display:inline">Squarespace:</b> Code block</li><li><b style="display:inline">Anything else:</b> email it to your web person</li></ul>${ok ? '' : '<textarea readonly rows="3" aria-label="Badge code"></textarea>'}`;
    paste.hidden = false; draw(); const t = paste.querySelector('textarea'); if (t) t.select();
    copy.querySelector('span')!.textContent = ok ? 'Copied' : 'Copy my badge'; setTimeout(() => { copy.querySelector('span')!.textContent = 'Copy my badge'; }, 4000);
  });
  draw();
}

// ---------- start ----------
const addForm = root.querySelector<HTMLFormElement>('form[data-action=listing]');
if (addForm) {
  const link = addForm.elements.namedItem('link') as HTMLInputElement, paste = $('o-pastelink');
  // The Share button on phones copies the name together with the link: keep the link only
  const tidy = () => { const v = cleanLink(link.value); if (MAPS.test(v) && v !== link.value) link.value = v; };
  link.addEventListener('input', tidy);
  if (typeof navigator.clipboard?.readText === 'function') { paste.hidden = false; paste.addEventListener('click', () => navigator.clipboard.readText().then((t) => { link.value = t.trim().slice(0, 2000); tidy(); (MAPS.test(link.value) ? (addForm.elements.namedItem('email') as HTMLInputElement) : link).focus(); }, () => link.focus())); }
  email(addForm);
  const serve = document.getElementById('o-serve');
  const pick = serve ? wireServePick(serve, JSON.parse(serve.dataset.places || '[]')) : null;
  const syncArea = serve ? wireServeChoice(addForm, serve) : () => {};
  fix = (code, note) => {
    watching = ''; home(false); show('o-status', false); show('o-add', true); url('?add');
    link.value = code === 'link' ? '' : NOW?.link || '';
    if (code !== 'link') { addForm.querySelector<HTMLInputElement>('input[name=serviceArea][value=on]')!.checked = true; syncArea(); }
    const msg = addForm.querySelector<HTMLElement>('.cmsg')!; msg.textContent = note; msg.className = 'cmsg err';
    const f = (!link.value ? link : addForm.elements.namedItem('zip')) as HTMLInputElement;
    f.setAttribute('aria-invalid', 'true'); f.focus(); f.scrollIntoView({ block: 'center' });
  };
  wire(addForm, (a) => { if (a.id) { watch(a.id, true, { kind: 'listing', link: cleanLink(link.value) }); addForm.reset(); pick?.set({ cities: [], states: [] }); syncArea(); email(addForm); } else addForm.reset(); });
}
const p = new URLSearchParams(location.search);
if (p.get('id')) watch(p.get('id')!);
else if (p.get('b')) open(p.get('b')!);
else if (p.has('add')) { home(false); show('o-add', true); }
else {
  // Came back while something was still running: straight to its progress
  const s = saved();
  if (s && !s.done && Date.now() - s.t < 7 * 86400e3) watch(s.id, false, s); else last();
}
