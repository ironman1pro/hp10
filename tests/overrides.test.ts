// Changes made by hand in the admin: what may be saved, and what the site then shows.  npx tsx --test tests/*.test.ts
import test from 'node:test'; import assert from 'node:assert/strict';
import { readChanges } from '../functions/api/admin/override';
import { applyOverride, type Business } from '../src/lib/model';

const biz = (x = {}) => ({ id: 'ChIJx', slug: 'joes-austin-tx', name: "Joe's", service: 'plumbers', category: 'Plumber', categories: ['Plumber', 'HVAC contractor'], st: 'tx', city: 'austin', hood: null,
  street: '1 Main St', zip: '78701', lat: 30.27, lng: -97.74, phone: '(512) 555-0100', website: 'https://joes.com/', rating: 4.8, reviews: 100, hours: null, mapsUrl: 'x', checked: '2026-12-22', firstSeen: '2026-11-02', ...x }) as Business;
const WEEK = [[], [[480, 1020]], [], [], [], [], []];

test('good values are saved tidy', () => {
  assert.deepEqual(readChanges({ id: 'ChIJx', name: '  Joe   & Sons ', phone: '+1 512.555.0199', website: 'joes.com', street: '', zip: '78704', service: 'hvac', place: 'tx/dallas', hours: WEEK }),
    { name: 'Joe & Sons', phone: '(512) 555-0199', website: 'https://joes.com/', street: '', zip: '78704', service: 'hvac', place: 'tx/dallas', hours: WEEK }); });
test('bad values are refused with a reason', () => {
  for (const x of [{ name: ' ' }, { phone: '555' }, { website: 'javascript:alert(1)' }, { website: 'no spaces here' }, { zip: '7870' }, { service: 'bakers' }, { place: '../x' }, { hours: [] }, { hours: [[], [], [], [], [], [], []] }, { hours: [[[600, 500]], [], [], [], [], [], []] }, { description: 'x'.repeat(601) }])
    assert.equal(typeof readChanges({ id: 'ChIJx', ...x }), 'string', JSON.stringify(x)); });
test("Google's rating and review count can't be changed by hand", () => {
  assert.deepEqual(readChanges({ id: 'ChIJx', rating: 5, reviews: 9999 }), {});
  const b = applyOverride(biz(), { rating: 5, reviews: 9999 }); assert.equal(b.rating, 4.8); assert.equal(b.reviews, 100);
  assert.deepEqual(readChanges({ id: 'manual-joes', rating: 4.9, reviews: 12 }), { rating: 4.9, reviews: 12 }); });
test('a new service and city move it, and its page address stays', () => {
  const b = applyOverride(biz(), { service: 'hvac', place: 'tx/dallas', zip: '75201' });
  assert.deepEqual([b.service, b.category, b.st, b.city, b.lat, b.slug], ['hvac', 'HVAC contractor', 'tx', 'dallas', 0, 'joes-austin-tx']); });
test('nothing changed = nothing touched, and an unknown city is ignored', () => { assert.deepEqual(applyOverride(biz(), {}), biz()); assert.equal(applyOverride(biz(), { place: 'tx/nowhere' }).city, 'austin'); });
test('a hide records whether it was an admin removal or a block', () => {
  assert.deepEqual(readChanges({ id: 'ChIJx', hide: true }), { hide: true, off: 'admin' });
  assert.deepEqual(readChanges({ id: 'ChIJx', hide: true, off: 'block' }), { hide: true, off: 'block' });
  assert.deepEqual(readChanges({ id: 'ChIJx', off: 'block' }), {});
});
test('service-area flag can be set or cleared by hand', () => {
  assert.equal(readChanges({ id: 'ChIJx', serviceArea: true }).serviceArea, true);
  assert.equal(readChanges({ id: 'ChIJx', serviceArea: false }).serviceArea, false);
  assert.equal(applyOverride(biz(), { serviceArea: true }).serviceArea, true);
  assert.equal(applyOverride(biz({ serviceArea: true }), { serviceArea: false }).serviceArea, undefined);
  assert.equal(applyOverride(biz(), {}).street, '1 Main St');
  assert.deepEqual(readChanges({ id: 'ChIJx', serves: { cities: [{ city: 'austin', st: 'tx' }, { city: 'round-rock', st: 'tx' }], states: [] } }).servesCities, [{ city: 'austin', st: 'tx' }, { city: 'round-rock', st: 'tx' }]);
});
test('a service area changed by hand wins over what the owner sent', async () => { const { model } = await import('../src/lib/model'), b = model().pros.find((x) => x.slug === 'hvac-master-heating-and-air-conditioning-llc-highlandville-mo')!;
  assert.deepEqual(b.servesCities, [{ city: 'branson', st: 'mo' }]); assert.equal(b.servesText, 'Serving the Branson area'); });
