// The owner hides the address: nothing that leads to it may be saved (the repository is public)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withoutStreet, linkRef, lookupFor, choose } from '../src/lib/maps-link';

test('only the city of a hidden address is saved, and its link still finds the business', () => {
  const r = { place_id: 'ChIJx', cid: '741824556230676038', data_id: '0x87cf0d7a59330be7:0xa4b7d80e7ca8e46', title: 'Kind & Air', phone: '(251) 555-0100', address: '12 Secret Ln, Gulf Shores, AL 36542',
    complete_address: { street: '12 Secret Ln', city: 'Gulf Shores', postal_code: '36542', state: 'Alabama', country: 'US' }, latitude: 30.246123, longitude: -87.700812, longtitude: -87.700812,
    link: 'https://www.google.com/maps/place/Kind+%26+Air/@30.246123,-87.700812,17z/data=!3m1!1s0x87cf0d7a59330be7:0xa4b7d80e7ca8e46!8m2!3d30.246123!4d-87.700812' };
  const s = withoutStreet(r), all = JSON.stringify(s);
  for (const x of ['Secret', '36542', '246123', '700812', '0x87cf']) assert.ok(!all.includes(x), x);
  assert.equal(s.complete_address.city, 'Gulf Shores'); assert.equal(s.latitude, 30.25); assert.equal(s.phone, r.phone);
  assert.equal(linkRef(s.link).cid, r.cid); assert.equal(lookupFor(s.link), s.link); assert.deepEqual(choose([r], linkRef(s.link)), { row: r });
  const bare = withoutStreet({ ...r, complete_address: undefined, cid: '' });
  assert.deepEqual([bare.complete_address.city, bare.complete_address.state, linkRef(bare.link).cid], ['Gulf Shores', 'AL', r.cid]);
});
