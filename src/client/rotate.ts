// Real photos on the home, state, city and neighborhood pages (picSlot in src/lib/render.ts).
// Calm on purpose: every few seconds ONE slot that is on screen fades (about 1s) to its next photo.
// The next photo is downloaded and decoded first, so there is never a blank flash. Nothing moves
// while the tab is in the background, and nothing moves at all for visitors who prefer reduced motion.
type Pic = { b: string; n: string; p: string };
const slots = [...document.querySelectorAll<HTMLElement>('[data-rot]')];
if (slots.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const seen = new Set<HTMLElement>(), at = new Map<HTMLElement, number>();
  const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target as HTMLElement) : seen.delete(e.target as HTMLElement))), { threshold: 0.5 });
  slots.forEach((s) => io.observe(s));
  let turn = 0, busy = false;
  setInterval(() => {
    if (busy || document.hidden || !seen.size) return;
    const list = slots.filter((s) => seen.has(s)), el = list[turn++ % list.length];
    let pics: Pic[]; try { pics = JSON.parse(el.dataset.rot || '[]'); } catch { return; }
    if (pics.length < 2) return;
    const i = ((at.get(el) ?? 0) + 1) % pics.length, p = pics[i], [w1, w2] = (el.dataset.w || '320,800').split(',');
    const old = el.querySelector('img'); if (!old) return;
    const img = old.cloneNode() as HTMLImageElement;
    img.removeAttribute('fetchpriority'); img.loading = 'eager';
    img.srcset = `${p.b}-${w1}.webp ${w1}w, ${p.b}-${w2}.webp ${w2}w`; img.src = `${p.b}-${w1}.webp`; img.alt = 'Photo from ' + p.n;
    img.classList.add('rot-in');
    busy = true; at.set(el, i);
    img.decode().then(() => {
      old.after(img);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
      const cap = el.querySelector('.pcap'); if (cap) cap.textContent = `${p.n} \u00b7 ${p.p}`;
      setTimeout(() => { old.remove(); img.classList.remove('rot-in', 'on'); busy = false; }, 1100);
    }).catch(() => { busy = false; }); // a photo that won't load is skipped
  }, 3000);
}
