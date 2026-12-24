// How fast new cities go live: at most `perWeek` new cities in any 7 days in a row, spread out (2 a week = at least 3 days apart).
// The number is set in the admin (Cities -> New cities per week) and kept in data/settings.json. 0 = paused.
// A city counts on the day its first list went live, taken from data/publish-state.json, so the limit can't drift: a failed
// scrape, a re-scrape of a live city or a city with too few businesses never uses up a turn. Every path that publishes
// (nightly plan, "Start now", the GitHub buttons) goes through these functions. No imports from node: the admin uses them too.
export type PublishedLists = Record<string, string>; // "tx/austin/plumbers" -> "2026-11-02"
export interface Settings { citiesPerWeek?: number }
const DAY = 864e5;
export const MAX_PER_WEEK = 7;
/** The number from the settings. Anything missing or odd means 1, never "no limit". */
export const perWeekOf = (s: Settings | null | undefined) => { const n = s?.citiesPerWeek; return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_PER_WEEK ? n : 1; };
export const paceText = (n: number) => (n === 0 ? 'New cities are paused' : `At most ${n} new ${n === 1 ? 'city' : 'cities'} a week`);
export const cityKey = (listKey: string) => listKey.split('/').slice(0, 2).join('/');
export const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);

/** City -> the day its first list went live. */
export function firstLive(lists: PublishedLists): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, d] of Object.entries(lists)) { const c = cityKey(k); if (d && (!out[c] || d < out[c])) out[c] = d; }
  return out;
}
/** The days the latest cities went live, oldest first (all the limit needs to know). */
export const goLiveDays = (lists: PublishedLists) => Object.values(firstLive(lists)).sort().slice(-MAX_PER_WEEK);

const PAUSED = '9999-12-31';
/** The first day another new city may go live, given the days of the latest ones ('' = any day, '9999-12-31' = paused). */
export function openAfter(days: string[], perWeek: number): string {
  if (perWeek < 1) return PAUSED;
  const d = [...days].sort(), last = d[d.length - 1], nth = d[d.length - perWeek];
  if (!last) return '';
  const spread = addDays(last, Math.floor(7 / perWeek)), week = nth ? addDays(nth, 7) : '';
  return spread > week ? spread : week;
}
export const nextOpenDay = (lists: PublishedLists, perWeek: number) => openAfter(goLiveDays(lists), perWeek);
export const slotOpen = (lists: PublishedLists, today: string, perWeek: number) => today >= nextOpenDay(lists, perWeek);
/** Live cities can always be updated; a new one needs an open turn. */
export const mayGoLive = (city: string, lists: PublishedLists, today: string, perWeek: number) => !!firstLive(lists)[city] || slotOpen(lists, today, perWeek);
/** The earliest day each of `n` waiting new cities can go live (empty when paused). */
export function turns(n: number, days: string[], today: string, perWeek: number): string[] {
  const all = [...days].sort(), out: string[] = [];
  if (perWeek < 1) return out;
  for (let i = 0; i < n; i++) { const o = openAfter(all, perWeek), d = o > today ? o : today; out.push(d); all.push(d); }
  return out;
}
