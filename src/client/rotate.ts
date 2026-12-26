// Real photos on the home, state, city and neighborhood pages (picSlot in src/lib/render.ts) and in the service popup (finder.ts).
// Calm on purpose: every few seconds ONE slot that is on screen fades (about half a second) to its next photo.
// The next photo is downloaded and decoded first, so there is never a blank flash. Nothing moves
// while the tab is in the background, and nothing moves at all for visitors who prefer reduced motion.
type Pic = { b: string; n: string; p: string; k?: number; o?: string }; // o: which part to keep when cropped, k: 1 = known sharp (width recorded when stored)
// Sharp enough: the file the browser picked (e.g. "...-800.webp") really is that wide. A small original isn't enlarged
// when stored, so a narrower file means a low-res photo.
const sharp = (img: HTMLImageElement) => {
  const m = /-(\d+)\.webp$/.exec(img.currentSrc || img.src);
  return !!img.naturalWidth && (!m || img.naturalWidth >= +m[1] - 8);
};
let slots: HTMLElement[] = [];
let add = (_: HTMLElement[]) => {};
/** Start fading photo slots that were added after the page loaded (the service popup). */
export const rotateSlots = (els: HTMLElement[]) => add(els);
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const at = new WeakMap<HTMLElement, number>(), bad = new Set<string>(), seen = new Set<HTMLElement>();
  const picsOf = (el: HTMLElement): Pic[] => { try { return JSON.parse(el.dataset.rot || '[]'); } catch { return []; } };
  const caption = (el: HTMLElement, p: Pic) => { const c = el.querySelector('.pcap'); if (c) c.textContent = `${p.n} \u00b7 ${p.p}`; };
  let busy = false;
  // Fade this slot to its next sharp photo. Unchecked photos are checked once loaded and skipped when too small.
  const step = async (el: HTMLElement, hideOld = false) => {
    const pics = picsOf(el), old = el.querySelector('img');
    if (!old || pics.length < 2) { if (old) old.classList.remove('wait'); return; }
    const [w1, w2] = (el.dataset.w || '320,800').split(',');
    let i = at.get(el) ?? 0;
    for (let tries = 1; tries < pics.length; tries++) {
      i = (i + 1) % pics.length; const p = pics[i];
      if (bad.has(p.b)) continue;
      const img = old.cloneNode() as HTMLImageElement;
      img.removeAttribute('fetchpriority'); img.loading = 'eager'; img.classList.remove('wait');
      img.srcset = `${p.b}-${w1}.webp ${w1}w, ${p.b}-${w2}.webp ${w2}w`; img.src = `${p.b}-${w1}.webp`; if (old.alt) img.alt = 'Photo from ' + p.n;
      img.style.objectPosition = p.o || '';
      const ok = await img.decode().then(() => !!p.k || sharp(img), () => false);
      if (!ok) { bad.add(p.b); continue; }
      at.set(el, i);
      img.classList.add('rot-in'); old.after(img); caption(el, p);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
      await new Promise((r) => setTimeout(r, hideOld ? 0 : 650));
      old.remove(); img.classList.remove('rot-in', 'on');
      return;
    }
    old.classList.remove('wait'); // nothing sharper found: keep what's there
  };
  // Each slot's first photo: when it isn't known to be sharp, check it once it loads and replace it if it's too small.
  const checkFirst = (el: HTMLElement) => {
    const first = el.querySelector('img'), p0 = picsOf(el)[0];
    if (!first || !p0 || p0.k) return;
    const check = () => { if (!sharp(first)) { bad.add(p0.b); step(el); } };
    if (first.complete) check(); else first.addEventListener('load', check, { once: true });
    first.addEventListener('error', () => { bad.add(p0.b); step(el); }, { once: true });
  };
  // Calm on purpose: every couple of seconds ONE slot that is on screen fades (about half a second) to its next photo.
  let started = false, io: IntersectionObserver;
  const start = () => {
    started = true;
    io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target as HTMLElement) : seen.delete(e.target as HTMLElement))), { threshold: 0.5 });
    let turn = 0;
    const home = !!document.querySelector('.home, .post-cards'), sheet = document.getElementById('sheet') as HTMLDialogElement | null;
    let skip = false;
    const tick = () => {
      if (busy || document.hidden || !seen.size) return;
      const popup = !!sheet?.open;
      if (!home && !popup && (skip = !skip)) return; // the homepage, blog and popup tiles take turns faster than other pages
      const list = slots.filter((s) => seen.has(s) && s.isConnected && popup === !!s.closest('#sheet') && !s.closest('.pic-tile:hover, .pic-tile:focus-visible') && picsOf(s).filter((p) => !bad.has(p.b)).length > 1); // never while someone is about to tap it
      if (!list.length) return;
      busy = true;
      step(list[turn++ % list.length]).finally(() => { busy = false; });
    };
    // Homepage and blog: the first round starts right away and moves quickly, so it's clear at once that the photos change
    if (home) { const fast = setInterval(() => { if (turn < 4) tick(); else clearInterval(fast); }, 200); }
    setInterval(() => { if (!home || turn >= 4) tick(); }, 1300);
  };
  add = (els) => {
    slots.filter((s) => !s.isConnected).forEach((s) => { seen.delete(s); io?.unobserve(s); });
    slots = [...slots.filter((s) => s.isConnected), ...els];
    els.forEach(checkFirst);
    if (still || !slots.length) return;
    if (!started) start();
    els.forEach((s) => io.observe(s));
  };
  add([...document.querySelectorAll<HTMLElement>('[data-rot]')]);
}

// Homepage hero (heroSlot in src/lib/render.ts) and the photo on top of each blog post: a new real photo every 3.5 seconds. The next one is loaded first, so there
// is never a blank flash. It stands still for visitors who prefer reduced motion, and while someone is using the search bar.
type HeroPic = Pic;
const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero) {
  let pics: HeroPic[] = []; try { pics = JSON.parse(hero.dataset.hero || '[]'); } catch { /* keep the first photo */ }
  const [w1, w2] = (hero.dataset.w || '800,1200').split(',');
  let at = 0, busy = false;
  const swap = async () => {
    const old = hero.querySelector('img');
    if (busy || !old) return;
    busy = true;
    for (let t = 1; t < pics.length; t++) {
      const i = (at + t) % pics.length, p = pics[i], img = old.cloneNode() as HTMLImageElement;
      img.removeAttribute('fetchpriority');
      img.srcset = `${p.b}-${w1}.webp ${w1}w, ${p.b}-${w2}.webp ${w2}w`; img.src = `${p.b}-${w2}.webp`;
      img.alt = 'Photo from ' + p.n; img.style.objectPosition = p.o || '';
      if (!(await img.decode().then(() => true, () => false))) continue; // this one didn't load: try the next
      at = i;
      img.classList.add('rot-in'); old.after(img);
      const c = hero.querySelector('.pcap'); if (c) c.textContent = `${p.n} \u00b7 ${p.p}`;
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
      await new Promise((r) => setTimeout(r, 650));
      old.remove(); img.classList.remove('rot-in', 'on');
      break;
    }
    busy = false;
  };
  const first = hero.querySelector('img');
  if (first?.complete && !first.naturalWidth) swap(); else first?.addEventListener('error', () => swap(), { once: true });
  const box = document.getElementById('hero-search');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const go = () => { if (!document.hidden && !box?.matches(':hover, :focus-within')) swap(); };
    // The first change comes right after the first photo is in (its next photo starts downloading at once), then one every 3.5 seconds
    const begin = () => setTimeout(() => { go(); setInterval(go, 3500); }, 400);
    if (!first || first.complete) begin(); else { first.addEventListener('load', begin, { once: true }); first.addEventListener('error', begin, { once: true }); }
  }
}
