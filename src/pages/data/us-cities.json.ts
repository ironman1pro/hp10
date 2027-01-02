// The city picker's list (src/client/serve-pick.ts), loaded only when someone starts picking: [state, abbreviation, name, cities][].
// A city is "Name" or "Name|thousands of people", biggest first, so the one people mean comes up first.
import type { APIRoute } from 'astro';
import { STATES } from '../../lib/places';
import { allUsCities } from '../../lib/us-cities';
export const GET: APIRoute = () => {
  const by = new Map<string, string[]>();
  for (const c of allUsCities().sort((a, b) => b.people - a.people || a.name.localeCompare(b.name))) { const k = Math.round(c.people / 1000); by.set(c.st, [...(by.get(c.st) || []), k ? `${c.name}|${k}` : c.name]); }
  return new Response(JSON.stringify(STATES.map((s) => [s.slug, s.abbr, s.name, by.get(s.slug) || []])), { headers: { 'Content-Type': 'application/json' } });
};
