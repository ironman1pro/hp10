// Opening hours Google shows must never end up as "Hours not listed" (Jan 2027: Liquid HVAC, Reasonable Painters, Wilson Scott II).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseWeek, hoursLines } from '../src/lib/hours';

test('hours as the Google profile writes them are read right', () => {
  const week = (weekday: string, sat: string, sun: string) => parseWeek({ Saturday: [sat], Sunday: [sun], Monday: [weekday], Tuesday: [weekday], Wednesday: [weekday], Thursday: [weekday], Friday: [weekday] });
  assert.deepEqual(hoursLines(week('Open 24 hours', 'Open 24 hours', 'Open 24 hours')), ['Open 24 hours, every day']);
  assert.deepEqual(week('8\u202fAM–6\u202fPM', '9\u202fAM–5\u202fPM', '8\u202fAM–8\u202fPM'), [[[480, 1200]], [[480, 1080]], [[480, 1080]], [[480, 1080]], [[480, 1080]], [[480, 1080]], [[540, 1020]]]);
  assert.deepEqual(week('8 AM–6 PM', '8 AM–6 PM', 'Closed')![0], []);
});

test('every lookup ends with the second look for missing hours', () => {
  assert.match(fs.readFileSync('scripts/run-scraper.sh', 'utf8'), /fill-hours\.cjs "\$RESULTS"/);
  for (const f of ['add-business', 'listings', 'check']) assert.match(fs.readFileSync(`.github/workflows/${f}.yml`, 'utf8'), /run-scraper\.sh/);
});
