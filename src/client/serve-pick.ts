// The city picker: one field for cities and whole states. What is picked shows as chips. The list (/data/us-cities.json) loads
// when someone first uses the field, so it costs nothing on any other page view.
export type Area = { cities: { city: string; st: string }[]; states: string[] };
type Home = { city: string; st: string };
type Hit = { kind: 'city' | 'state'; st: string; city: string; label: string; key: string; size: number };
type State = { st: string; abbr: string; name: string };

/** Same as slugOf in src/lib/service-area.ts (which would bring the whole site's city data to the browser). */
const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
/** "St. Louis" = "saint louis", "Ft Worth" = "fort worth", "O'Fallon" = "ofallon" */
export const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\b(saint|fort|mount)\b/g, (w) => ({ saint: 'st', fort: 'ft', mount: 'mt' })[w]!).trim();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

type Book = { states: Map<string, State>; hits: Hit[]; names: Map<string, string> };
export function bookOf(list: [string, string, string, string[]][]): Book {
  const book: Book = { states: new Map(), hits: [], names: new Map() };
  for (const [st, abbr, name, cities] of list) {
    book.states.set(st, { st, abbr, name });
    book.hits.push({ kind: 'state', st, city: '', label: `All of ${name}`, key: plain(name), size: 1e9 });
    for (const c of cities) {
      const [n, k] = c.split('|'), city = slug(n);
      if (book.names.has(`${st}/${city}`)) continue;
      book.names.set(`${st}/${city}`, n);
      book.hits.push({ kind: 'city', st, city, label: `${n}, ${abbr}`, key: plain(n), size: Number(k) || 0 });
    }
  }
  return book;
}
/** Best matches for what was typed: "aus", "austin tx", "austin texas", "texas", "tx". */
export function search(book: Book, typed: string, max = 7): Hit[] {
  const q = plain(typed.replace(/^\s*all of\s+/i, ''));
  if (!q) return [];
  // A state at the end narrows the list: "springfield mo"
  const words = q.split(' '), ends: { st: string; city: string }[] = [];
  for (const s of book.states.values()) for (const e of [s.abbr.toLowerCase(), plain(s.name)]) {
    const n = e.split(' ').length;
    if (words.slice(-n).join(' ') === e) ends.push({ st: s.st, city: words.slice(0, -n).join(' ') });
  }
  const score = (h: Hit) => {
    if (h.kind === 'state') return ends.some((e) => e.st === h.st && !e.city) ? 4 : q.length > 1 && h.key.startsWith(q) ? 2 : 0;
    if (ends.some((e) => e.city && e.st === h.st && h.key.startsWith(e.city))) return 3 + (ends.some((e) => e.city === h.key && e.st === h.st) ? 1 : 0);
    return h.key === q ? 2.5 : h.key.startsWith(q) ? 2 : q.length > 3 && h.key.includes(' ' + q) ? 1 : 0;
  };
  return book.hits.map((h) => ({ h, n: score(h) })).filter((x) => x.n).sort((a, b) => b.n - a.n || b.h.size - a.h.size || a.h.label.localeCompare(b.h.label)).slice(0, max).map((x) => x.h);
}

/** Did they type the whole name of it, with or without its state? */
export const whole = (h: Hit, typed: string) => { const q = plain(typed.replace(/^\s*all of\s+/i, '')); return q === h.key || q.startsWith(h.key + ' ') || (h.kind === 'state' && q === h.st); };

let book: Promise<Book> | null = null;
const load = () => (book ??= fetch('/data/us-cities.json').then((r) => { if (!r.ok) throw 0; return r.json(); }).then(bookOf).catch((e) => { book = null; throw e; }));
const MAX_CITIES = 40, MAX_STATES = 20;
const empty = (a: Area) => !a.cities.length && !a.states.length;

export function wireServePick(box: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => box.querySelector<T>(s)!;
  const field = $<HTMLInputElement>('[name=serves]'), input = $<HTMLInputElement>('[data-serve-q]'), list = $('.serve-suggest'), chips = $('[data-serve-chips]'), hint = $('[data-serve-hint]'), say = $('[data-serve-say]');
  const HINT = hint.textContent!;
  let home: Home | null = null, hits: Hit[] = [], active = -1, turn = 0, B: Book | null = null;
  const read = (): Area => { try { const v = JSON.parse(field.value || '{}'); return { cities: v.cities || [], states: v.states || [] }; } catch { return { cities: [], states: [] }; } };
  const write = (a: Area) => { field.value = JSON.stringify(a); field.dispatchEvent(new Event('input', { bubbles: true })); paint(); };
  const cityLabel = (c: Home) => `${B?.names.get(`${c.st}/${c.city}`) || c.city.replace(/-/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase())}, ${B?.states.get(c.st)?.abbr || c.st.toUpperCase()}`;
  const stateLabel = (st: string) => `All of ${B?.states.get(st)?.name || st.toUpperCase()}`;
  const tell = (text: string, bad = false) => { hint.textContent = text; hint.classList.toggle('bad', bad); };

  function paint() {
    const a = read(), chip = (key: string, label: string, cls = '') => `<li class="serve-chip${cls}"><span>${esc(label)}</span><button type="button" data-drop="${esc(key)}" aria-label="Remove ${esc(label)}">×</button></li>`;
    // After the first city: one tap adds its whole state
    const last = a.cities[a.cities.length - 1], more = last && B && !a.states.includes(last.st) ? `<li><button type="button" class="serve-more" data-state="${last.st}">+ ${esc(stateLabel(last.st))}</button></li>` : '';
    chips.innerHTML = a.states.map((st) => chip(st, stateLabel(st), ' is-state')).join('') + a.cities.map((c) => chip(`${c.st}/${c.city}`, cityLabel(c))).join('') + more;
    chips.hidden = empty(a);
    input.placeholder = empty(a) ? 'Type a city or a state' : 'Add another city or state';
    if (!empty(a) && !B) load().then((b) => { B = b; paint(); }).catch(() => {}); // for the right spelling
  }
  const close = () => { list.hidden = true; list.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; hits = []; };
  const mark = () => {
    list.querySelectorAll('[data-hit]').forEach((el, i) => el.setAttribute('aria-selected', String(i === active)));
    if (active >= 0) { input.setAttribute('aria-activedescendant', `${box.id}-opt-${active}`); list.children[active]?.scrollIntoView({ block: 'nearest' }); }
  };
  const fresh = (h: Hit) => { const a = read(); return h.kind === 'state' ? !a.states.includes(h.st) : !a.cities.some((c) => c.st === h.st && c.city === h.city); };
  async function draw() {
    const me = ++turn, q = input.value;
    if (!q.trim()) { close(); return; }
    if (!B) { list.innerHTML = '<li class="serve-none">Loading…</li>'; list.hidden = false; }
    try { B = await load(); } catch { if (me === turn) { close(); tell('The list of cities couldn’t load. Please check your connection and try again.', true); } return; }
    if (me !== turn) return;
    hits = search(B, q).filter(fresh); active = hits.length ? 0 : -1;
    list.innerHTML = hits.map((h, i) => `<li role="option" id="${box.id}-opt-${i}" data-hit="${i}">${esc(h.label)}</li>`).join('') || '<li class="serve-none">We can’t find that one. Check the spelling, or try a bigger city nearby.</li>';
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); mark();
  }
  function add(h: { kind: string; st: string; city: string }, focus = true) {
    const a = read();
    if (h.kind === 'state' ? a.states.length >= MAX_STATES : a.cities.length >= MAX_CITIES) { tell(h.kind === 'state' ? `That’s the most you can add: ${MAX_STATES} states.` : `That’s the most you can add: ${MAX_CITIES} cities. You can add a whole state instead.`, true); return; }
    // A whole state covers its cities
    if (h.kind === 'state') { a.states.push(h.st); a.cities = a.cities.filter((c) => c.st !== h.st); } else { a.cities.push({ city: h.city, st: h.st }); a.states = a.states.filter((s) => s !== h.st); }
    input.value = ''; close(); tell(HINT); write(a);
    say.textContent = `${h.kind === 'state' ? stateLabel(h.st) : cityLabel(h)} added`;
    if (focus) input.focus();
  }
  input.addEventListener('focus', () => { load().then((b) => { B = b; }).catch(() => {}); });
  input.addEventListener('input', (ev) => { ev.stopPropagation(); tell(HINT); input.removeAttribute('aria-invalid'); draw(); });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' && hits.length) { ev.preventDefault(); active = (active + 1) % hits.length; mark(); }
    else if (ev.key === 'ArrowUp' && hits.length) { ev.preventDefault(); active = (active - 1 + hits.length) % hits.length; mark(); }
    else if (ev.key === 'Enter' || (ev.key === ',' && hits.length)) { if (input.value.trim() || ev.key === ',') { ev.preventDefault(); if (hits[active]) add(hits[active]); } }
    else if (ev.key === 'Escape' && !list.hidden) { ev.stopPropagation(); close(); }
    else if (ev.key === 'Backspace' && !input.value) { const a = read(); if (a.cities.length) a.cities.pop(); else if (a.states.length) a.states.pop(); else return; write(a); }
  });
  list.addEventListener('pointerdown', (ev) => ev.preventDefault()); // keeps the field in focus, also while scrolling the list
  list.addEventListener('click', (ev) => { const i = (ev.target as HTMLElement).closest<HTMLElement>('[data-hit]')?.dataset.hit; if (i != null && hits[+i]) add(hits[+i]); });
  input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) close(); }, 150));
  chips.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement, key = t.closest<HTMLElement>('[data-drop]')?.dataset.drop, st = t.closest<HTMLElement>('[data-state]')?.dataset.state;
    if (st) { add({ kind: 'state', st, city: '' }, false); return; }
    if (!key) return;
    const a = read(), [s, c] = key.split('/');
    if (c) a.cities = a.cities.filter((x) => !(x.st === s && x.city === c)); else a.states = a.states.filter((x) => x !== s);
    tell(HINT); write(a); input.focus();
  });
  paint();
  return {
    get: read,
    set(a: Area, next?: Home | null) { if (next !== undefined) home = next; field.value = JSON.stringify(empty(a) && home ? { cities: [home], states: [] } : a); paint(); },
    /** The business's own city, filled in while nothing is picked. */
    setHome(next: Home | null) { home = next; if (empty(read()) && next) field.value = JSON.stringify({ cities: [next], states: [] }); paint(); },
    /** Typed but not tapped: a full name ("Austin", "Austin TX") is taken, a half one is asked about, never guessed.
     *  False when something is missing; the field then says what to do. */
    async settle(): Promise<boolean> {
      const typed = input.value.trim();
      if (typed) { try { B = await load(); const h = search(B, typed)[0]; if (h && whole(h, typed)) { if (fresh(h)) add(h, false); else { input.value = ''; close(); } } } catch { /* says so below */ } }
      const left = input.value.trim();
      if (!left && !empty(read())) return true;
      tell(left ? 'Tap the city or state you mean in the list, or clear this field.' : 'Please add at least one city or state.', true);
      input.setAttribute('aria-invalid', 'true'); input.focus(); if (left) draw();
      return false;
    },
  };
}

/** Shows the picker only for "I go to my customers". */
export function wireServeChoice(root: ParentNode, box: HTMLElement) {
  const sync = () => { box.hidden = !root.querySelector<HTMLInputElement>('input[name=serviceArea][value=on]')?.checked; };
  root.querySelectorAll('input[name=serviceArea]').forEach((el) => el.addEventListener('change', sync));
  sync();
  return sync;
}
