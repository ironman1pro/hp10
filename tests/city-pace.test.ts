import test from 'node:test'; import assert from 'node:assert/strict';
import { firstLive, nextOpenDay, slotOpen, mayGoLive, turns, goLiveDays, perWeekOf } from '../src/lib/city-pace';
const L = { 'tx/austin/plumbers': '2026-11-02', 'tx/austin/hvac': '2026-12-20', 'ny/bronx/movers': '2026-12-19', 'ny/new-york/hvac': '2026-12-19' };
test('a city counts from its first list only', () => { assert.equal(firstLive(L)['tx/austin'], '2026-11-02'); assert.equal(nextOpenDay(L, 1), '2026-12-26'); });
test('exactly 7 days', () => { assert.equal(slotOpen(L, '2026-12-25', 1), false); assert.equal(slotOpen(L, '2026-12-26', 1), true); });
test('live cities are never blocked', () => { assert.equal(mayGoLive('tx/austin', L, '2026-12-20', 1), true); assert.equal(mayGoLive('ca/fresno', L, '2026-12-20', 1), false); });
test('queue dates cross the year', () => { assert.deepEqual(turns(3, goLiveDays(L), '2026-12-24', 1), ['2026-12-26', '2027-01-02', '2027-01-09']); assert.deepEqual(turns(1, goLiveDays(L), '2027-02-10', 1), ['2027-02-10']); });
test('daylight saving change does not shift the date', () => assert.equal(nextOpenDay({ 'a/b/c': '2027-03-10' }, 1), '2027-03-17'));
test('empty site is open', () => assert.equal(slotOpen({}, '2026-01-01', 1), true));
test('every setting, trying every day for a year: never more than N in any 7 days, and N a week on average', () => {
  for (let n = 1; n <= 7; n++) {
    const lists: Record<string, string> = {}, days: number[] = []; let d = Date.UTC(2026, 11, 24);
    for (let i = 0; i < 364; i++, d += 864e5) { const t = new Date(d).toISOString().slice(0, 10), c = `x/c${i}`; if (mayGoLive(c, lists, t, n)) { lists[c + '/p'] = t; days.push(i); } }
    for (const a of days) assert.ok(days.filter((b) => b >= a && b < a + 7).length <= n, `${n} a week`);
    assert.ok(Math.abs(days.length - 52 * n) <= n, `${n} a week gave ${days.length}`);
  }
});
test('the dates shown are the dates used, also after changing the number', () => {
  for (let n = 1; n <= 7; n++) { const lists: Record<string, string> = { ...L }, shown = turns(6, goLiveDays(lists), '2026-12-24', n), real: string[] = [];
    for (let i = 0, d = Date.UTC(2026, 11, 24); real.length < 6; i++, d += 864e5) { const t = new Date(d).toISOString().slice(0, 10); if (mayGoLive(`x/c${i}`, lists, t, n)) { lists[`x/c${i}/p`] = t; real.push(t); } }
    assert.deepEqual(shown, real, String(n)); }
});
test('0 pauses new cities, live ones still update', () => { assert.equal(slotOpen(L, '2030-01-01', 0), false); assert.equal(slotOpen({}, '2030-01-01', 0), false); assert.equal(mayGoLive('tx/austin', L, '2026-12-24', 0), true); assert.deepEqual(turns(2, goLiveDays(L), '2026-12-24', 0), []); });
test('a missing or broken setting means 1 a week', () => { for (const x of [null, undefined, {}, { citiesPerWeek: '5' }, { citiesPerWeek: 99 }, { citiesPerWeek: -1 }, { citiesPerWeek: 1.5 }] as any[]) assert.equal(perWeekOf(x), 1); assert.equal(perWeekOf({ citiesPerWeek: 0 }), 0); assert.equal(perWeekOf({ citiesPerWeek: 3 }), 3); });
