// Every US state (and DC), so a business anywhere in the country can have a page. The ones with Top 10 cities are set up in
// data/config/places.json; any other state comes from here and is written into that file when its first business is added
// (scripts/import.ts).  [abbreviation, name, main time zone]
const E = 'America/New_York', C = 'America/Chicago', M = 'America/Denver', P = 'America/Los_Angeles';
export const US_STATES: [string, string, string][] = [
  ['AL', 'Alabama', C], ['AK', 'Alaska', 'America/Anchorage'], ['AZ', 'Arizona', 'America/Phoenix'], ['AR', 'Arkansas', C], ['CA', 'California', P], ['CO', 'Colorado', M],
  ['CT', 'Connecticut', E], ['DE', 'Delaware', E], ['DC', 'District of Columbia', E], ['FL', 'Florida', E], ['GA', 'Georgia', E], ['HI', 'Hawaii', 'Pacific/Honolulu'],
  ['ID', 'Idaho', 'America/Boise'], ['IL', 'Illinois', C], ['IN', 'Indiana', 'America/Indiana/Indianapolis'], ['IA', 'Iowa', C], ['KS', 'Kansas', C], ['KY', 'Kentucky', E],
  ['LA', 'Louisiana', C], ['ME', 'Maine', E], ['MD', 'Maryland', E], ['MA', 'Massachusetts', E], ['MI', 'Michigan', 'America/Detroit'], ['MN', 'Minnesota', C],
  ['MS', 'Mississippi', C], ['MO', 'Missouri', C], ['MT', 'Montana', M], ['NE', 'Nebraska', C], ['NV', 'Nevada', P], ['NH', 'New Hampshire', E], ['NJ', 'New Jersey', E],
  ['NM', 'New Mexico', M], ['NY', 'New York', E], ['NC', 'North Carolina', E], ['ND', 'North Dakota', C], ['OH', 'Ohio', E], ['OK', 'Oklahoma', C], ['OR', 'Oregon', P],
  ['PA', 'Pennsylvania', E], ['RI', 'Rhode Island', E], ['SC', 'South Carolina', E], ['SD', 'South Dakota', C], ['TN', 'Tennessee', C], ['TX', 'Texas', C], ['UT', 'Utah', M],
  ['VT', 'Vermont', E], ['VA', 'Virginia', E], ['WA', 'Washington', P], ['WV', 'West Virginia', E], ['WI', 'Wisconsin', C], ['WY', 'Wyoming', M],
];
/** Parts of a state on another clock, close enough for towns away from the line: [state, time zone, is it there?]. */
const PARTS: [string, string, (lat: number, lng: number) => boolean][] = [
  ['tx', M, (_, g) => g < -104.9], ['fl', C, (_, g) => g < -85.05], ['tn', E, (l, g) => g > -84.95 || (l < 35.6 && g > -85.45)], ['ky', C, (_, g) => g < -86.1],
  ['in', C, (l, g) => (l > 41.2 && g < -86.7) || (l > 40.7 && g < -87.1) || (l < 38.4 && g < -86.9)], ['mi', C, (l, g) => g < -87.4 && l > 45 && l < 46.7],
  ['nd', M, (l, g) => g < -101.6 && l < 47.3], ['sd', M, (_, g) => g < -100.6], ['ne', M, (_, g) => g < -101.4], ['ks', M, (l, g) => g < -101.5 && l > 37.7],
  ['id', P, (l) => l > 45.6], ['or', 'America/Boise', (l, g) => g > -117.3 && l > 42.4 && l < 44.5],
];
/** The time zone at a place, for "Open now" and opening hours. */
export const tzAt = (st: { slug: string; tz: string }, lat?: number, lng?: number) => (lat && lng && PARTS.find(([s, , f]) => s === st.slug && f(lat, lng))?.[1]) || st.tz;
