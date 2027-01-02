import test from 'node:test';
import assert from 'node:assert/strict';
import { oneOf } from '../src/data/services';
test('an office cleaning company is not called a house cleaner', () => {
  const s = 'house-cleaners';
  assert.equal(oneOf({ service: s, category: 'Janitorial service', categories: ['Janitorial service', 'Service establishment'] }), 'commercial cleaner');
  assert.equal(oneOf({ service: s, category: 'Janitorial service', categories: ['Janitorial service', 'House cleaning service'] }), 'house cleaner');
  assert.equal(oneOf({ service: s, category: 'House cleaning service', categories: ['House cleaning service'] }), 'house cleaner');
});
