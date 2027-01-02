// The AI visibility page: a homeowner's question runs from an AI tool to the answer, and the answer names your business.
// Without scripts, or with "reduce motion", the page shows the same things standing still.
const root = document.querySelector<HTMLElement>('.av'), hub = document.querySelector<HTMLElement>('[data-ai-hub]');
if (root && hub && !matchMedia('(prefers-reduced-motion:reduce)').matches && 'IntersectionObserver' in window) {
  root.classList.add('an');
  // Small graphics draw themselves when they come into view
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { threshold: .35 });
  root.querySelectorAll('[data-in]').forEach((e) => { if (e.getBoundingClientRect().top > innerHeight) { e.classList.add('wait'); io.observe(e); } });

  const QA = [
    ['Who’s the best plumber near me?', 'is a strong choice. Customers praise the fast repairs, and it’s open today.'],
    ['My AC stopped. Who can come today?', 'repairs AC units in your area. Reviews often mention same-day visits.'],
    ['Who should I call for a roof leak?', 'handles roof leaks and has strong reviews for clear, honest quotes.'],
  ];
  const ORDER = [0, 3, 1, 4, 2, 5]; // left, right, left…
  const chat = hub.querySelector<HTMLElement>('.av-chat')!, q = chat.querySelector<HTMLElement>('.q')!, a = chat.querySelector<HTMLElement>('.a')!;
  const tools = [...hub.querySelectorAll<HTMLElement>('.t')], lines = [...hub.querySelectorAll<SVGPathElement>('.go')];
  let seen = false, timer = 0, step = 0;
  const el = (cls: string, text: string, tag = 'span') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const ask = () => {
    const t = ORDER[step % 6], [ques, ans] = QA[step % 3]; step++;
    tools.forEach((x, i) => x.classList.toggle('on', i === t));
    lines.forEach((x) => x.classList.remove('run')); void hub.offsetWidth; lines[t].classList.add('run');
    chat.classList.remove('hit');
    const nq = q.cloneNode() as HTMLElement; nq.textContent = ques; chat.querySelector('.q')!.replaceWith(nq);
    const d = el('dots', ''); for (let i = 0; i < 3; i++) d.append(document.createElement('i')); a.replaceChildren(d);
    timer = window.setTimeout(() => {
      chat.classList.add('hit');
      a.replaceChildren(el('w', 'Your business', 'mark'), ...ans.split(' ').flatMap((w, i) => { const s = el('w', w); s.style.animationDelay = i * 55 + 160 + 'ms'; return [' ', s]; }));
      timer = window.setTimeout(next, 3600);
    }, 1000);
  };
  const next = () => { timer = 0; if (seen && !document.hidden) ask(); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !timer) timer = window.setTimeout(next, step ? 300 : 1600); }, { threshold: .2 }).observe(hub);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && seen && !timer) next(); });
}
