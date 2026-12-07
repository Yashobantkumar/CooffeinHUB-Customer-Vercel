import test from 'node:test';
import assert from 'node:assert/strict';
import { DomainError, assertCapacity, bookingSlot, businessTimestamp, fingerprint, isDate, normalizePayload, validateCake } from '../../functions/src/domain.js';

const common = { requestId: 'a-request-id-that-is-long-enough', name: 'Aarav Sharma', email: 'aarav@example.com' };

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
  assert.throws(() => validateCake(data, cake, Date.parse('2026-11-28T06:00:00.000Z')), error => error.details.updatedTotalPaise === 260000);
});

test('cake and celebration requests are not filtered by café opening hours', () => {
  const now = Date.parse('2026-11-28T06:00:00.000Z');
  const cake = { name: 'Berry cake', published: true, price: 600, stock: 2, isAvailable: true };
  const cakeRequest = { cakeId: 'berry-cake', variantId: 'listed-cake', quantity: 1, expectedTotalPaise: 60000, date: '2026-11-29', time: '23:00' };
  assert.equal(validateCake(cakeRequest, cake, now).totalPaise, 60000);
  const settings = { enabled: true, leadHours: 0, advanceDays: 90, maxGuests: 5, blockedDates: [], slots: [{ id: 'late', start: '23:00', end: '23:30', capacity: 5 }] };
  assert.equal(bookingSlot({ date: '2026-11-29', timeSlot: 'late', guests: 2 }, settings, now).id, 'late');
});

test('capacity checks prevent overbooking and count guests', () => {
  assert.equal(assertCapacity(4, 3, 8), 7);
  assert.throws(() => assertCapacity(6, 3, 8), error => error.code === 'resource-exhausted');
});
