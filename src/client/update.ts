// /update-business/: find your page, see what customers see, copy the latest details from Google, get the badge.
// Light on purpose: searching and details come from static files. Only picking a business (updates left) and sending a form ask the server.
import { wire } from './forms';
import { progress, lastRequest, rememberEmail, esc, icon } from './progress';
import { rotateSlots } from './rotate';
import { BRAND, SITE_URL } from '../config';

const $ = (id: string) => document.getElementById(id)!;
const root = $('own'), LIVE = !!root.dataset.live, MAX = Number(root.dataset.max);
const show = (id: string, on: boolean) => { document.documentElement.classList.remove('own-go'); $(id).hidden = !on; };
const url = (q: string) => history.replaceState(null, '', location.pathname + q);

// ---------- search ----------
// [slug, name, place, badge key, title, rank]. Rank 0 = listed, not on a Top 10.
type Row = [string, string, string, string, string, number];
let rows: Promise<Row[]> | null = null;
const load = (fresh = false) => (rows = !fresh && rows ? rows : fetch('/badges/businesses.json', fresh ? { cache: 'no-cache' } : {}).then((r): Promise<Row[]> => { if (!r.ok) throw 0; return r.json(); }).catch((e) => { rows = null; throw e; }));
const input = $('o-q') as HTMLInputElement, res = $('o-res');
const addRow = `<li><a class="add" href="/for-business/">${icon('plus')}<span>Add my business</span></a></li>`;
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
  if (t.closest('[data-again]')) { home(true); url(''); input.value = ''; window.scrollTo({ top: 0 }); input.focus(); }
});
/** The start (search) or one of the steps: only one thing on screen at a time. */
function home(on: boolean) { show('o-home', on); show('o-band', on); show('o-status', false); show('o-biz', false); if (on) { res.innerHTML = ''; last(); } }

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
  if (!r) {
    if (status) return;
    home(true);
    // Added minutes ago: it has a page, and joins the search with the next rebuild of the site
    if ((await fetch(`/new/${encodeURIComponent(slug)}/`, { redirect: 'manual' }).catch(() => null))?.status === 200) { res.innerHTML = '<li class="none"><b>Your page is brand new.</b>It already shows your latest details from Google. You can update it here in a few hours.</li>'; return; }
    input.focus(); return;
  }
  res.innerHTML = ''; input.value = '';
  show('o-home', false); show('o-band', false); if (!status) { show('o-status', false); url('?b=' + slug); }
  const box = $('o-biz'); box.hidden = false;
  const support = `/contact/?topic=fix&business=${encodeURIComponent(r[1])}&page=${encodeURIComponent(`${location.origin}/pro/${slug}/`)}#support`;
  box.innerHTML = status ? favor(r) : `<header class="ocard lst"><div class="lst-ph" id="o-photo"></div><div class="lst-in">` +
    `<p class="lst-tag">${icon('check')}${r[5] ? `#${r[5]} of the 10 best ${low(r[4])} in ${esc(r[2])}` : `Listed on ${BRAND}`}</p>` +
    `<h1>${esc(r[1])}</h1><p class="lst-meta"><span id="o-rate"></span><span>${esc(r[4])} in ${esc(r[2])}</span></p>` +
    `<div class="lst-go"><a class="btn" href="/pro/${esc(slug)}/">See my page</a><button type="button" class="textbtn" data-again>Not my business</button></div></div></header>` +
    `<div class="own-grid"><section class="ocard"><h2>What customers see</h2><p id="o-checked">Copied from Google every week.</p><div id="o-facts"><p>Loading…</p></div></section>` +
    `<section class="ocard"><h2>Something wrong?</h2><p>Fix it in two steps.</p><ol class="fix"><li><b>Change it on Google</b><p>Phone, hours, address, service, photos: we copy it all from there.</p><a class="btn" href="https://business.google.com/" target="_blank" rel="noopener">Open my Google profile</a></li>` +
    `<li><b>Update your page here</b><p>It takes about 5 minutes.</p><div id="o-scan-slot">${LIVE ? '' : `<a class="call" href="${esc(support)}">Ask us to update it</a>`}</div></li></ol><p class="fix-help">Updated it and something is still wrong? <a href="${esc(support)}">Contact us</a></p></section></div>${favor(r)}`;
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
  fetch('/api/forms/scan?b=' + slug).then((r) => (r.ok ? r.json() : null)).then((s: Left | null) => { if (!s) return; if (s.active) { P.watch(s.active, { kind: 'scan', slug }); return; } paint(s); }).catch(() => {});
  rememberEmail(form);
  wire(form, (a) => { if (a.id) P.watch(a.id, { kind: 'scan', slug }); }, (a) => { if (a.next) paint({ left: 0, next: a.next }); });
}

// ---------- progress of an update ----------
const P = progress({ box: $('o-status'), again: 'Back to search', restart: () => input.focus({ preventScroll: true }),
  only: (on) => { home(!on); show('o-status', on); if (!on) window.scrollTo({ top: 0 }); },
  done: (s) => { if (s.slug) load(true).then(() => open(s.slug!, true)).catch(() => {}); } });
/** Under the search: a way back to the last update */
function last() {
  const s = lastRequest(), box = $('o-last'); box.hidden = !s || s.kind !== 'scan'; if (box.hidden) return;
  const n = s!.name ? `<b>${esc(s!.name)}</b>` : 'Your business';
  box.innerHTML = s!.done ? `<a href="${s!.slug ? `?b=${esc(s!.slug)}` : `?id=${s!.id}`}"><span>${n}: open my page</span></a>` : `<a href="?id=${s!.id}"><i class="spin" aria-hidden="true"></i><span>${n} is updating. See progress</span></a>`;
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
const p = new URLSearchParams(location.search);
if (p.get('id')) P.watch(p.get('id')!, { kind: 'scan' });
else if (p.get('b')) open(p.get('b')!);
else last();
