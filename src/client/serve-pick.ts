// Service-area picker: one search field for cities and whole states, removable chips, and a live preview.
import { serveLabel, type ServeArea } from '../lib/service-area';

type City = { slug: string; name: string };
type Place = { st: string; abbr: string; name: string; cities: City[] };
type Home = { city: string; st: string };
type Hit = { kind: 'city'; city: string; st: string; label: string } | { kind: 'state'; st: string; label: string };

const read = (box: HTMLElement): ServeArea => {
  try { const v = JSON.parse(box.querySelector<HTMLInputElement>('[name=serves]')?.value || '{}'); return { cities: v.cities || [], states: v.states || [] }; }
  catch { return { cities: [], states: [] }; }
};
const write = (box: HTMLElement, area: ServeArea) => { const f = box.querySelector<HTMLInputElement>('[name=serves]'); if (f) f.value = JSON.stringify(area); };
const empty = (a: ServeArea) => !a.cities.length && !a.states.length;

export function wireServePick(box: HTMLElement, places: Place[], home?: Home | null) {
  const input = box.querySelector<HTMLInputElement>('[data-serve-q]')!;
  const list = box.querySelector<HTMLElement>('.serve-suggest')!;
  const chips = box.querySelector<HTMLElement>('[data-serve-chips]')!;
  const preview = box.querySelector<HTMLElement>('[data-serve-preview]')!;
  let HOME = home || null;
  let hits: Hit[] = [], active = -1;

  const cityName = (st: string, city: string) => places.find((p) => p.st === st)?.cities.find((c) => c.slug === city)?.name || city.replace(/-/g, ' ');
  const abbr = (st: string) => places.find((p) => p.st === st)?.abbr || st.toUpperCase();
  const stateName = (st: string) => places.find((p) => p.st === st)?.name || st.toUpperCase();
  const shown = (): ServeArea => {
    const area = read(box);
    if (!empty(area)) return area;
    return HOME ? { cities: [HOME], states: [] } : { cities: [], states: [] };
  };
  const prefill = (area: ServeArea) => (empty(area) && HOME ? { cities: [HOME], states: [] } : area);

  const catalog = (): Hit[] => {
    const out: Hit[] = [];
    for (const p of places) {
      out.push({ kind: 'state', st: p.st, label: `All of ${p.name}` });
      for (const c of p.cities) out.push({ kind: 'city', city: c.slug, st: p.st, label: `${c.name}, ${p.abbr}` });
    }
    return out;
  };
  const ALL = catalog();

  const paint = () => {
    const area = read(box);
    const rows = [
      ...area.states.map((st) => `<li class="serve-chip is-state"><span>All of ${stateName(st)}</span><button type="button" data-drop-state="${st}" aria-label="Remove all of ${stateName(st)}">×</button></li>`),
      ...area.cities.map((c) => `<li class="serve-chip${HOME && c.st === HOME.st && c.city === HOME.city && area.cities.length === 1 && !area.states.length ? ' is-home' : ''}"><span>${cityName(c.st, c.city)}, ${abbr(c.st)}</span><button type="button" data-drop-city="${c.st}/${c.city}" aria-label="Remove ${cityName(c.st, c.city)}, ${abbr(c.st)}">×</button></li>`),
    ];
    chips.innerHTML = rows.join('');
    chips.hidden = !rows.length;
    const label = serveLabel(shown());
    preview.textContent = label ? `Your page will say: ${label}` : 'Your page will say: Serving the city and state on the Google Maps address.';
  };

  const close = () => { list.hidden = true; list.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); active = -1; hits = []; };
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const area = read(box);
    hits = !q ? [] : ALL.filter((h) => h.label.toLowerCase().includes(q) && (h.kind === 'state' ? !area.states.includes(h.st) : !area.cities.some((c) => c.st === h.st && c.city === h.city))).slice(0, 8);
    active = hits.length ? 0 : -1;
    list.innerHTML = hits.map((h, i) => `<li role="option" id="${box.id}-opt-${i}" data-hit="${i}" aria-selected="${i === active}">${h.label}</li>`).join('') || (q ? '<li class="serve-none">No matching city or state</li>' : '');
    list.hidden = !q;
    input.setAttribute('aria-expanded', String(!!q));
    input.setAttribute('aria-activedescendant', active >= 0 ? `${box.id}-opt-${active}` : '');
  };
  const mark = () => {
    [...list.querySelectorAll('[data-hit]')].forEach((el, i) => el.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', active >= 0 ? `${box.id}-opt-${active}` : '');
    list.querySelector(`[data-hit="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  const add = (h: Hit) => {
    const area = read(box);
    if (h.kind === 'state') { if (!area.states.includes(h.st)) area.states.push(h.st); }
    else if (!area.cities.some((c) => c.st === h.st && c.city === h.city)) area.cities.push({ city: h.city, st: h.st });
    write(box, area); input.value = ''; close(); paint(); input.focus();
  };

  input.addEventListener('input', draw);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' && hits.length) { ev.preventDefault(); active = (active + 1) % hits.length; mark(); }
    else if (ev.key === 'ArrowUp' && hits.length) { ev.preventDefault(); active = (active - 1 + hits.length) % hits.length; mark(); }
    else if (ev.key === 'Enter' && active >= 0 && hits[active]) { ev.preventDefault(); add(hits[active]); }
    else if (ev.key === 'Escape') { close(); }
  });
  list.addEventListener('mousedown', (ev) => {
    const i = (ev.target as HTMLElement).closest<HTMLElement>('[data-hit]')?.dataset.hit;
    if (i != null && hits[+i]) { ev.preventDefault(); add(hits[+i]); }
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
  chips.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement, area = read(box);
    const city = t.closest<HTMLElement>('[data-drop-city]')?.dataset.dropCity;
    const st = t.closest<HTMLElement>('[data-drop-state]')?.dataset.dropState;
    if (!city && !st) return;
    if (city) { const [s, c] = city.split('/'); area.cities = area.cities.filter((x) => !(x.st === s && x.city === c)); }
    if (st) area.states = area.states.filter((x) => x !== st);
    write(box, area); paint();
  });

  paint();
  return {
    set(area: ServeArea, nextHome?: Home | null) {
      if (nextHome !== undefined) HOME = nextHome;
      write(box, prefill(area));
      paint();
    },
    setHome(next: Home | null) {
      const area = read(box);
      HOME = next;
      if (empty(area)) write(box, prefill(area));
      paint();
    },
    get: () => read(box),
  };
}

/** Show or hide the picker from the choice cards, and keep the cards in sync. */
export function wireServeChoice(root: ParentNode, box: HTMLElement) {
  const cards = root.querySelector<HTMLElement>('[data-serve-choice]');
  const sync = () => {
    const on = !!root.querySelector<HTMLInputElement>('input[name=serviceArea][value=on]')?.checked;
    box.hidden = !on;
    cards?.querySelectorAll('.serve-card').forEach((card) => card.classList.toggle('is-on', !!card.querySelector<HTMLInputElement>('input')?.checked));
  };
  root.querySelectorAll('input[name=serviceArea]').forEach((el) => el.addEventListener('change', sync));
  sync();
  return sync;
}
