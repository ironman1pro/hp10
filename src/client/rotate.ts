// Real photos on the home, state, city and neighborhood pages (picSlot in src/lib/render.ts).
// Calm on purpose: every few seconds ONE slot that is on screen fades (about 1s) to its next photo.
// The next photo is downloaded and decoded first, so there is never a blank flash. Nothing moves
// while the tab is in the background, and nothing moves at all for visitors who prefer reduced motion.
type Pic = { b: string; n: string; p: string; k?: number }; // k: 1 = known sharp (width recorded when stored)
// Sharp enough: the file the browser picked (e.g. "...-800.webp") really is that wide. A small original isn't enlarged
// when stored, so a narrower file means a low-res photo.
const sharp = (img: HTMLImageElement) => {
  const m = /-(\d+)\.webp$/.exec(img.currentSrc || img.src);
  return !!img.naturalWidth && (!m || img.naturalWidth >= +m[1] - 8);
};
const slots = [...document.querySelectorAll<HTMLElement>('[data-rot]')];
if (slots.length) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const at = new Map<HTMLElement, number>(), bad = new Set<string>(), seen = new Set<HTMLElement>();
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
      img.srcset = `${p.b}-${w1}.webp ${w1}w, ${p.b}-${w2}.webp ${w2}w`; img.src = `${p.b}-${w1}.webp`; img.alt = 'Photo from ' + p.n;
      const ok = await img.decode().then(() => !!p.k || sharp(img), () => false);
      if (!ok) { bad.add(p.b); continue; }
      at.set(el, i);
      img.classList.add('rot-in'); old.after(img); caption(el, p);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
      await new Promise((r) => setTimeout(r, hideOld ? 0 : 1100));
      old.remove(); img.classList.remove('rot-in', 'on');
      return;
    }
    old.classList.remove('wait'); // nothing sharper found: keep what's there
  };
  // Each slot's first photo: when it isn't known to be sharp, check it once it loads and replace it if it's too small.
  for (const el of slots) {
    const first = el.querySelector('img'), p0 = picsOf(el)[0];
    if (!first || !p0 || p0.k) continue;
    const check = () => { if (!sharp(first)) { bad.add(p0.b); step(el); } };
    if (first.complete) check(); else first.addEventListener('load', check, { once: true });
    first.addEventListener('error', () => { bad.add(p0.b); step(el); }, { once: true });
  }
  // Calm on purpose: every 3 seconds ONE slot that is on screen fades (about 1s) to its next photo.
  if (!still) {
    const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target as HTMLElement) : seen.delete(e.target as HTMLElement))), { threshold: 0.5 });
    slots.forEach((s) => io.observe(s));
    let turn = 0;
    setInterval(() => {
      if (busy || document.hidden || !seen.size) return;
      const list = slots.filter((s) => seen.has(s) && picsOf(s).filter((p) => !bad.has(p.b)).length > 1);
      if (!list.length) return;
      busy = true;
      step(list[turn++ % list.length]).finally(() => { busy = false; });
    }, 3000);
  }
}

// Homepage hero (heroSlot in src/lib/render.ts): its own loop, a new photo every 5 seconds, up to 10 photos.
// Only sharp photos are shown: each one is loaded at 1200px and dropped if it turns out narrower (a small original
// isn't enlarged when stored, so its "1200" file is smaller). Photos already known to be wide (k: 1) skip that test.
type HeroPic = Pic;
const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero) {
  const MIN = 1200, MAX = 10, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pics: HeroPic[] = []; try { pics = JSON.parse(hero.dataset.hero || '[]'); } catch { /* keep the first photo */ }
  const url = (p: HeroPic) => `${p.b}-${MIN}.webp`;
  const good: HeroPic[] = [], bad = new Set<string>();
  // Load a photo and check it's sharp enough; resolves with the ready <img>, or null.
  const load = (p: HeroPic, like: HTMLImageElement) => {
    const img = like.cloneNode() as HTMLImageElement;
    img.removeAttribute('fetchpriority'); img.classList.remove('wait', 'on'); img.loading = 'eager';
    img.src = url(p); img.alt = 'Photo from ' + p.n;
    return img.decode().then(() => (p.k || sharp(img) ? img : null), () => null);
  };
  const caption = (p: HeroPic) => { const c = hero.querySelector('.pcap'); if (c) c.textContent = `${p.n} \u00b7 ${p.p}`; };
  let next = 1, shown = 0, busy = false;
  // The next sharp photo after the current one: first new candidates (until 10 are found), then round the found ones.
  const pick = async (like: HTMLImageElement): Promise<[HeroPic, HTMLImageElement] | null> => {
    while (good.length < MAX && next < pics.length) {
      const p = pics[next++]; if (bad.has(p.b)) continue;
      const img = await load(p, like); if (img) { good.push(p); return [p, img]; }
      bad.add(p.b);
    }
    if (good.length < 2) return null;
    shown = (shown + 1) % good.length;
    const p = good[shown], img = await load(p, like);
    return img ? [p, img] : null;
  };
  const swap = async () => {
    const old = hero.querySelector('img'); if (busy || !old) return;
    busy = true;
    const got = await pick(old).catch(() => null);
    if (!got) { old.classList.remove('wait'); busy = false; return; }
    const [p, img] = got;
    img.classList.add('rot-in'); old.after(img); caption(p);
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
    setTimeout(() => { old.remove(); img.classList.remove('rot-in', 'on'); busy = false; }, 1100);
    shown = good.indexOf(p);
  };
  // First photo: shown at once when known to be sharp; otherwise checked first and replaced if it's too small.
  const first = hero.querySelector('img'), p0 = pics[0];
  if (first && p0) {
    const ready = first.complete ? Promise.resolve() : new Promise((r) => first.addEventListener('load', r, { once: true }));
    ready.then(() => {
      if (p0.k || sharp(first)) { good.push(p0); first.classList.remove('wait'); }
      else { bad.add(p0.b); swap(); }
    });
    first.addEventListener('error', () => { bad.add(p0.b); swap(); }, { once: true });
  }
  if (!still) setInterval(() => { if (!document.hidden) swap(); }, 5000);
}
