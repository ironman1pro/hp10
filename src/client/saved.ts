// Shortlist (♡ Save). Saved pros live in this browser only (localStorage): no account, nothing sent anywhere.
import { svg } from '../lib/icons';

interface Saved { id: string; n: string; u: string; r: number; v: number; p: string; w: string; s: string; c: string }
const KEY = 'hp10-saved', MAX = 20;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number) => n.toLocaleString('en-US');

function load(): Saved[] { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function store(list: Saved[]) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode: still works for this page view */ } }
let LIST = load();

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
  const best = (f: (x: Saved) => number) => Math.max(...LIST.map(f));
  const bestR = best((x) => x.r), bestV = best((x) => x.v);
  const many = LIST.length > 1;
  const star = (on: boolean) => (many && on ? ' class="best" title="Best of your saved pros"' : '');
  app.innerHTML =
    `<div class="saved-tools"><p>${LIST.length} saved${LIST.length === 1 ? '. Save one more to compare.' : ''}</p><button type="button" class="btn" data-clear-saved>Clear all</button></div>` +
    '<ul class="cmp">' + LIST.map((x) =>
      '<li class="cmp-card">' +
        `<h2><a href="${esc(x.u)}">${esc(x.n)}</a></h2>` +
        `<p class="cmp-sub">${esc(x.s)} \u00b7 ${esc(x.c)}</p>` +
        '<dl>' +
          `<div><dt>Rating</dt><dd${star(x.r === bestR)}>${x.r.toFixed(1)}</dd></div>` +
          `<div><dt>Reviews</dt><dd${star(x.v === bestV)}>${fmt(x.v)}</dd></div>` +
          `<div><dt>Website</dt><dd>${x.w ? `<a href="${esc(x.w)}" target="_blank" rel="nofollow noopener">Visit</a>` : '<span class="cmp-none">None listed</span>'}</dd></div>` +
        '</dl>' +
        `<a class="call" href="${tel(x.p)}" aria-label="Call ${esc(x.n)}, ${esc(x.p)}">${svg('phone')}<span>Call</span></a>` +
        `<p class="cmp-foot"><a href="${esc(x.u)}">Details</a><button type="button" class="rm" data-unsave="${esc(x.id)}">Remove</button></p>` +
      '</li>').join('') + '</ul>';
}

sync();
