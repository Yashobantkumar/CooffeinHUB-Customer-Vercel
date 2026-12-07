import test from 'node:test';
import assert from 'node:assert/strict';
import { demoData } from '../../../shared/demo-data.js';
import { addDays, businessDate, validateBookingDate, validateCakeDate } from '../../src/utils/dateTime.js';

test('business dates use Asia/Kolkata at UTC day boundaries', () => {
  assert.equal(businessDate(new Date('2026-11-27T19:00:00.000Z')), '2026-11-28');
  assert.equal(addDays('2026-11-30', 2), '2026-12-02');
});

test('booking validation rejects past, blocked and too-late dates without café hours', () => {
  const now = new Date('2026-11-28T06:00:00.000Z');
  assert.match(validateBookingDate('2026-11-27', '10:00', demoData.booking, now), /future/);
  assert.match(validateBookingDate('2026-11-30', '10:00', { ...demoData.booking, blockedDates: ['2026-11-30'] }, now), /unavailable/);
  assert.equal(validateBookingDate('2026-12-01', '23:00', demoData.booking, now), '');
});

test('cake preparation time is validated in India business time', () => {
  const now = new Date('2026-11-28T06:00:00.000Z');
  assert.match(validateCakeDate('2026-11-28', '12:00', 24, now), /24 hours/);
  assert.equal(validateCakeDate('2026-11-29', '12:00', 24, now), '');
});
