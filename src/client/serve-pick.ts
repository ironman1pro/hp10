// City and state picker for service-area listings. Writes structured JSON into a hidden "serves" field.
type City = { slug: string; name: string };
type Place = { st: string; abbr: string; name: string; cities: City[] };
type Area = { cities: { city: string; st: string }[]; states: string[] };

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const read = (box: HTMLElement): Area => { try { const v = JSON.parse((box.querySelector<HTMLInputElement>('[name=serves]')?.value || '{}')); return { cities: v.cities || [], states: v.states || [] }; } catch { return { cities: [], states: [] }; } };
const write = (box: HTMLElement, area: Area) => { const f = box.querySelector<HTMLInputElement>('[name=serves]'); if (f) f.value = JSON.stringify(area); };

export function wireServePick(box: HTMLElement, places: Place[]) {
  const citiesBox = box.querySelector<HTMLElement>('[data-serve-cities]')!;
  const statesBox = box.querySelector<HTMLElement>('[data-serve-states]')!;
  const stSel = box.querySelector<HTMLSelectElement>('[data-serve-st]')!;
  const citySel = box.querySelector<HTMLSelectElement>('[data-serve-city]')!;
  const other = box.querySelector<HTMLInputElement>('[data-serve-other]')!;
  const stateAdd = box.querySelector<HTMLSelectElement>('[data-serve-state]')!;
  const fillCities = () => {
    const st = places.find((p) => p.st === stSel.value);
    citySel.innerHTML = '<option value="">Pick a city</option>' + (st?.cities || []).map((c) => `<option value="${c.slug}">${c.name}</option>`).join('') + '<option value="__other">Another city</option>';
    other.hidden = true; other.value = '';
  };
  const paint = () => {
    const area = read(box);
    const label = (st: string, city: string) => places.find((p) => p.st === st)?.cities.find((c) => c.slug === city)?.name || city;
    const abbr = (st: string) => places.find((p) => p.st === st)?.abbr || st.toUpperCase();
    citiesBox.innerHTML = area.cities.map((c) => `<li><span>${label(c.st, c.city)}, ${abbr(c.st)}</span><button type="button" data-drop-city="${c.st}/${c.city}">Remove</button></li>`).join('') || '<li class="muted">None yet. The Google Maps city is used if you leave this empty.</li>';
    statesBox.innerHTML = area.states.map((st) => `<li><span>All of ${places.find((p) => p.st === st)?.name || st}</span><button type="button" data-drop-state="${st}">Remove</button></li>`).join('') || '<li class="muted">No whole states yet.</li>';
  };
  stSel.innerHTML = places.map((p) => `<option value="${p.st}">${p.name}</option>`).join('');
  stateAdd.innerHTML = '<option value="">Add a state</option>' + places.map((p) => `<option value="${p.st}">All of ${p.name}</option>`).join('');
  fillCities(); paint();
  stSel.addEventListener('change', fillCities);
  citySel.addEventListener('change', () => { other.hidden = citySel.value !== '__other'; });
  box.querySelector('[data-add-city]')?.addEventListener('click', () => {
    const st = stSel.value, city = citySel.value === '__other' ? slugify(other.value) : citySel.value;
    if (!st || !city) return;
    const area = read(box);
    if (!area.cities.some((c) => c.st === st && c.city === city)) area.cities.push({ city, st });
    write(box, area); paint(); other.value = '';
  });
  box.querySelector('[data-add-state]')?.addEventListener('click', () => {
    const st = stateAdd.value; if (!st) return;
    const area = read(box); if (!area.states.includes(st)) area.states.push(st);
    write(box, area); paint();
  });
  box.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement, area = read(box);
    const city = t.closest<HTMLElement>('[data-drop-city]')?.dataset.dropCity;
    const st = t.closest<HTMLElement>('[data-drop-state]')?.dataset.dropState;
    if (city) { const [s, c] = city.split('/'); area.cities = area.cities.filter((x) => !(x.st === s && x.city === c)); write(box, area); paint(); }
    if (st) { area.states = area.states.filter((x) => x !== st); write(box, area); paint(); }
  });
  return {
    set(area: Area) { write(box, area); paint(); },
    get: () => read(box),
  };
}
