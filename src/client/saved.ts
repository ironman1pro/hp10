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

function toggle(d: Saved) {
  if (LIST.some((x) => x.id === d.id)) LIST = LIST.filter((x) => x.id !== d.id);
  else LIST = [d, ...LIST].slice(0, MAX);
  store(LIST); sync();
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-save]');
  if (b) { e.preventDefault(); try { toggle(JSON.parse(b.dataset.save!)); } catch { /* ignore */ } return; }
  const rm = (e.target as Element).closest<HTMLButtonElement>('[data-unsave]');
  if (rm) { LIST = LIST.filter((x) => x.id !== rm.dataset.unsave); store(LIST); sync(); return; }
  if ((e.target as Element).closest('[data-clear-saved]')) { LIST = []; store(LIST); sync(); }
});
// Another tab changed the list
addEventListener('storage', (e) => { if (e.key === KEY) { LIST = load(); sync(); } });

let EMPTY: string | null = null;
const tel = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '');
function render() {
  const app = document.getElementById('saved-app');
  if (!app) return;
  EMPTY ??= app.innerHTML; // the empty state is in the page
  if (!LIST.length) { app.innerHTML = EMPTY; return; }
  // Same row as the Top 10 lists
  const stars = (r: number) => `<span class="stars" role="img" aria-label="${r.toFixed(1)} out of 5 stars"><i style="width:${Math.round((r / 5) * 1000) / 10}%"></i></span>`;
  const medal = (n: number) => `<span class="medal${n <= 3 ? ' m' + n : ''}" aria-hidden="true">${n}</span>`;
  const row = (x: Saved) => {
    const os = x.h !== undefined ? openState(x.h || null, x.tz || 'America/New_York') : null;
    // Older saved entries have no photo: use the trade's photo
    const svcPhoto = SERVICES.find((v) => v.title === x.s)?.photo.replace('.webp', '-480w.webp') || '';
    const img = x.i || x.f || svcPhoto;
    return '<li class="r">' +
      `<div class="r-ph"><a class="r-photo" href="${esc(x.u)}" tabindex="-1" aria-hidden="true">` +
        (img ? `<img src="${esc(img)}"${x.f && x.f !== img ? ` data-fallback="${esc(x.f)}"` : ''} width="320" height="240" alt="${esc(x.n)}" referrerpolicy="no-referrer" loading="lazy" decoding="async">` : '') +
        (x.k ? medal(x.k) : '') + '</a>' +
        `<button type="button" class="save" data-unsave="${esc(x.id)}" aria-pressed="true" aria-label="Remove ${esc(x.n)}">${svg('heart')}</button></div>` +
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
  app.innerHTML =
    `<div class="saved-tools"><p>${LIST.length} saved</p><button type="button" class="btn" data-clear-saved>Clear all</button></div>` +
    `<ol class="rows">${LIST.map(row).join('')}</ol>`;
  // Broken Google photo: fall back to the service photo
  app.querySelectorAll<HTMLImageElement>('img[data-fallback]').forEach((im) => im.addEventListener('error', () => { im.src = im.dataset.fallback!; im.removeAttribute('data-fallback'); }, { once: true }));
}


// ---------- light / dark switch (remembers the choice in this browser) ----------
const themeBtn = document.getElementById('theme-btn');
const isDark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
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
