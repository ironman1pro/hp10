// Opening hours: parse the scraper's text, summarize for people, format for schema.org,
// and work out "open now" in the business's own time zone.
//
// Normalized format: 7 entries, index 0 = Sunday. Each entry is a list of [openMinute, closeMinute].
// A close past midnight is stored as > 1440. Empty list = closed that day.

export type Week = number[][][];

export const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LD = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseTime(t: string, fallbackPm: boolean | null): number | null {
  const s = t.trim().toLowerCase();
  if (s === 'midnight') return 0;
  if (s === 'noon') return 720;
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  const min = m[2] ? parseInt(m[2], 10) : 0;
  const ap = m[3] ? m[3][0] : fallbackPm === null ? null : fallbackPm ? 'p' : 'a';
  if (ap === 'p') h += 12;
  if (ap === null && parseInt(m[1], 10) === 24) h = 24;
  return h * 60 + min;
}

/** "8 AM–5 PM", "8:30 am–12 pm", "11–2 PM", "Open 24 hours", "Closed" -> [[open, close]] */
export function parseSlots(values: string[]): number[][] {
  const out: number[][] = [];
  for (const raw of values || []) {
    const v = raw.replace(/[  ]/g, ' ').trim();
    const low = v.toLowerCase();
    if (!v || low.startsWith('closed')) continue;
    if (low.includes('24 hours')) { out.push([0, 1440]); continue; }
    const parts = v.split(/\s*(?:–|—|-|to)\s*/i);
    if (parts.length !== 2) continue;
    const endPm = /p/i.test(parts[1]);
    const close = parseTime(parts[1], null);
    let open = parseTime(parts[0], /[ap]/i.test(parts[0]) ? null : endPm);
    if (open === null || close === null) continue;
    let c = close === 0 ? 1440 : close;
    // "11–2 PM": open inherited PM but that would be after close, so it was AM
    if (!/[ap]/i.test(parts[0]) && open > c && open >= 720) open -= 720;
    if (c <= open) c += 1440; // overnight
    out.push([open, c]);
  }
  return out;
}

/** Scraper format { "Monday": ["8 AM–5 PM"], ... } -> Week. Returns null if there are no hours. */
export function parseWeek(h: Record<string, string[]> | null | undefined): Week | null {
  if (!h || typeof h !== 'object' || !Object.keys(h).length) return null;
  const week: Week = [[], [], [], [], [], [], []];
  let any = false;
  for (const [k, v] of Object.entries(h)) {
    const i = DAY_KEYS.indexOf(k.toLowerCase().trim());
    if (i < 0) continue;
    any = true;
    week[i] = parseSlots(Array.isArray(v) ? v : [String(v)]);
  }
  return any ? week : null;
}

export const is247 = (w: Week | null) => !!w && w.every((d) => d.length === 1 && d[0][0] === 0 && d[0][1] >= 1440);
export const opensWeekend = (w: Week | null) => !!w && (w[6].length > 0 || w[0].length > 0);

function clock(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mm = m % 60;
  const h12 = h % 12 || 12;
  return h12 + (mm ? ':' + String(mm).padStart(2, '0') : '') + ' ' + (h < 12 ? 'AM' : 'PM');
}
const hhmm = (min: number) => {
  const x = min === 1440 ? 1439 : min % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};
const daySig = (d: number[][]) => d.map((s) => s.join('-')).join(',');
const slotText = (d: number[][]) => d.map(([o, c]) => (o === 0 && c >= 1440 ? 'open 24 hours' : clock(o) + ' – ' + clock(c))).join(', ');

/** Groups of consecutive days (Mon..Sun order) with the same hours. */
function groups(w: Week) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const out: { days: number[]; slots: number[][] }[] = [];
  for (const d of order) {
    const last = out[out.length - 1];
    if (last && daySig(last.slots) === daySig(w[d])) last.days.push(d);
    else out.push({ days: [d], slots: w[d] });
  }
  return out;
}
const dayRange = (days: number[]) =>
  days.length === 7 ? 'Every day' : days.length === 1 ? SHORT[days[0]] : SHORT[days[0]] + '–' + SHORT[days[days.length - 1]];

/** Short human summary, e.g. "Mon–Fri, 8 AM – 5 PM" or lines for each group. */
export function hoursLines(w: Week | null): string[] {
  if (!w) return ['Hours not listed'];
  if (is247(w)) return ['Open 24 hours, every day'];
  return groups(w).filter((g) => g.slots.length).map((g) => dayRange(g.days) + ', ' + slotText(g.slots));
}
export const hoursSummary = (w: Week | null) => {
  const l = hoursLines(w);
  return l.length <= 2 ? l.join('; ') : l[0] + ' (see hours)';
};

/** schema.org openingHours strings, e.g. ["Mo-Fr 08:00-17:00"] */
export function hoursLD(w: Week | null): string[] | undefined {
  if (!w) return undefined;
  if (is247(w)) return ['Mo-Su 00:00-23:59'];
  const out: string[] = [];
  for (const g of groups(w)) {
    if (!g.slots.length) continue;
    const d = g.days.length === 1 ? LD[g.days[0]] : LD[g.days[0]] + '-' + LD[g.days[g.days.length - 1]];
    for (const [o, c] of g.slots) out.push(d + ' ' + hhmm(o) + '-' + hhmm(c));
  }
  return out;
}

/** Open-now label. Runs in the browser too (copied into the client script as plain JS logic). */
export function openState(w: Week | null, tz: string, now = new Date()): { cls: string; txt: string } {
  if (!w) return { cls: '', txt: 'Hours not listed' };
  if (is247(w)) return { cls: 'always', txt: 'Open 24/7' };
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now);
    const day = SHORT.indexOf(parts.find((p) => p.type === 'weekday')!.value);
    const t = (parseInt(parts.find((p) => p.type === 'hour')!.value, 10) % 24) * 60 + parseInt(parts.find((p) => p.type === 'minute')!.value, 10);
    const prev = w[(day + 6) % 7];
    for (const [o, c] of prev) if (c > 1440 && t < c - 1440) return { cls: 'open', txt: 'Open now · until ' + clock(c) };
    for (const [o, c] of w[day]) {
      if (t >= o && t < c) return { cls: 'open', txt: o === 0 && c >= 1440 ? 'Open 24 hours today' : 'Open now · until ' + clock(c) };
    }
    const later = w[day].find(([o]) => o > t);
    if (later) return { cls: 'closed', txt: 'Closed · opens ' + clock(later[0]) + ' today' };
    for (let k = 1; k <= 7; k++) {
      const d = (day + k) % 7;
      if (w[d].length) return { cls: 'closed', txt: 'Closed · opens ' + (k === 1 ? 'tomorrow' : SHORT[d]) + ' ' + clock(w[d][0][0]) };
    }
  } catch {}
  return { cls: '', txt: hoursSummary(w) };
}
