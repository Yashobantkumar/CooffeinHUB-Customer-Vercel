import test from 'node:test';
import assert from 'node:assert/strict';
import { demoData } from '../../../shared/demo-data.js';
import { addDays, businessDate, getCafeStatus, isCafeOpenAt, validateBookingDate, validateCakeDate } from '../../src/utils/dateTime.js';

test('business dates use Asia/Kolkata at UTC day boundaries', () => {
  assert.equal(businessDate(new Date('2026-11-27T19:00:00.000Z')), '2026-11-28');
  assert.equal(addDays('2026-11-30', 2), '2026-12-02');
});

test('opening status handles published daily hours and manual overrides', () => {
  assert.equal(isCafeOpenAt(demoData.cafe, new Date('2026-11-28T05:00:00.000Z')), true);
  assert.equal(isCafeOpenAt({ ...demoData.cafe, manualStatus: 'closed' }, new Date('2026-11-28T05:00:00.000Z')), false);
  assert.equal(getCafeStatus(demoData.cafe, new Date('2026-11-28T05:00:00.000Z')).timezone, 'Asia/Kolkata');
});

test('weeklyHours drives automatic opening and temporary seller overrides expire back to schedule', () => {
  const cafe = { weeklyHours: { sat: { open: '08:00', close: '22:00' } } };
  const beforeOpen = new Date('2026-11-28T02:00:00.000Z');
  assert.equal(isCafeOpenAt(cafe, beforeOpen), false);
  const lateOpen = { ...cafe, manualStatus: { status: 'open', until: '2026-11-28T03:00:00.000Z' } };
  assert.equal(isCafeOpenAt(lateOpen, beforeOpen), true);
  assert.equal(isCafeOpenAt(lateOpen, new Date('2026-11-28T03:00:00.000Z')), true);
  const earlyClose = { ...cafe, manualStatus: { status: 'closed', until: '2026-11-28T10:00:00.000Z' } };
  assert.equal(isCafeOpenAt(earlyClose, new Date('2026-11-28T04:00:00.000Z')), false);
  assert.equal(isCafeOpenAt(earlyClose, new Date('2026-11-28T10:00:00.000Z')), true);
});

test('overnight hours close at the correct business day boundary', () => {
  const cafe = { manualStatus: 'auto', openingHours: { fri: { open: '20:00', close: '02:00' }, sat: { open: '10:00', close: '18:00' } } };
  assert.equal(isCafeOpenAt(cafe, new Date('2026-11-27T19:30:00.000Z')), true);
  assert.equal(isCafeOpenAt(cafe, new Date('2026-11-27T21:00:00.000Z')), false);
});

test('booking validation rejects past, blocked, closed and too-late dates', () => {
  const now = new Date('2026-11-28T06:00:00.000Z');
  assert.match(validateBookingDate('2026-11-27', '10:00', demoData.booking, demoData.cafe, now), /future/);
  assert.match(validateBookingDate('2026-11-30', '10:00', { ...demoData.booking, blockedDates: ['2026-11-30'] }, demoData.cafe, now), /unavailable/);
  assert.match(validateBookingDate('2026-12-01', '23:00', demoData.booking, demoData.cafe, now), /opening hours/);
});

test('cake preparation time is validated in India business time', () => {
  const now = new Date('2026-11-28T06:00:00.000Z');
  assert.match(validateCakeDate('2026-11-28', '12:00', 24, now), /24 hours/);
  assert.equal(validateCakeDate('2026-11-29', '12:00', 24, now), '');
});
