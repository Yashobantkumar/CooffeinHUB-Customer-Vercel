import test from 'node:test';
import assert from 'node:assert/strict';
import { DomainError, assertCapacity, businessTimestamp, fingerprint, isDate, normalizePayload, validateCake, withinOpeningHours } from '../../functions/src/domain.js';

const common = { requestId: 'a-request-id-that-is-long-enough', name: 'Aarav Sharma', email: 'aarav@example.com' };
const cafe = { closureDates: [], openingHours: { sat: { open: '08:00', close: '22:00' }, sun: { open: '08:00', close: '22:00' } } };

test('calendar date parser rejects impossible dates and India date boundaries are explicit', () => {
  assert.equal(isDate('2026-02-29'), false);
  assert.equal(isDate('2028-02-29'), true);
  assert.equal(businessTimestamp('2026-11-28', '08:00'), Date.parse('2026-11-28T02:30:00.000Z'));
});

test('idempotency fingerprints ignore object key ordering', () => {
  assert.equal(fingerprint({ a: 1, b: { x: 2, y: 3 } }), fingerprint({ b: { y: 3, x: 2 }, a: 1 }));
});

test('customer cake payload normalizes fields and rejects a malformed email', () => {
  assert.equal(normalizePayload('cake', { ...common, phone: '+91 98765 43210', cakeId: 'berry-cake', variantId: '1-kg-eggless', quantity: 2, date: '2026-11-29', time: '12:00', expectedTotalPaise: 240000 }).phone, '+919876543210');
  assert.throws(() => normalizePayload('contact', { ...common, email: 'not-an-email', message: 'Hello there' }), error => error instanceof DomainError && Boolean(error.details.fieldErrors.email));
});

test('cake requests use current integer paise and return an updated total on price change', () => {
  const data = { cakeId: 'berry-cake', variantId: 'one-kilo', quantity: 2, expectedTotalPaise: 240000, date: '2026-11-29', time: '12:00' };
  const cake = { id: 'berry-cake', name: 'Berry cake', published: true, variants: [{ id: 'one-kilo', label: '1 kg', weightKg: 1, eggless: true, pricePaise: 130000, available: true }] };
  assert.throws(() => validateCake(data, cake, cafe, Date.parse('2026-11-28T06:00:00.000Z')), error => error.details.updatedTotalPaise === 260000);
});

test('opening intervals include overnight time and stop at closures', () => {
  const overnight = { closureDates: [], openingHours: { fri: { open: '20:00', close: '02:00' } } };
  assert.equal(withinOpeningHours(overnight, '2026-11-27', '23:00', '01:00'), true);
  assert.equal(withinOpeningHours({ ...overnight, closureDates: ['2026-11-28'] }, '2026-11-27', '23:00', '01:00'), false);
});

test('capacity checks prevent overbooking and count guests', () => {
  assert.equal(assertCapacity(4, 3, 8), 7);
  assert.throws(() => assertCapacity(6, 3, 8), error => error.code === 'resource-exhausted');
});
