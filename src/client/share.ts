// Share buttons ([data-share]). On phones and tablets: the device's own share sheet (WhatsApp, Messages, Facebook...).
// On computers: a small menu with Copy link, WhatsApp, Facebook, X and Email. No third-party scripts, no tracking.
import { svg } from '../lib/icons';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const canonical = () => (document.querySelector('link[rel=canonical]') as HTMLLinkElement | null)?.href || location.href.split('#')[0];
const touch = () => matchMedia('(pointer:coarse)').matches;

let open: { menu: HTMLElement; btn: HTMLElement } | null = null;
function close(focusBtn = false) {
  if (!open) return;
  open.menu.remove(); open.btn.setAttribute('aria-expanded', 'false');
  if (focusBtn) open.btn.focus();
  open = null;
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers */ }
  const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
  document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ }
  t.remove(); return ok;
}

function flash(btn: HTMLElement, text: string) {
  const span = btn.querySelector('span'); if (!span) return;
  const was = span.textContent; span.textContent = text; btn.classList.add('done');
  setTimeout(() => { span.textContent = was; btn.classList.remove('done'); }, 2000);
}

function menu(btn: HTMLElement, text: string, url: string) {
  close();
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  const items: [string, string, string][] = [
    ['link', 'Copy link', ''],
    ['chat', 'WhatsApp', `https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`],
    ['fb', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['xlogo', 'X', `https://x.com/intent/post?text=${t}&url=${u}`],
    ['mail', 'Email', `mailto:?subject=${t}&body=${encodeURIComponent(text + '\n\n' + url)}`],
  ];
  const m = document.createElement('div');
  m.className = 'share-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map(([ic, label, href]) => href
    ? `<a role="menuitem" href="${esc(href)}" ${href.startsWith('mailto:') ? '' : 'target="_blank" rel="noopener"'}>${svg(ic)}${label}</a>`
    : `<button type="button" role="menuitem" data-copy-link>${svg(ic)}<span>${label}</span></button>`).join('');
  document.body.append(m);
  // Below the button, kept on screen
  const r = btn.getBoundingClientRect(), w = m.offsetWidth;
  const left = Math.max(8, Math.min(r.left + scrollX, scrollX + document.documentElement.clientWidth - w - 8));
  const below = r.bottom + m.offsetHeight + 8 < innerHeight;
  m.style.left = left + 'px';
  m.style.top = (below ? r.bottom + scrollY + 6 : r.top + scrollY - m.offsetHeight - 6) + 'px';
  btn.setAttribute('aria-expanded', 'true');
  open = { menu: m, btn };
  m.addEventListener('click', async (e) => {
    const c = (e.target as Element).closest('[data-copy-link]') as HTMLElement | null;
    if (c) { const ok = await copy(url); flash(c, ok ? 'Link copied' : 'Could not copy'); setTimeout(() => close(true), 900); return; }
    if ((e.target as Element).closest('a')) setTimeout(() => close(), 50);
  });
  (m.querySelector('[role=menuitem]') as HTMLElement).focus();
}

/** Share a page: native share sheet on touch devices, else the menu. url defaults to the page's canonical URL. */
export async function share(btn: HTMLElement, text: string, url = canonical()) {
  if (touch() && navigator.share) {
    try { await navigator.share({ title: text, text, url }); } catch { /* cancelled */ }
    return;
  }
  if (open?.btn === btn) { close(true); return; }
  menu(btn, text, url);
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-share]');
  if (b) { e.preventDefault(); share(b, b.dataset.share || document.title, b.dataset.shareUrl || undefined); return; }
  if (open && !open.menu.contains(e.target as Node)) close();
});
document.addEventListener('keydown', (e) => {
  if (!open) return;
  if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const items = [...open.menu.querySelectorAll<HTMLElement>('[role=menuitem]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  }
});
addEventListener('resize', () => close());
