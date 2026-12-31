import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArea, serveLabel, areaServedLD, servesPlace, defaultArea } from '../src/lib/service-area';

test('service area is structured cities and states, not free text', () => {
  assert.deepEqual(parseArea({ cities: [{ city: 'Austin', st: 'TX' }, { city: 'Round Rock', st: 'tx' }], states: ['TX'] }), {
    cities: [{ city: 'austin', st: 'tx' }, { city: 'round-rock', st: 'tx' }], states: ['tx'],
  });
  assert.equal(typeof parseArea({ cities: [{ city: 'Austin' }], states: [] }), 'string');
  assert.equal(typeof parseArea('Austin and Round Rock'), 'string');
});

test('public label and JSON-LD use city and state names', () => {
  const cities = { cities: [{ city: 'austin', st: 'tx' }, { city: 'round-rock', st: 'tx' }, { city: 'georgetown', st: 'tx' }], states: [] };
  assert.equal(serveLabel(cities), 'Serving Austin, Round Rock & Georgetown, TX');
  assert.equal(serveLabel({ cities: [], states: ['tx'] }), 'Serving all of Texas');
  assert.deepEqual(areaServedLD({ cities: [], states: ['tx'] }), { '@type': 'State', name: 'Texas' });
  const ld = areaServedLD(cities) as { '@type': string; name: string }[];
  assert.equal(ld[0]['@type'], 'City');
  assert.match(ld[0].name, /Austin, TX/);
});

test('a listing serves its default city, extra cities, or a whole state', () => {
  const home = { serviceArea: true, city: 'austin', st: 'tx' };
  assert.equal(servesPlace(home, 'tx', 'austin'), true);
  assert.equal(servesPlace(home, 'tx', 'dallas'), false);
  assert.equal(servesPlace({ ...home, servesCities: [{ city: 'dallas', st: 'tx' }] }, 'tx', 'dallas'), true);
  assert.equal(servesPlace({ ...home, servesStates: ['tx'] }, 'tx', 'houston'), true);
  assert.deepEqual(defaultArea(home), { cities: [{ city: 'austin', st: 'tx' }], states: [] });
});
