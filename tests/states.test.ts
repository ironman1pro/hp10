// Every US state is accepted, and "Open now" uses the right clock.  npx tsx --test tests/*.test.ts
import test from 'node:test'; import assert from 'node:assert/strict';
import { STATES, stateByAbbr } from '../src/lib/places';
import { US_STATES, tzAt } from '../src/data/states';
import { liveStates } from '../src/lib/model';
test('all 50 states and DC, once each', () => { assert.equal(US_STATES.length, 51); assert.equal(STATES.length, 51); assert.equal(new Set(STATES.map((s) => s.slug)).size, 51); });
test('names and time zones agree with places.json', () => { for (const [a, n, tz] of US_STATES) { const s = stateByAbbr(a)!; assert.equal(s.name, n); const at = (z: string) => ['2026-01-15T12:00Z', '2026-07-15T12:00Z'].map((d) => new Date(d).toLocaleTimeString('en-US', { timeZone: z })).join(); assert.equal(at(s.tz), at(tz), a); } });
test('extra states never show up as places with lists', () => assert.ok(liveStates().every((s) => !s.extra)));
test('towns on another clock than most of their state', () => { const t = (a: string, l: number, g: number) => tzAt(stateByAbbr(a)!, l, g);
  assert.equal(t('TX', 31.76, -106.49), 'America/Denver'); assert.equal(t('TX', 30.27, -97.74), 'America/Chicago'); assert.equal(t('TN', 35.96, -83.92), 'America/New_York'); assert.equal(t('TN', 36.16, -86.78), 'America/Chicago'); assert.equal(t('TN', 35.05, -85.31), 'America/New_York');
  assert.equal(t('FL', 30.42, -87.22), 'America/Chicago'); assert.equal(t('FL', 30.44, -84.28), 'America/New_York'); assert.equal(t('SD', 44.08, -103.23), 'America/Denver'); assert.equal(t('KY', 36.99, -86.44), 'America/Chicago'); assert.equal(t('KY', 38.25, -85.76), 'America/New_York');
  assert.equal(t('ID', 47.68, -116.78), 'America/Los_Angeles'); assert.equal(t('IN', 41.59, -87.35), 'America/Chicago'); assert.equal(t('IN', 41.68, -86.25), 'America/Indiana/Indianapolis'); assert.equal(t('NE', 41.87, -103.66), 'America/Denver'); });
