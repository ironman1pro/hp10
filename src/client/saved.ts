// Shortlist (♡ Save). Saved pros live in this browser only (localStorage): no account, nothing sent anywhere.
import { svg } from '../lib/icons';
import { openState, type Week } from '../lib/hours';
import { SERVICES } from '../data/services';

interface Saved { id: string; n: string; u: string; r: number; v: number; p: string; w: string; s: string; c: string;
  k?: number; l?: string; z?: string; tz?: string; h?: Week | null; t?: string; i?: string; f?: string }
const KEY = 'hp10-saved', MAX = 20;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number) => n.toLocaleString('en-US');

function load(): Saved[] { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function store(list: Saved[]) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode: still works for this page view */ } }
let LIST = load();

// Keep saved entries fresh: when a page shows a saved business, update its details (photo, rank, hours...).
function refresh() {
  let changed = false;
  document.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((b) => {
    try {
      const d = JSON.parse(b.dataset.save!) as Saved, i = LIST.findIndex((x) => x.id === d.id);
      if (i >= 0 && JSON.stringify(LIST[i]) !== JSON.stringify(d)) { LIST[i] = d; changed = true; }
    } catch { /* ignore */ }
  });
  if (changed) store(LIST);
}

function sync() {
  const ids = new Set(LIST.map((x) => x.id));
  document.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((b) => {
    try {
      const d = JSON.parse(b.dataset.save!) as Saved, on = ids.has(d.id);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', `${on ? 'Remove' : 'Save'} ${d.n}`);
      const t = b.querySelector('span'); if (t) t.textContent = on ? 'Saved' : 'Save';
    } catch { /* bad data on one button */ }
  });
  const head = document.getElementById('head-saved'), n = document.getElementById('saved-n');
  if (head && n) { n.textContent = String(LIST.length); head.hidden = !LIST.length && location.pathname !== '/saved/'; }
  render();
}

function toggle(d: Saved, btn?: HTMLElement) {
  const adding = !LIST.some((x) => x.id === d.id), first = adding && !LIST.length;
  if (!adding) LIST = LIST.filter((x) => x.id !== d.id);
  else LIST = [d, ...LIST].slice(0, MAX);
  store(LIST); sync();
  if (adding) celebrate(btn, first);
}

// ---------- "where did it go?" ----------
// First save ever: a heart flies from the button to the ♥ in the navbar, which pops and says where saved pros live.
// Later saves: the navbar heart just pops. If the navbar is scrolled away, a small note at the top says where to look.
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.3-9C1.5 7.8 3.6 4.8 6.9 4.8c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.3 0 5.4 3 4.2 6.2C19.5 15.4 12 20 12 20z"/></svg>';
function pop(el: Element) { el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: reduce() ? 1 : 420, easing: 'ease-out' }); }
function note(html: string, anchor: HTMLElement | null) {
  document.querySelector('.save-tip')?.remove();
  const t = document.createElement('div');
  t.className = 'save-tip' + (anchor ? '' : ' floating'); t.setAttribute('role', 'status'); t.innerHTML = html;
  document.body.append(t);
  if (anchor) {
    const r = anchor.getBoundingClientRect();
    t.style.top = r.bottom + scrollY + 10 + 'px';
    t.style.left = Math.max(8, Math.min(r.left + r.width / 2 + scrollX - t.offsetWidth / 2, document.documentElement.clientWidth - t.offsetWidth - 8)) + 'px';
    t.style.setProperty('--arrow', r.left + r.width / 2 + scrollX - parseFloat(t.style.left) + 'px');
  }
  const bye = () => { t.classList.add('out'); setTimeout(() => t.remove(), 250); removeEventListener('scroll', onScroll); };
  const onScroll = () => { if (anchor) bye(); };
  setTimeout(bye, anchor ? 3500 : 4000);
  addEventListener('scroll', onScroll, { passive: true, once: true });
  t.addEventListener('click', bye);
}
function celebrate(btn: HTMLElement | undefined, first: boolean) {
  const target = document.getElementById('head-saved');
  const icon = target?.querySelector('svg');
  const tr = target?.getBoundingClientRect();
  const inView = !!tr && tr.bottom > 0 && tr.top < innerHeight && !target!.hidden;
  if (!first) { if (inView && icon) pop(icon); return; }
  const msg = inView ? '<b>Saved!</b> Your list lives here' : '<b>Saved!</b> Your list is under ♥ at the top &middot; <a href="/saved/">View</a>';
  const done = () => { if (inView && icon) pop(icon); note(msg, inView ? target! : null); };
  if (!btn || reduce()) { done(); return; }
  // The flying heart: from the button to the navbar heart (or the top of the screen), on a curved path
  const from = btn.getBoundingClientRect();
  const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2;
  const x1 = inView ? tr!.left + (icon ? icon.getBoundingClientRect().left - tr!.left + 10 : tr!.width / 2) : innerWidth / 2;
  const y1 = inView ? tr!.top + tr!.height / 2 : 0;
  const h = document.createElement('div'); h.className = 'fly-heart'; h.innerHTML = HEART;
  h.style.left = x0 - 14 + 'px'; h.style.top = y0 - 14 + 'px';
  document.body.append(h);
  const dx = x1 - x0, dy = y1 - y0, lift = Math.min(-60, dy * 0.25);
  h.animate([
    { transform: 'translate(0,0) scale(.6)', opacity: 0 },
    { transform: 'translate(0,-18px) scale(1.5)', opacity: 1, offset: .18 },
    { transform: `translate(${dx * 0.5}px,${dy * 0.5 + lift}px) scale(1.2)`, opacity: 1, offset: .6 },
    { transform: `translate(${dx}px,${dy}px) scale(.55)`, opacity: inView ? 1 : 0 },
  ], { duration: 900, easing: 'cubic-bezier(.45,0,.25,1)' }).finished.then(() => { h.remove(); done(); }, () => { h.remove(); done(); });
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-save]');
  if (b) { e.preventDefault(); try { toggle(JSON.parse(b.dataset.save!), b); } catch { /* ignore */ } return; }
  // Removing is two taps, so nobody removes a pro by mistake: the heart opens a small "Remove" button next to it
  const yes = (e.target as Element).closest<HTMLButtonElement>('[data-unsave-yes]');
  if (yes) { LIST = LIST.filter((x) => x.id !== yes.dataset.unsaveYes); store(LIST); sync(); return; }
  const rm = (e.target as Element).closest<HTMLButtonElement>('[data-unsave]');
  closeConfirms(rm?.parentElement || null);
  if (rm) {
    const box = rm.parentElement!, open = box.querySelector('.unsave');
    if (open) { open.remove(); return; }
    box.insertAdjacentHTML('beforeend', `<button type="button" class="unsave" data-unsave-yes="${esc(rm.dataset.unsave)}">Remove</button>`);
    (box.querySelector('.unsave') as HTMLButtonElement).focus();
    return;
  }
  const clr = (e.target as Element).closest<HTMLButtonElement>('[data-clear-saved]');
  if (clr) {
    if (clr.dataset.sure) { LIST = []; store(LIST); sync(); return; }
    clr.dataset.sure = '1'; clr.textContent = 'Yes, clear all'; clr.classList.add('danger');
    setTimeout(() => { if (clr.isConnected) { delete clr.dataset.sure; clr.textContent = 'Clear all'; clr.classList.remove('danger'); } }, 4000);
  }
});
const closeConfirms = (keep: Element | null) => document.querySelectorAll('.unsave').forEach((x) => { if (x.parentElement !== keep) x.remove(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeConfirms(null); });
// Another tab changed the list
addEventListener('storage', (e) => { if (e.key === KEY) { LIST = load(); sync(); } });

// ---------- sharing a shortlist ----------
// The link carries the pros' page names (/saved/?s=name-city-st,...). Whoever opens it sees those pros, loaded from
// their pages on this site, and can save any of them. Nothing is stored on a server.
const slugOf = (x: Saved) => (x.u.match(/^\/pro\/([a-z0-9-]+)\/$/) || [])[1] || '';
const shareUrl = () => `${location.origin}/saved/?s=${LIST.map(slugOf).filter(Boolean).join(',')}`;
let SHARED: Saved[] | null = null;
async function loadShared() {
  const slugs = (new URLSearchParams(location.search).get('s') || '').split(',').filter((x) => /^[a-z0-9-]{3,120}$/.test(x)).slice(0, MAX);
  if (!slugs.length || location.pathname !== '/saved/') return;
  const app = document.getElementById('saved-app');
  if (app) app.innerHTML = '<p class="muted" style="padding:24px 0">Loading the shared list…</p>';
  const got = await Promise.all(slugs.map(async (sl) => {
    try {
      const html = await (await fetch(`/pro/${sl}/`)).text();
      const el = new DOMParser().parseFromString(html, 'text/html').querySelector<HTMLElement>('[data-save]');
      return el ? (JSON.parse(el.dataset.save!) as Saved) : null;
    } catch { return null; }
  }));
  SHARED = got.filter((x): x is Saved => !!x);
  const h = document.querySelector('.page-head .title'); if (h) h.textContent = 'Shared shortlist';
  const lead = document.querySelector('.page-head .lead'); if (lead) lead.textContent = 'Home pros someone picked for you on HomePros10. Save any of them to your own list on this device.';
  render();
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-save-all]');
  if (!b || !SHARED) return;
  const ids = new Set(LIST.map((x) => x.id));
  LIST = [...SHARED.filter((x) => !ids.has(x.id)), ...LIST].slice(0, MAX);
  store(LIST); sync();
});

let EMPTY: string | null = null;
const tel = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '');
function render() {
  const app = document.getElementById('saved-app');
  if (!app) return;
  EMPTY ??= app.innerHTML; // the empty state is in the page
  if (!LIST.length && !SHARED) { app.innerHTML = EMPTY; return; }
  // Same row as the Top 10 lists
  const stars = (r: number) => `<span class="stars" role="img" aria-label="${r.toFixed(1)} out of 5 stars"><i style="width:${Math.round((r / 5) * 1000) / 10}%"></i></span>`;
  const row = (x: Saved, shared = false) => {
    const os = x.h !== undefined ? openState(x.h || null, x.tz || 'America/New_York') : null;
    // Older saved entries have no photo: use the trade's photo
    const svcPhoto = SERVICES.find((v) => v.title === x.s)?.photo.replace('.webp', '-480w.webp') || '';
    const img = x.i || x.f || svcPhoto;
    return '<li class="r">' +
      `<div class="r-ph"><a class="r-photo" href="${esc(x.u)}" tabindex="-1" aria-hidden="true">` +
        (img ? `<img src="${esc(img)}"${x.f && x.f !== img ? ` data-fallback="${esc(x.f)}"` : ''} width="320" height="240" alt="${esc(x.n)}" referrerpolicy="no-referrer" loading="lazy" decoding="async">` : '') +
        '</a>' +
        (shared
          ? `<button type="button" class="save" data-save="${esc(JSON.stringify(x))}" aria-pressed="${LIST.some((y) => y.id === x.id)}" aria-label="Save ${esc(x.n)}">${svg('heart')}</button></div>`
          : `<button type="button" class="save" data-unsave="${esc(x.id)}" aria-pressed="true" aria-label="Remove ${esc(x.n)}">${svg('heart')}</button></div>`) +
      '<div class="r-body">' +
        `<h2><a href="${esc(x.u)}">${esc(x.n)}</a></h2>` +
        `<div class="meta">${stars(x.r)}<b>${x.r.toFixed(1)}</b><span>${fmt(x.v)} reviews</span></div>` +
        '<div class="r-tags">' +
          (os ? `<span class="status ${os.cls}">${esc(os.txt)}</span>` : '') +
          (x.k && x.l ? `<span class="tag tag-spec">#${x.k} ${esc(x.l)}</span>` : `<span class="tag">${esc(x.s)} \u00b7 ${esc(x.c)}</span>`) +
          (x.t && !/specialist/.test(x.t) ? `<span class="tag">${esc(x.t)}</span>` : '') +
          (x.z ? `<span class="tag">${svg('pin')}${esc(x.c.split(',')[0])} \u00b7 ${esc(x.z)}</span>` : '') +
        '</div>' +
      '</div>' +
      '<div class="r-actions">' +
        `<a class="call" href="${tel(x.p)}" aria-label="Call ${esc(x.n)}, ${esc(x.p)}">${svg('phone')}<span>Call</span><small>${esc(x.p)}</small></a>` +
        `<a class="btn r-more" href="${esc(x.u)}">View details${svg('next')}</a>` +
      '</div></li>';
  };
  if (SHARED) {
    const mine = new Set(LIST.map((x) => x.id)), all = SHARED.length && SHARED.every((x) => mine.has(x.id));
    app.innerHTML =
      `<div class="shared-box"><div><b>A shortlist was shared with you</b><p>${SHARED.length} pro${SHARED.length === 1 ? '' : 's'}. Tap the heart to keep any of them on your own list.</p></div>` +
      `<div class="shared-acts"><button type="button" class="btn" data-save-all${all ? ' disabled' : ''}>${svg(all ? 'check' : 'heart')}<span>${all ? 'All saved' : 'Save all'}</span></button>` +
      `<a class="btn" href="/saved/">My list${LIST.length ? ` (${LIST.length})` : ''}</a></div></div>` +
      `<ol class="rows">${SHARED.map((x) => row(x, true)).join('')}</ol>`;
  } else {
    app.innerHTML =
      `<div class="saved-tools"><p>${LIST.length} saved</p><span class="saved-acts">` +
      `<button type="button" class="btn share-btn" data-share="My shortlist of home pros" data-share-url="${esc(shareUrl())}" aria-haspopup="menu">${svg('share')}<span>Share list</span></button>` +
      `<button type="button" class="btn" data-clear-saved>Clear all</button></span></div>` +
      `<ol class="rows">${LIST.map((x) => row(x)).join('')}</ol>`;
  }
  // Broken Google photo: fall back to the service photo
  app.querySelectorAll<HTMLImageElement>('img[data-fallback]').forEach((im) => im.addEventListener('error', () => { im.src = im.dataset.fallback!; im.removeAttribute('data-fallback'); }, { once: true }));
}


// ---------- light / dark switch: light by default, remembers the choice in this browser ----------
const themeBtn = document.getElementById('theme-btn');
const isDark = () => document.documentElement.dataset.theme === 'dark'; // light is the default
const labelTheme = () => themeBtn?.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
themeBtn?.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('hp10-theme', next); } catch { /* private mode */ }
  labelTheme();
});
labelTheme();

refresh();
sync();
loadShared();
