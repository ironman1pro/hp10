// Browser script: the search popup (service -> place -> area), the home search bar and floating bar,
// "Use my current location", recent searches, open-now labels and the "Open now only" switch.
// Ported from homepros10-prototype/index.html.
import { SERVICES, SERVICE } from '../data/services';
import { svg } from '../lib/icons';
import { openState, type Week } from '../lib/hours';
import { rotateSlots } from './rotate';

type Entry = { k: number; n: string; s: string; sub: string; u: string; z?: string; t: string; o: string; ll?: [number, number]; sv: string[]; words: string[]; ownWords: string[] };
type Place = { u: string; s: string; k: number };
type Opt = { t: string; cat?: string; e?: Entry; text?: string };

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (n: number) => n.toLocaleString('en-US');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = () => matchMedia('(pointer:coarse)').matches;
const $ = (id: string) => document.getElementById(id);

const CTX: { cat: string | null; place: string | null; short?: string; k?: number } = JSON.parse(document.body.dataset.ctx || '{}');
const IS_HOME = location.pathname === '/';
let SEL: { cat: string | null; place: Place | null } = {
  cat: CTX.cat || null,
  place: CTX.place ? { u: CTX.place, s: CTX.short || '', k: CTX.k ?? 0 } : null,
};

// ---------- storage ----------
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const saveLast = (cat: string, p: Place) => store.set('hp10-last', { cat, p });
function saveRecent(cat: string, p: Place) {
  const a = store.get<{ cat: string; p: Place }[]>('hp10-recent', []).filter((r) => !(r.cat === cat && r.p?.u === p.u));
  a.unshift({ cat, p }); store.set('hp10-recent', a.slice(0, 3));
}

// ---------- search index (loaded on first use) ----------
let INDEX: Entry[] = [], BY_U: Record<string, Entry> = {}, POPULAR: Entry[] = [], STATE_NAMES: string[] = [];
let loading: Promise<void> | null = null;
function loadIndex() {
  return (loading ??= fetch('/search-index.json').then((r) => r.json()).then((d) => {
    INDEX = d.places.map((e: Entry) => ({ ...e,
      words: e.t.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean),
      ownWords: e.o.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean) }));
    BY_U = Object.fromEntries(INDEX.map((e) => [e.u, e]));
    POPULAR = d.popular.map((u: string) => BY_U[u]).filter(Boolean);
    STATE_NAMES = d.states;
  }).catch(() => { loading = null; }));
}
const toPlace = (e: Entry): Place => ({ u: e.u, s: e.k === 1 ? e.s : e.k === 0 ? e.s : e.n, k: e.k });

// ---------- forgiving place search ----------
function lev(a: string, b: string) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
function tokenHit(t: string, words: string[]) {
  let best = -1;
  for (const w of words) {
    if (w.startsWith(t)) return 0;
    if (t.length >= 4 && w.length >= 4) { const d = lev(t, w.slice(0, t.length)); if (d <= 1 && t[0] === w[0]) best = 1; else if (t.length >= 6 && lev(t, w) <= 1) best = best < 0 ? 2 : best; }
  }
  return best;
}
const STOP = new Set(['in', 'near', 'the', 'of', 'my', 'at', 'area', 'neighborhood', 'city', 'usa', 'us']);
function findPlaces(q: string) {
  const toks = q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t));
  if (!toks.length) return [];
  const res: [number, Entry][] = [];
  for (const e of INDEX) {
    let cost = 0, ok = true;
    for (const t of toks) {
      if (/^\d+$/.test(t)) { if (e.z && e.z.split(' ').some((z) => z.startsWith(t))) continue; ok = false; break; }
      const h = tokenHit(t, e.words); if (h < 0) { ok = false; break; } cost += h;
    }
    if (!ok) continue;
    const own = tokenHit(toks[0], e.ownWords) >= 0 ? 0 : 3;
    res.push([cost * 2 + own + e.k * 0.5, e]);
  }
  res.sort((a, b) => a[0] - b[0]);
  return res.slice(0, 8).map((x) => x[1]);
}
const SVC_STEMS: [string, string][] = [['plumb', 'plumbers'], ['leak', 'plumbers'], ['drain', 'plumbers'], ['clog', 'plumbers'], ['pipe', 'plumbers'], ['water heater', 'plumbers'],
  ['electric', 'electricians'], ['outlet', 'electricians'], ['wiring', 'electricians'], ['hvac', 'hvac'], ['furnace', 'hvac'], ['heating', 'hvac'], ['heater', 'hvac'], ['cooling', 'hvac'], ['=ac', 'hvac'], ['=a/c', 'hvac'], ['=air', 'hvac'],
  ['roof', 'roofers'], ['shingle', 'roofers'], ['gutter', 'roofers'], ['lawn', 'landscapers'], ['landscap', 'landscapers'], ['=yard', 'landscapers'], ['garden', 'landscapers'], ['mow', 'landscapers'],
  ['clean', 'house-cleaners'], ['maid', 'house-cleaners'], ['paint', 'painters'], ['pest', 'pest-control'], ['=bug', 'pest-control'], ['=bugs', 'pest-control'], ['termite', 'pest-control'], ['extermin', 'pest-control'], ['roach', 'pest-control'], ['rodent', 'pest-control'],
  ['garage', 'garage-doors'], ['=door', 'garage-doors'], ['moving', 'movers'], ['mover', 'movers'], ['=move', 'movers']];
function parseQuery(q: string) {
  const toks = q.toLowerCase().replace(/[^a-z0-9/ ]/g, ' ').split(/\s+/).filter(Boolean);
  let cat: string | null = null; const rest: string[] = [];
  toks.forEach((t) => { const hit = SVC_STEMS.find(([s]) => (s[0] === '=' ? t === s.slice(1) : t.startsWith(s))); if (hit && !cat) cat = hit[1]; else if (!hit) rest.push(t); });
  return { cat: cat as string | null, rest: rest.join(' ') };
}
function hl(text: string, q: string) {
  let out = esc(text);
  q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((t) => t && !/^\d+$/.test(t)).forEach((t) => {
    const re = new RegExp('(^|[\\s,.\\-])(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i');
    if (!/<mark>/.test(out)) out = out.replace(re, '$1<mark>$2</mark>');
  });
  return out;
}

// ---------- where a search goes ----------
function listUrl(p: Place, cat: string) {
  const e = BY_U[p.u];
  if (!e) return '/' + p.u + '/' + cat + '/';
  if (e.sv.includes(cat)) return '/' + e.u + '/' + cat + '/';
  if (e.k === 1) { const c = BY_U[e.u.split('/').slice(0, 2).join('/')]; if (c) return '/' + c.u + '/' + (c.sv.includes(cat) ? cat + '/' : ''); }
  return '/' + e.u + '/';
}
async function goList(p: Place, cat: string) {
  await loadIndex();
  saveLast(cat, p); saveRecent(cat, p);
  closeSheet(); location.href = listUrl(p, cat);
}
const goPlace = (p: Place) => { closeSheet(); location.href = '/' + p.u + '/'; };

// ---------- location ----------
let GEO = { state: 'idle', msg: '' };
function miles(a: [number, number], b: [number, number]) {
  const R = 3958.8, r = (x: number) => (x * Math.PI) / 180, dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function nearest(lat: number, lng: number) {
  let best: { e: Entry; mi: number } | null = null;
  for (const e of INDEX) {
    if (!e.ll) continue;
    // prefer neighborhoods; a city only counts if it has none
    if (e.k === 0 && INDEX.some((x) => x.k === 1 && x.u.startsWith(e.u + '/'))) continue;
    const d = miles([lat, lng], e.ll);
    if (!best || d < best.mi) best = { e, mi: d };
  }
  return best;
}
function locate(P: Picker, then: (e: Entry) => void) {
  GEO = { state: 'busy', msg: 'This takes a few seconds' }; P.draw();
  const fail = (m: string) => { GEO = { state: 'err', msg: m }; P.draw(); };
  if (!navigator.geolocation) return fail('Location isn’t available here. Type your city or ZIP instead.');
  try {
    navigator.geolocation.getCurrentPosition((pos) => {
      const r = nearest(pos.coords.latitude, pos.coords.longitude);
      if (r && r.mi <= 20) { GEO = { state: 'idle', msg: '' }; then(r.e); }
      else fail('You’re about ' + fmt(Math.round(r ? r.mi : 0)) + ' mi from our closest area' + (r ? ' (' + (r.e.k === 1 ? r.e.sub.split(' ·')[0] : r.e.n) + ')' : '') + '. We don’t cover your area yet.');
    }, (err) => fail(err && err.code === 1 ? 'Location is blocked for this site. Type your city or ZIP instead.' : 'We couldn’t find you. Type your city or ZIP instead.'), { timeout: 8000, maximumAge: 600000 });
  } catch { fail('Location isn’t available here. Type your city or ZIP instead.'); }
}

// ---------- the place picker ----------
function buildOptions(q: string): Opt[] {
  const qt = q.trim(), items: Opt[] = [];
  const recent = () => store.get<{ cat: string; p: Place }[]>('hp10-recent', []).filter((r) => SERVICE[r.cat] && BY_U[r.p?.u]).slice(0, 3);
  if (!qt) {
    items.push({ t: 'loc' });
    const rec = recent();
    if (rec.length) { items.push({ t: 'label', text: 'Recent searches' }); rec.forEach((r) => items.push({ t: 'recent', cat: r.cat, e: BY_U[r.p.u] })); }
    items.push({ t: 'label', text: 'Popular cities' }); POPULAR.forEach((e) => items.push({ t: 'place', e }));
    return items;
  }
  const { cat, rest } = parseQuery(qt);
  if (cat && !rest) {
    items.push({ t: 'svc', cat });
    items.push({ t: 'label', text: SERVICE[cat].title + ' in popular cities' }); POPULAR.slice(0, 5).forEach((e) => items.push({ t: 'combo', cat, e }));
    return items;
  }
  const places = findPlaces(rest || qt);
  if (places.length) { places.forEach((e) => items.push(cat ? { t: 'combo', cat, e } : { t: 'place', e })); return items; }
  items.push({ t: 'miss', text: qt }); items.push({ t: 'loc' });
  items.push({ t: 'label', text: 'Popular cities' }); POPULAR.forEach((e) => items.push(cat ? { t: 'combo', cat, e } : { t: 'place', e }));
  return items;
}
const pickable = (o: Opt) => !['label', 'miss'].includes(o.t);
function optHTML(o: Opt, i: number, active: number, q: string, pre: string) {
  if (o.t === 'label') return '<li class="lab" role="presentation">' + esc(o.text) + '</li>';
  if (o.t === 'miss') {
    const names = STATE_NAMES.length > 1 ? STATE_NAMES.slice(0, -1).join(', ') + ' and ' + STATE_NAMES[STATE_NAMES.length - 1] : STATE_NAMES.join('');
    return '<li class="miss" role="presentation">We don’t cover “' + esc(o.text) + '” yet.' + (names ? ' We cover ' + esc(names) + '.' : '') + '</li>';
  }
  const a = i === active, attrs = ' role="option" id="' + pre + '-o' + i + '" data-oi="' + i + '" aria-selected="' + a + '" class="opt' + (a ? ' on' : '') + (o.t === 'loc' ? ' loc' : '') + '"';
  let ico: string, title: string, sub: string;
  if (o.t === 'loc') { ico = svg('locate'); title = GEO.state === 'busy' ? 'Finding your location…' : 'Use my current location'; sub = GEO.msg || 'We’ll pick the closest neighborhood'; }
  else if (o.t === 'recent') { ico = svg('history'); title = esc(SERVICE[o.cat!].title) + ' in ' + esc(toPlace(o.e!).s); sub = 'Recent search'; }
  else if (o.t === 'combo') { ico = svg(o.cat!); title = esc(SERVICE[o.cat!].title) + ' in ' + hl(o.e!.n, q); sub = esc(o.e!.sub); }
  else if (o.t === 'svc') { ico = svg(o.cat!); title = 'Looking for ' + esc(SERVICE[o.cat!].ask) + '?'; sub = 'Pick this service, then add your area'; }
  else { const e = o.e!; ico = svg(e.k === 0 ? 'city' : e.k === 2 ? 'flag' : 'pin'); title = hl(e.n, q); sub = esc(e.sub); }
  return '<li' + attrs + '>' + ico + '<div><b>' + title + '</b><small' + (o.t === 'loc' && GEO.state === 'err' ? ' class="err"' : '') + '>' + sub + '</small></div>' + (o.t === 'recent' || o.t === 'combo' ? svg('arrow', 'go-ico') : '') + '</li>';
}
interface Picker { items: Opt[]; active: number; draw(): void; move(d: number): void; choose(i: number): void }
function makePicker(input: HTMLInputElement, list: HTMLElement, pre: string, onChoose: (o: Opt, P: Picker) => void): Picker {
  const P: Picker = {
    items: [], active: -1,
    draw() {
      const q = input.value;
      P.items = buildOptions(q);
      if (P.active >= 0 && !pickable(P.items[P.active] || { t: 'label' })) P.active = P.items.findIndex(pickable);
      if (P.active >= P.items.length) P.active = -1;
      list.innerHTML = P.items.map((o, i) => optHTML(o, i, P.active, q, pre)).join('');
      if (P.active >= 0) { input.setAttribute('aria-activedescendant', pre + '-o' + P.active); $(pre + '-o' + P.active)?.scrollIntoView({ block: 'nearest' }); }
      else input.removeAttribute('aria-activedescendant');
    },
    move(dir) {
      const idx = P.items.map((o, i) => (pickable(o) ? i : -1)).filter((i) => i >= 0); if (!idx.length) return;
      let pos = idx.indexOf(P.active); pos = pos < 0 ? (dir > 0 ? 0 : idx.length - 1) : Math.min(idx.length - 1, Math.max(0, pos + dir));
      P.active = idx[pos]; P.draw();
    },
    choose(i) { const o = P.items[i]; if (o && pickable(o)) onChoose(o, P); },
  };
  input.addEventListener('input', () => { P.active = -1; P.draw(); if (input.value.trim()) P.move(1); });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') { P.move(1); ev.preventDefault(); }
    else if (ev.key === 'ArrowUp') { P.move(-1); ev.preventDefault(); }
    else if (ev.key === 'Enter' && P.active >= 0) { ev.preventDefault(); P.choose(P.active); }
  });
  list.addEventListener('mousedown', (ev) => { ev.preventDefault(); const li = (ev.target as HTMLElement).closest('li[data-oi]') as HTMLElement | null; if (li) P.choose(+li.dataset.oi!); });
  return P;
}

// ---------- one popup: service -> place -> area ----------
const sheet = $('sheet') as HTMLDialogElement;
let STACK: { s: string; e?: Entry }[] = [];

// Real photos of listed businesses (popupPics in src/lib/render.ts); the stock picture only when there is none or it doesn't load
let PICS: Record<string, [string, string, string, string]> = {}; try { PICS = JSON.parse(sheet.dataset.pics || '{}'); } catch { /* stock pictures */ }
function picTile(slug: string, i: number) {
  const c = SERVICE[slug], on = SEL.cat === slug, p = PICS[slug];
  const stock = c.photo.replace('.webp', '-480w.webp');
  const pic = p ? '<span class="photo-slot real v' + (i % 4) + '"><img src="' + esc(p[0]) + '-800.webp" srcset="' + esc(p[0]) + '-320.webp 320w, ' + esc(p[0]) + '-800.webp 800w" sizes="(min-width:640px) 240px, 45vw" alt=""' + (p[3] ? ' style="object-position:' + esc(p[3]) + '"' : '') + ' data-stock="' + stock + '"><span class="pcap">' + esc(p[1]) + ' \u00b7 ' + esc(p[2]) + '</span></span>'
    : '<span class="photo-slot v' + (i % 4) + '"><img src="' + stock + '" alt="" width="480" height="320"></span>';
  return '<button type="button" class="pic-tile' + (on ? ' on' : '') + '" data-pickcat="' + slug + '" aria-pressed="' + on + '"><span class="pic">' + pic + '</span><span class="txt"><b>' + esc(c.btn) + '</b><small>' + esc(c.hint) + '</small></span></button>';
}
// More photos per service, asked for only when the popup opens (src/pages/popup-photos.json.ts). They fade like the homepage tiles.
let more: Promise<Record<string, unknown[]>> | null = null;
function fadeTiles() {
  if (reduceMotion()) return;
  (more ??= fetch('/popup-photos.json').then((r) => (r.ok ? r.json() : {})).catch(() => { more = null; return {}; })).then((all) => {
    const els: HTMLElement[] = [];
    sheet.querySelectorAll<HTMLElement>('[data-pickcat]').forEach((t) => {
      const el = t.querySelector<HTMLElement>('.photo-slot.real'), pics = all[t.dataset.pickcat!];
      if (!el || el.dataset.rot || !(pics?.length > 1) || !el.querySelector('.pcap')) return;
      el.dataset.rot = JSON.stringify(pics); el.dataset.w = '320,800'; els.push(el);
    });
    if (els.length) rotateSlots(els);
  });
}
sheet.addEventListener('error', (ev) => {
  const img = ev.target as HTMLImageElement, stock = img.dataset?.stock; if (!stock) return;
  delete img.dataset.stock; img.removeAttribute('srcset'); img.style.objectPosition = ''; img.src = stock; img.parentElement?.querySelector('.pcap')?.remove();
}, true);
async function openFinder(step: string) {
  await loadIndex();
  STACK = [{ s: step }]; GEO = { state: 'idle', msg: '' };
  renderStep('open');
  try { if (!sheet.open) sheet.showModal(); } catch { sheet.setAttribute('open', ''); }
}
// List pages: the "Near: <area>" button opens the city's neighborhoods straight away
async function openArea(u: string) {
  await loadIndex();
  const e = BY_U[u]; if (!e) return openFinder('place');
  STACK = [{ s: 'area', e }]; GEO = { state: 'idle', msg: '' };
  renderStep('open');
  try { if (!sheet.open) sheet.showModal(); } catch { sheet.setAttribute('open', ''); }
}
const goStep = (s: string, e?: Entry) => { STACK.push({ s, e }); renderStep('fwd'); };
const stepBack = () => { if (STACK.length > 1) { STACK.pop(); renderStep('back'); } };
const areaChildren = (e: Entry) => INDEX.filter((x) => x.u.startsWith(e.u + '/') && x.u.split('/').length === e.u.split('/').length + 1 && (e.k === 2 || !SEL.cat || x.sv.includes(SEL.cat)));

function renderStep(dir: string) {
  const top = STACK[STACK.length - 1], step = top.s, c = SEL.cat ? SERVICE[SEL.cat] : null;
  let title = step === 'cat' ? 'What do you need help with?' : c ? 'Where do you need ' + c.ask + '?' : 'Where do you need help?';
  let sub = step === 'cat' ? (SEL.place ? 'Showing results for ' + SEL.place.s : 'Next, you’ll pick your area') : c ? 'Your city, neighborhood or ZIP' : 'Next, you’ll pick a service';
  let body: string;
  if (step === 'area') {
    const e = top.e!, cur = SEL.place?.u || '';
    const row = (u: string, ttl: string, sb: string, icon: string, attr: string, big?: boolean) => {
      const on = u === cur;
      return '<li><button type="button" class="opt' + (big ? ' all' : '') + (on ? ' sel' : '') + '" ' + attr + '="' + u + '">' + svg(icon) + '<div><b>' + esc(ttl) + '</b><small>' + esc(sb) + '</small></div>' + (attr === 'data-drill' ? svg('next', 'go-ico') : on ? svg('check', 'sel-ico') : '') + '</button></li>';
    };
    const kids = areaChildren(e);
    let rows: string;
    if (e.k === 0) {
      title = 'Where in ' + e.s + '?'; sub = 'Pick your neighborhood, or all of ' + e.s + '.';
      rows = row(e.u, 'All of ' + e.s, 'The 10 best across the whole city', 'city', 'data-pickseg', true) + '<li class="lab" role="presentation">Neighborhoods</li>' +
        kids.map((h) => row(h.u, h.n, h.sub.split('· ')[1] || h.sub, 'pin', 'data-pickseg')).join('');
    } else {
      title = 'Where in ' + e.n + '?'; sub = 'Pick your city to see its neighborhoods.';
      rows = row(e.u, 'All of ' + e.n, 'The best in every ' + e.n + ' city', 'flag', 'data-pickseg', true) + '<li class="lab" role="presentation">Cities</li>' +
        kids.map((x) => row(x.u, x.n, x.sub, 'city', areaChildren(x).length ? 'data-drill' : 'data-pickseg')).join('');
    }
    body = '<ul class="sheet-list area-list">' + rows + '</ul>';
  } else if (step === 'cat') {
    body = '<div class="pics">' + SERVICES.map((k, i) => picTile(k.slug, i)).join('') + '</div>';
  } else {
    body = '<div class="big-input">' + svg('search') + '<label for="sheet-input" class="sr">City, neighborhood or ZIP</label><input id="sheet-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="sheet-list" placeholder="City, neighborhood or ZIP" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button type="button" class="sb-x in-x" id="sheet-x" aria-label="Clear" hidden>' + svg('x') + '</button></div>' +
      '<ul class="sheet-list" id="sheet-list" role="listbox" aria-label="Places"></ul>';
  }
  sheet.innerHTML = '<div class="sheet-in"><div class="sheet-head">' +
    (STACK.length > 1 ? '<button type="button" class="x" data-back aria-label="Back">' + svg('back') + '</button>' : '') +
    '<div class="sheet-ttl"><h2 id="sheet-title">' + esc(title) + '</h2><p>' + esc(sub) + '</p></div>' +
    '<button type="button" class="x" data-close aria-label="Close">' + svg('x') + '</button></div>' +
    '<div class="sheet-body anim-' + (reduceMotion() ? 'none' : dir) + '">' + body + '</div></div>';
  if (step === 'cat') fadeTiles();
  if (step === 'place') {
    const inp = $('sheet-input') as HTMLInputElement, x = $('sheet-x')!;
    const P = makePicker(inp, $('sheet-list')!, 'sh', (o, K) => (o.t === 'place' && o.e!.k !== 1 && areaChildren(o.e!).length ? goStep('area', o.e) : choose(o, K)));
    inp.addEventListener('input', () => { x.hidden = !inp.value; });
    x.addEventListener('click', () => { inp.value = ''; x.hidden = true; inp.focus(); P.draw(); });
    P.draw();
    if (!coarse()) setTimeout(() => inp.focus({ preventScroll: true }), 40);
  } else {
    const sel = step === 'area' ? '.area-list .opt.sel, .area-list .opt' : '.pic-tile.on, .pic-tile';
    setTimeout(() => { const f = sheet.querySelector(sel) as HTMLElement | null; if (f && !coarse()) f.focus({ preventScroll: true }); }, 40);
  }
}
function closeSheet() {
  if (!sheet.open) return;
  if (reduceMotion()) { sheet.close(); return; }
  sheet.classList.add('closing');
  setTimeout(() => { sheet.classList.remove('closing'); try { sheet.close(); } catch { sheet.removeAttribute('open'); } }, 160);
}

// ---------- choosing ----------
function choose(o: Opt, K: Picker | null) {
  if (o.t === 'loc' && K) return locate(K, (e) => choose({ t: 'place', e }, K));
  if ((o.t === 'recent' || o.t === 'combo') && o.e && o.cat) { SEL = { cat: o.cat, place: toPlace(o.e) }; return goList(SEL.place!, o.cat); }
  if (o.t === 'svc' && o.cat) {
    SEL.cat = o.cat; syncHome();
    if (SEL.place && !IS_HOME) return goList(SEL.place, o.cat);
    renderStep('none'); return;
  }
  if (o.t === 'place' && o.e) {
    SEL.place = toPlace(o.e); syncHome();
    if (SEL.cat) return goList(SEL.place, SEL.cat);
    if (IS_HOME) return goStep('cat');
    goPlace(SEL.place);
  }
}
function pickCat(slug: string) {
  SEL.cat = slug; syncHome();
  if (SEL.place) return goList(SEL.place, slug);
  goStep('place');
}

// ---------- home: search bar, picture tiles, floating bar ----------
let HERO_SEEN = true, FOOT_SEEN = false; // the floating bar shows between the two: it never covers the footer
function heroMsg(t: string) { const m = $('sb-msg'); if (m) { m.textContent = t; m.hidden = !t; } }
function flash(id: string) { const el = $(id); if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
function syncHome() {
  const lab = $('sb-svc-label'); if (!lab) return;
  const c = SEL.cat ? SERVICE[SEL.cat] : null, pl = SEL.place;
  lab.textContent = c ? c.btn : 'Pick a service'; lab.className = c ? '' : 'ph';
  $('sb-svc-ico')!.innerHTML = c ? svg(c.slug) : svg('search');
  $('sb-svc-x')!.hidden = !c;
  const pk = $('sb-place-label')!;
  pk.textContent = pl ? pl.s : 'City, neighborhood or ZIP'; pk.className = pl ? '' : 'ph';
  $('sb-place-x')!.hidden = !pl;
  document.querySelectorAll<HTMLElement>('[data-tile]').forEach((t) => { const on = t.dataset.tile === SEL.cat; t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); });
  drawDock();
}
function drawDock() {
  const d = $('dock'); if (!d) return;
  const c = SEL.cat ? SERVICE[SEL.cat] : null, pl = SEL.place;
  const show = !HERO_SEEN && !FOOT_SEEN && !!(c || pl);
  d.hidden = !show;
  if (!show) return;
  d.innerHTML = '<div class="dock-in">' +
    '<button type="button" class="dock-chip' + (c ? '' : ' empty') + '" data-find="cat">' + (c ? svg(c.slug) : svg('plus')) + '<span>' + (c ? esc(c.btn) : 'Add a service') + '</span></button>' +
    '<span class="dock-in-word">in</span>' +
    '<button type="button" class="dock-chip' + (pl ? '' : ' empty') + '" data-find="place">' + (pl ? svg('pin') : svg('plus')) + '<span>' + (pl ? esc(pl.s) : 'Add your area') + '</span></button>' +
    '<button type="button" class="dock-go" data-search>' + (c && pl ? 'Show the 10 best' : 'Next') + svg('arrow') + '</button></div>';
}
function runSearch() {
  heroMsg('');
  if (!SEL.cat) return openFinder('cat');
  if (!SEL.place) return openFinder('place');
  goList(SEL.place, SEL.cat);
}
function mountHome() {
  const f = $('hero-search'); if (!f) return;
  // Restore the last search, including a half-cleared one (just the service or just the place)
  const last = store.get<{ cat: string | null; p: Place | null } | null>('hp10-last', null);
  if (last) SEL = { cat: last.cat && SERVICE[last.cat] ? last.cat : null, place: last.p?.u ? last.p : null };
  // Clearing a field is remembered, so it stays clear after a refresh
  const keep = () => store.set('hp10-last', { cat: SEL.cat, p: SEL.place });
  $('sb-svc-x')!.addEventListener('click', () => { SEL.cat = null; keep(); syncHome(); $('sb-svc')!.focus(); });
  $('sb-place-x')!.addEventListener('click', () => { SEL.place = null; keep(); syncHome(); $('sb-place')!.focus(); });
  f.addEventListener('submit', (ev) => { ev.preventDefault(); runSearch(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { HERO_SEEN = es[es.length - 1].isIntersecting; drawDock(); }, { threshold: 0 }).observe(f);
    const foot = document.querySelector('.site-foot');
    if (foot) new IntersectionObserver((es) => { FOOT_SEEN = es[es.length - 1].isIntersecting; drawDock(); }, { threshold: 0 }).observe(foot);
  }
  syncHome();
}

// ---------- business pages: sticky call bar on phones ----------
function mountCallbar() {
  const bar = $('callbar'), main = document.querySelector('.pro-card .call');
  if (!bar || !main || !('IntersectionObserver' in window)) return;
  new IntersectionObserver((es) => {
    const e = es[0];
    // Phones and tablets: the photo comes first, so show the bar whenever the main Call button is off screen
    const show = !e.isIntersecting;
    bar.hidden = !show; document.body.classList.toggle('has-callbar', show);
  }, { threshold: 0 }).observe(main);
}

// ---------- list + business pages: open now ----------
let OPEN_ONLY = false, ONLY_247 = false;
function paintOpen() {
  document.querySelectorAll<HTMLElement>('.status[data-hours]').forEach((el) => {
    let w: Week | null = null; try { w = JSON.parse(el.dataset.hours || 'null'); } catch {}
    const os = openState(w, el.dataset.tz || 'America/New_York');
    el.className = 'status ' + os.cls; el.textContent = os.txt;
    const row = el.closest('#rows > li') as HTMLElement | null;
    if (row) row.dataset.open = os.cls === 'open' || os.cls === 'always' ? '1' : '0';
  });
  applyOpenOnly();
}
function applyOpenOnly() {
  const rows = [...document.querySelectorAll<HTMLElement>('#rows > li')]; if (!rows.length) return;
  let shown = 0, open = 0;
  rows.forEach((li) => {
    if (li.dataset.open === '1') open++;
    li.hidden = (OPEN_ONLY && li.dataset.open !== '1') || (ONLY_247 && li.dataset['247'] !== '1');
    if (!li.hidden) shown++;
  });
  $('open-only')?.setAttribute('aria-pressed', String(OPEN_ONLY));
  $('only-247')?.setAttribute('aria-pressed', String(ONLY_247));
  $('open-count')!.textContent = OPEN_ONLY || ONLY_247 ? 'Showing ' + shown + ' of ' + rows.length : open + ' of ' + rows.length + ' open now';
  $('rows-empty')!.hidden = shown > 0;
}

// ---------- one click handler ----------
document.addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement; if (!t.closest) return;
  if (t === sheet) { closeSheet(); return; }
  let el: HTMLElement | null;
  if (t.closest('[data-close]')) return closeSheet();
  if ((el = t.closest('[data-pickcat]'))) return pickCat(el.dataset.pickcat!);
  if (t.closest('[data-back]')) return stepBack();
  if ((el = t.closest('[data-pickseg]'))) { const e = BY_U[el.dataset.pickseg!]; if (e) choose({ t: 'place', e }, null); return; }
  if ((el = t.closest('[data-drill]'))) { const e = BY_U[el.dataset.drill!]; if (e) goStep('area', e); return; }
  if ((el = t.closest('[data-sheet]'))) { openFinder(el.dataset.sheet!); return; }
  if ((el = t.closest('[data-find]'))) { openFinder(el.dataset.find!); return; }
  if (t.closest('[data-search]')) return runSearch();
  if ((el = t.closest('[data-tile]'))) {
    const s = el.dataset.tile!; SEL.cat = SEL.cat === s ? null : s; heroMsg(''); syncHome(); flash('sb-svc-field');
    if (SEL.cat) openFinder('place'); // picked a service: ask where right away
    return;
  }
  if (t.closest('#open-only')) { OPEN_ONLY = !OPEN_ONLY; applyOpenOnly(); return; }
  if (t.closest('#only-247')) { ONLY_247 = !ONLY_247; applyOpenOnly(); return; }
  if ((el = t.closest('[data-near]'))) { openArea(el.dataset.near!); return; }
  if (t.closest('[data-showall]')) { OPEN_ONLY = false; ONLY_247 = false; applyOpenOnly(); return; }
  if ((el = t.closest('[data-copy]'))) {
    const b = el, text = b.getAttribute('data-copy')!, orig = b.innerHTML;
    const done = () => { b.innerHTML = svg('check') + 'Number copied'; setTimeout(() => { b.innerHTML = orig; }, 1800); };
    const fallback = () => { b.textContent = text; setTimeout(() => { b.innerHTML = orig; }, 4000); };
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch { fallback(); }
    return;
  }
});
// The footer year is written at build time; this covers the days between January 1 and the next build
const fy = document.getElementById('foot-year'), thisYear = new Date().getFullYear();
if (fy && thisYear > Number(fy.textContent)) fy.textContent = String(thisYear);
sheet.addEventListener('cancel', (ev) => { ev.preventDefault(); closeSheet(); });
document.addEventListener('keydown', (ev) => {
  if (ev.key === '/' && IS_HOME && !/input|textarea/i.test(document.activeElement?.tagName || '') && !sheet.open) { ev.preventDefault(); openFinder(SEL.cat ? 'place' : 'cat'); }
});
// Warm up the index as soon as someone reaches for the search
['pointerover', 'touchstart', 'focusin'].forEach((evt) => document.addEventListener(evt, (ev) => {
  if ((ev.target as HTMLElement).closest?.('[data-sheet],[data-find],[data-search],#hero-search')) loadIndex();
}, { passive: true }));

// ---------- business photos: drop broken ones on the spot ----------
function fixGallery(gal: HTMLElement) {
  const btns = [...gal.querySelectorAll<HTMLElement>('[data-gi]')];
  if (!btns.length) {
    const tpl = gal.querySelector('template.gal-fallback') as HTMLTemplateElement | null;
    const note = gal.nextElementSibling?.matches('[data-gal-note]') ? gal.nextElementSibling : null;
    if (tpl) gal.replaceWith(tpl.content.cloneNode(true));
    note?.remove();
    return;
  }
  if (!gal.querySelector('.gal-main')) { // main photo broke: the next one takes its place
    const first = btns[0], img = first.querySelector('img')!;
    first.className = 'gal-main';
    img.setAttribute('width', '1000'); img.setAttribute('height', '625');
    img.removeAttribute('loading'); img.src = first.dataset.main!;
    gal.insertBefore(first, gal.firstChild);
  }
  const thumbs = gal.querySelector('.gal-thumbs');
  if (thumbs && !thumbs.children.length) thumbs.remove();
  else if (thumbs) (thumbs as HTMLElement).style.setProperty('--n', String(thumbs.children.length));
  const badge = gal.querySelector('.gal-count');
  if (btns.length < 2) { badge?.remove(); gal.classList.remove('has-thumbs'); gal.classList.add('gal-one'); }
  else if (badge) { badge.lastChild!.textContent = btns.length + ' photos'; gal.querySelector('.gal-main')!.appendChild(badge); }
  btns.forEach((b, i) => { b.dataset.gi = String(i); b.setAttribute('aria-label', 'Open photo ' + (i + 1) + ' of ' + btns.length); });
  const note = gal.nextElementSibling;
  if (note?.matches('[data-gal-note]')) note.innerHTML = note.innerHTML.replace(/^(Photo|\d+ photos)/, btns.length === 1 ? 'Photo' : btns.length + ' photos');
}
function photoBroke(img: HTMLImageElement) {
  const btn = img.closest('[data-gallery] [data-gi]') as HTMLElement | null;
  if (!btn) return;
  const gal = btn.closest('[data-gallery]') as HTMLElement;
  btn.remove();
  fixGallery(gal);
}
function rowPhotoBroke(img: HTMLImageElement) { // list rows: swap a broken photo for the service's example photo
  const fb = img.dataset.fallback; if (!fb) return false;
  delete img.dataset.fallback; img.removeAttribute('referrerpolicy'); img.src = fb; return true;
}
document.addEventListener('error', (ev) => { const t = ev.target as HTMLElement; if (t.tagName === 'IMG' && !rowPhotoBroke(t as HTMLImageElement)) photoBroke(t as HTMLImageElement); }, true);
document.querySelectorAll<HTMLImageElement>('img[data-fallback]').forEach((img) => { if (img.complete && img.naturalWidth === 0) rowPhotoBroke(img); });
document.querySelectorAll<HTMLImageElement>('[data-gallery] img').forEach((img) => { if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) photoBroke(img); });
// Photos that have loaded: stop the loading shimmer behind them (CSS .ph-ok)
const PH_BOX = '.r-photo, .gal button, .gal-one .gal-main, .biz-photo';
const photoLoaded = (img: HTMLImageElement) => img.closest(PH_BOX)?.classList.add('ph-ok');
document.addEventListener('load', (ev) => { const t = ev.target as HTMLElement; if (t.tagName === 'IMG') photoLoaded(t as HTMLImageElement); }, true);
document.querySelectorAll<HTMLImageElement>('img').forEach((img) => { if (img.complete && img.naturalWidth > 0) photoLoaded(img); });

// ---------- business photos: lightbox ----------
function lightbox(gal: HTMLElement, start: number) {
  const items = [...gal.querySelectorAll<HTMLElement>('[data-full]')].map((b) => b.dataset.full!);
  let i = start;
  const d = document.createElement('dialog');
  d.className = 'lightbox';
  d.setAttribute('aria-label', 'Photos of ' + (gal.dataset.title || 'this business'));
  const draw = () => {
    d.innerHTML = '<div class="lb-in"><img src="' + esc(items[i]) + '" alt="' + esc((gal.dataset.title || '') + ', photo ' + (i + 1)) + '" referrerpolicy="no-referrer">' +
      (items.length > 1 ? '<button type="button" class="lb-btn lb-prev" data-lb="-1" aria-label="Previous photo">' + svg('back') + '</button><button type="button" class="lb-btn lb-next" data-lb="1" aria-label="Next photo">' + svg('next') + '</button>' : '') +
      '<button type="button" class="lb-btn lb-close" data-lb="x" aria-label="Close">' + svg('x') + '</button>' +
      '<p class="lb-count">' + (i + 1) + ' / ' + items.length + '</p></div>';
  };
  d.addEventListener('error', (ev) => { // photo gone: drop it from the lightbox too
    if ((ev.target as HTMLElement).tagName !== 'IMG') return;
    items.splice(i, 1);
    if (!items.length) { d.close(); d.remove(); return; }
    i = i % items.length; draw();
  }, true);
  const go = (n: number) => { i = (i + n + items.length) % items.length; draw(); (d.querySelector('[data-lb="' + (n > 0 ? 1 : -1) + '"]') as HTMLElement | null)?.focus(); };
  const close = () => { d.close(); d.remove(); (gal.querySelector('[data-gi="' + start + '"]') as HTMLElement | null)?.focus(); };
  d.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('[data-lb]') as HTMLElement | null;
    if (b) { if (b.dataset.lb === 'x') close(); else go(+b.dataset.lb!); return; }
    if ((ev.target as HTMLElement).tagName !== 'IMG') close();
  });
  d.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowRight') go(1); else if (ev.key === 'ArrowLeft') go(-1); });
  d.addEventListener('cancel', (ev) => { ev.preventDefault(); close(); });
  let x0: number | null = null;
  d.addEventListener('touchstart', (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
  d.addEventListener('touchend', (ev) => { if (x0 === null) return; const dx = ev.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); x0 = null; });
  draw();
  document.body.appendChild(d);
  d.showModal();
  (d.querySelector('.lb-close') as HTMLElement).focus();
}
document.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest?.('[data-gallery] [data-gi]') as HTMLElement | null;
  if (b) lightbox(b.closest('[data-gallery]') as HTMLElement, +b.dataset.gi!);
});

// Remember list pages as the last search
if (CTX.cat && SEL.place && document.getElementById('rows')) { saveLast(CTX.cat, SEL.place); }
mountHome();
mountCallbar();
paintOpen();
setInterval(paintOpen, 60000);
