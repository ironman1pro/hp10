import type { APIRoute } from 'astro';
import { SERVICES } from '../data/services';
import { liveStates, liveCities, liveHoods, liveServicesInCity, liveServicesInHood, liveCitiesForService } from '../lib/model';

// Small index for the search popup: only places with at least one live list.
// k: 0 city, 1 neighborhood, 2 state. sv: live services. ll: lat/lng for "Use my current location".
export const GET: APIRoute = () => {
  const places: object[] = [];
  const popular: string[] = [];
  for (const st of liveStates()) {
    const cities = liveCities(st);
    places.push({ k: 2, n: st.name, s: st.name, sub: `State · ${cities.length} ${cities.length === 1 ? 'city' : 'cities'}`, u: st.slug,
      o: st.name.toLowerCase(), t: `${st.name} ${st.abbr}`.toLowerCase(), sv: SERVICES.filter((s) => liveCitiesForService(st, s).length).map((s) => s.slug) });
    for (const c of cities) {
      places.push({ k: 0, n: `${c.name}, ${st.abbr}`, s: c.name, sub: `City in ${st.name}`, u: `${st.slug}/${c.slug}`,
        o: `${c.name} ${c.aliases.join(' ')}`.toLowerCase(), t: `${c.name} ${st.name} ${st.abbr} ${c.aliases.join(' ')}`.toLowerCase(),
        ll: [c.lat, c.lng], sv: liveServicesInCity(c).map((s) => s.slug) });
      for (const h of liveHoods(c)) {
        places.push({ k: 1, n: h.name, s: `${h.name}, ${c.name}`, sub: `${c.name}, ${st.abbr} · ZIP ${h.zips.join(', ')}`, u: `${st.slug}/${c.slug}/${h.slug}`,
          o: h.name.toLowerCase(), z: h.zips.join(' '), t: `${h.name} ${c.name} ${st.name} ${st.abbr} ${h.zips.join(' ')}`.toLowerCase(),
          ll: [h.lat, h.lng], sv: liveServicesInHood(h).map((s) => s.slug) });
      }
    }
  }
  // Popular cities: the first city of each state, then the second, and so on (config order = biggest first)
  const lists = liveStates().map((st) => liveCities(st).map((c) => `${st.slug}/${c.slug}`));
  for (let i = 0; popular.length < 8 && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && popular.length < 8) popular.push(l[i]);
  return new Response(JSON.stringify({ places, popular, states: liveStates().map((s) => s.name) }), { headers: { 'Content-Type': 'application/json' } });
};
