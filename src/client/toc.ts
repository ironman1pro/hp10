// "On this page" menu: marks the section being read. The menu is #toc, its links point to the sections.
const nav = document.querySelector<HTMLElement>('#toc')!, list = nav.querySelector('ul')!;
const links = [...nav.querySelectorAll<HTMLAnchorElement>('a')];
const parts = links.map((a) => document.querySelector<HTMLElement>(a.hash)!);
let now = -1, waiting = false;
function mark() {
  waiting = false;
  const line = innerHeight * 0.35; // the section that has reached the upper third of the screen
  let i = 0;
  parts.forEach((p, k) => { if (p.getBoundingClientRect().top <= line) i = k; });
  if (i === now) return;
  now = i;
  links.forEach((a, k) => k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  // On phones the menu is a row: keep the marked link in view, without moving the page
  const a = links[i]; list.scrollTo({ left: a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
}
const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(mark); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
mark();
