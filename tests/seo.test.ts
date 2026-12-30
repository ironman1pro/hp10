import test from 'node:test';
import assert from 'node:assert/strict';
import { cityTitle, listAnswer, listDesc, listTitle, proDesc, proTitle } from '../src/lib/seo';
import { titleYear } from '../src/config';

test('business titles keep name, city, Reviews and stay near 60 characters', () => {
  const t = proTitle({ name: 'Ox Strong Moving', city: 'Tampa', rating: 4.9, reviews: 467, trade: 'Mover' });
  assert.match(t, /Ox Strong Moving/);
  assert.match(t, /Tampa/);
  assert.match(t, /Reviews/);
  assert.ok(t.length <= 60, t);
  const long = proTitle({ name: 'Green Army Healthy Home and Pest Solutions', city: 'Houston', rating: 4.9, reviews: 200, trade: 'Pest control company' });
  assert.match(long, /Houston Reviews/);
  assert.ok(long.length <= 60, long);
});

test('list titles keep Best 10, city and titleYear', () => {
  const t = listTitle('Plumbers', 'Austin, TX', 'Austin');
  assert.equal(t, `Best 10 Plumbers in Austin, TX (${titleYear()})`);
  assert.ok(t.length <= 60);
  const long = listTitle('Water Softener & Filter Installers', 'Scottsdale, AZ', 'Scottsdale');
  assert.ok(long.length <= 60, long);
  assert.match(long, /Best 10/);
  assert.match(long, new RegExp(String(titleYear())));
});

test('descriptions stay within 160 characters and use real ratings', () => {
  const d = proDesc({ name: 'Ox Strong Moving', city: 'Tampa', st: 'FL', trade: 'mover', rating: 4.9, reviews: 467, checked: '2026-12-30' });
  assert.ok(d.length <= 160 && d.length >= 140, `${d.length} ${d}`);
  assert.match(d, /4\.9/);
  assert.match(d, /467/);
  const ld = listDesc({ n: 10, low: 'plumbers', where: 'Austin, TX', lead: 'Example Plumbing', rating: 4.9, reviews: 1240, avg: '4.8' });
  assert.ok(ld.length <= 160 && ld.length >= 140, `${ld.length} ${ld}`);
  assert.match(ld, /checked weekly/i);
});

test('short answers name the top three from list data', () => {
  const a = listAnswer({
    one: 'plumber', prep: 'in', where: 'Phoenix, AZ', checked: '2026-12-30',
    items: [
      { name: 'Alpha Plumbing', rating: 4.9, reviews: 1240 },
      { name: 'Beta Plumbing', rating: 4.8, reviews: 800 },
      { name: 'Gamma Plumbing', rating: 4.8, reviews: 700 },
    ],
  });
  assert.match(a, /Alpha Plumbing/);
  assert.match(a, /Beta Plumbing/);
  assert.match(a, /Gamma Plumbing/);
  assert.match(a, /1,240/);
  assert.match(a, /checked weekly/i);
  assert.match(a, /Dec 30, 2026/);
});

test('city titles keep the year', () => {
  assert.equal(cityTitle('Phoenix, AZ'), `Best Home Pros in Phoenix, AZ (${titleYear()})`);
});
