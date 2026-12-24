// The owners' page (/free-listing/): find a business, see its details, scan it again, add a new one, get the badge.
// Light on purpose: searching and details come from static files. Only picking a business (scans left) and sending a form ask the server.
import { wire } from './forms';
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
function home(on: boolean) { show('o-home', on); show('o-band', on); show('o-status', false); show('o-biz', false); show('o-add', false); if (on) res.innerHTML = ''; }

// ---------- one business ----------
type Facts = { phone: string; hours: string[]; address: string; site: string; rating: string; reviews: string; checked: string; photo: string };
/** What customers see, read from the public page itself, so this can never disagree with it. */
async function facts(slug: string): Promise<Facts | null> {
  const r = await fetch(`/pro/${slug}/`, { cache: 'no-cache' }).catch(() => null);
  if (!r?.ok) return null;
  const d = new DOMParser().parseFromString(await r.text(), 'text/html'), text = (s: string) => d.querySelector(s)?.textContent?.trim() || '';
  const lines = (n: number) => [...(d.querySelectorAll('.pro-card .pc-row')[n]?.querySelectorAll('.pc-line') || [])].map((x) => x.textContent!.trim());
  let site = '';
  try { site = new URL(d.querySelector('.pc-quick a[rel*=nofollow]')?.getAttribute('href') || '').hostname.replace(/^www\./, ''); } catch { /* no website */ }
  const photo = d.querySelector('.gal-main')?.getAttribute('data-main') || '';
  return { phone: text('.pro-card .call small'), hours: lines(0), address: lines(1).join(', '), site, rating: text('.pro-head .meta b'), reviews: text('.pro-head .meta b + span'), checked: text('.pro-fine time'),
    photo: photo.startsWith('https://photos.homepros10.com/') ? photo : '' }; // only the business's own photo
}
function paintFacts(f: Facts | null) {
  const box = document.getElementById('o-facts'); if (!box) return;
  if (!f) { box.innerHTML = '<p>The details couldn’t load. Please reload the page.</p>'; return; }
  const row = (k: string, v: string) => `<div><dt>${k}</dt><dd>${v || '<em>Not on Google</em>'}</dd></div>`;
  box.innerHTML = `<dl class="facts">${row('Phone', esc(f.phone))}${row('Hours', f.hours.map((h) => `<span>${esc(h)}</span>`).join(''))}${row('Address', esc(f.address))}${row('Website', esc(f.site))}</dl>`;
  if (f.checked) $('o-checked').textContent = `Checked on Google ${f.checked}. We check every week.`;
  if (f.rating) $('o-rate').innerHTML = `<span class="stars" aria-hidden="true"><i style="width:${Number(f.rating) * 20}%"></i></span><b>${esc(f.rating)}</b> <span>${esc(f.reviews)}</span>`;
  if (f.photo) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onload = () => { const ph = $('o-photo'); ph.append(i); ph.hidden = false; }; i.src = f.photo; }
}
async function open(slug: string, status = false) {
  const all = await load().catch(() => null), r = all?.find((x) => x[0] === slug);
  if (!r) { if (!status) { home(true); input.focus(); } return; }
  res.innerHTML = ''; input.value = '';
  show('o-home', false); show('o-band', false); show('o-add', false); if (!status) { show('o-status', false); url('?b=' + slug); }
  const box = $('o-biz'); box.hidden = false;
  const support = `/contact/?topic=fix&business=${encodeURIComponent(r[1])}&page=${encodeURIComponent(`${location.origin}/pro/${slug}/`)}#support`;
  box.innerHTML = status ? favor(r) : `<header class="ocard lst"><div class="lst-ph" id="o-photo" hidden></div><div class="lst-in">` +
    `<p class="lst-tag">${icon('check')}${r[5] ? `#${r[5]} of the 10 best ${low(r[4])} in ${esc(r[2])}` : `Listed on ${BRAND}`}</p>` +
    `<h1>${esc(r[1])}</h1><p class="lst-meta"><span id="o-rate"></span><span>${esc(r[4])} in ${esc(r[2])}</span></p>` +
    `<div class="lst-go"><a class="btn" href="/pro/${esc(slug)}/">See my page</a><button type="button" class="textbtn" data-again>Not my business</button></div></div></header>` +
    `<div class="own-grid"><section class="ocard"><h2>What customers see</h2><p id="o-checked">Copied from Google every week.</p><div id="o-facts"><p>Loading…</p></div><p class="fix-help">Wrong address or service? <a href="${esc(support)}">Contact us</a></p></section>` +
    `<section class="ocard"><h2>Something wrong?</h2><p>Fix it in two steps.</p><ol class="fix"><li><b>Change it on Google</b><p>We copy your details from there.</p><a class="btn" href="https://business.google.com/" target="_blank" rel="noopener">Open my Google profile</a></li>` +
    `<li><b>Update your page here</b><p>It takes about 10 minutes.</p><div id="o-scan-slot">${LIVE ? '' : `<a class="call" href="${esc(support)}">Ask us to update it</a>`}</div></li></ol></section></div>${favor(r)}`;
  wireFavor(r);
  if (status) return;
  facts(slug).then((f) => { if (new URLSearchParams(location.search).get('b') === slug) paintFacts(f); });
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
  fetch('/api/forms/scan?b=' + slug).then((r) => (r.ok ? r.json() : null)).then((s: Left | null) => { if (!s) return; if (s.active) { watch(s.active); return; } paint(s); }).catch(() => {});
  wire(form, (a) => { if (a.id) watch(a.id, true); }, (a) => { if (a.next) paint({ left: 0, next: a.next }); });
}

// ---------- progress of a scan or a new listing ----------
type State = { kind: 'scan' | 'listing'; status: string; slug?: string; business?: string; note?: string; tries: number; created: number };
let polls = 0, watching = '';
async function watch(id: string, focus = false) {
  watching = id; polls = 0; url('?id=' + id);
  try { localStorage.setItem('hp10-listing', id); } catch { /* private mode */ }
  await step(id, true); if (focus) go($('o-status'));
}
async function step(id: string, first = false) {
  if (watching !== id) return;
  const box = $('o-status'), again = '<button type="button" class="btn" data-again>Back to search</button>';
  const say = (h: string, p: string, more = '', good = false) => { box.classList.toggle('good', good); box.innerHTML = `<h2>${h}</h2><p>${p}</p>${more}`; };
  const later = (ms: number) => { if (polls++ >= 90) return; const next = () => { if (document.hidden) document.addEventListener('visibilitychange', next, { once: true }); else step(id); }; setTimeout(next, ms); };
  if (first) { home(false); box.hidden = false; say('Checking…', ''); }
  const r = await fetch('/api/forms/listing?id=' + encodeURIComponent(id), { cache: 'no-store' }).catch(() => null);
  if (watching !== id) return;
  if (r?.status === 404) { say('We can’t find that request', 'Requests are kept for 180 days. You can start again.', `<p class="acts">${again}</p>`); return; }
  if (!r?.ok) { if (first) say('We couldn’t check right now', 'Your request is safe. This page tries again by itself.'); later(60000); return; }
  const s = (await r.json()) as State, scan = s.kind === 'scan', page = s.slug ? `<a class="call" href="/pro/${esc(s.slug)}/">See my page</a>` : '';
  if (s.status === 'live') {
    delete box.dataset.stage;
    say(scan ? 'Your page is up to date' : `${esc(s.business)} is listed`, scan ? esc(s.note) : 'We’ll keep it up to date from Google every week.', `<p class="acts">${page}${again}</p>`, true);
    if (!first) go(box);
    if (s.slug) { await load(true).catch(() => {}); open(s.slug, true); }
    return;
  }
  if (s.status === 'rejected') {
    const biz = s.business || '';
    say(scan ? 'This update didn’t go through' : 'We couldn’t add this one', esc(s.note || 'Google Maps didn’t show a business we can list for this link.') + (scan ? ' It doesn’t count toward your weekly updates.' : ''),
      `<p class="acts">${again}<a class="btn" href="/contact/?topic=${scan ? 'fix' : 'other'}&amp;business=${encodeURIComponent(biz)}#support">Contact us</a></p>`);
    return;
  }
  // A new listing: a link to keep right away, and the page's own address as soon as the business is saved (minutes before it opens)
  if (!scan && !s.tries) {
    const stage = s.slug ? 'saved' : Date.now() / 1000 - s.created > 3600 ? 'slow' : 'sent';
    if (first || box.dataset.stage !== stage) {
      box.dataset.stage = stage;
      const link = s.slug ? `${location.origin}/pro/${s.slug}/` : `${location.origin}/free-listing/?id=${id}`;
      say(s.slug ? `${esc(s.business)} is added` : 'Got it. Your page is on its way',
        s.slug ? 'This is your page. It opens in a few minutes.' : stage === 'slow' ? 'This is taking longer than usual. It’s still in line, and it should be done by tomorrow. No need to send it again.' : 'It’s usually live within an hour.',
        `<label class="keep"><span>${s.slug ? 'Your page' : 'Save this link. It shows your page as soon as it’s ready.'}</span><span class="keep-row"><input readonly value="${esc(link)}" aria-label="Your link"><button type="button" class="btn" data-copylink>${icon('copy')}<span>Copy</span></button></span></label>`, !!s.slug);
    }
    later(polls < 40 ? 30000 : 60000);
    return;
  }
  if (first || s.tries) {
    const slow = s.tries > 0 || Date.now() / 1000 - s.created > 1800;
    say(scan ? 'Updating your page' : 'We’re adding your business',
      s.tries ? 'Google didn’t answer the first time. We’ll try again tonight, so there’s nothing you need to do.' : slow ? 'This is taking longer than usual. It’s still in line, so there’s no need to send it again.' : 'Usually about 10 minutes. You can leave this page open or come back later.',
      `<ol class="prog"><li class="ok">Request received</li><li class="now">${scan ? 'Copying from Google' : 'Building your page from Google'}</li><li>Done</li></ol>`);
    // The wait is a good moment for the favor: a listed business already has its badge
    if (scan && s.slug && first) open(s.slug, true);
  }
  if (!s.tries) later(30000);
}

// ---------- the badge favor ----------
type Look = 'light' | 'dark' | 'seal';
const badgeCode = (r: Row, look: Look) => {
  const alt = esc(`${r[1]}, ${r[5] ? 'Top 10' : 'featured'} on ${BRAND}`), px = look === 'seal' ? [150, 150] : [300, 104];
  return `<a href="${SITE_URL}/${r[5] ? r[3] : 'pro/' + r[0]}/" target="_blank" rel="noopener" title="${alt}"><img src="${SITE_URL}/badges/${r[3]}/${look}.svg" alt="${alt}" width="${px[0]}" height="${px[1]}"></a>`;
};
const low = (t: string) => esc(t.toLowerCase().replace(/hvac/, 'HVAC'));
function favor(r: Row) {
  return `<section class="ocard favor" id="o-favor" aria-labelledby="o-fav-h"><div class="fv-b"><div class="ft"><img id="o-img" alt="Your badge"></div>` +
    `<div class="looks" role="group" aria-label="Badge style"><button type="button" data-look="dark">Dark</button><button type="button" data-look="light">Light</button><button type="button" data-look="seal">Round</button></div></div>` +
    `<div class="fv-t"><h2 id="o-fav-h">Could you do us a small favor?</h2>` +
    `<p>Add this badge to your website. It helps neighbors find us, and it helps you: ${r[5] ? `visitors see you’re one of the 10 best ${low(r[4])} in ${esc(r[2])}.` : 'visitors see you’re listed in an independent directory.'}</p>` +
    `<div class="acts"><button type="button" class="call" id="o-copy">${icon('copy')}<span>Copy my badge</span></button><a class="btn" id="o-mail">${icon('mail')}Email it to my web person</a></div>` +
    `<div class="paste" id="o-paste" tabindex="-1" hidden></div><p class="fine">Optional. It doesn’t change your ranking.</p></div></section>`;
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
if (addForm) wire(addForm, (a) => { if (a.id) watch(a.id, true); else addForm.reset(); });
const p = new URLSearchParams(location.search);
if (p.get('id')) watch(p.get('id')!);
else if (p.get('b')) open(p.get('b')!);
else if (p.has('add')) { home(false); show('o-add', true); }
else {
  let last = ''; try { last = localStorage.getItem('hp10-listing') || ''; } catch { /* private mode */ }
  if (/^[0-9a-f-]{36}$/.test(last)) $('o-alt').insertAdjacentHTML('beforeend', ` · <a href="?id=${last}">Check my last request</a>`);
}
