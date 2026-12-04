import { cakeStock } from '../shared/cake-options.js';
import { availableCakeVariants } from './cakeVariants.js';
import { createHash, randomUUID } from 'node:crypto';

export class DomainError extends Error {
  constructor(code, message, details) { super(message); this.code = code; this.details = details; }
}
export const fail = (code, message, details) => { throw new DomainError(code, message, details); };
export const digest = (value) => createHash('sha256').update(value).digest('hex');
export const stableJson = (value) => JSON.stringify(value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, JSON.parse(stableJson(value[key]))]))
  : Array.isArray(value) ? value.map((v) => JSON.parse(stableJson(v))) : value);
export const fingerprint = (value) => digest(stableJson(value));
export const dateInIndia = (now = Date.now()) => new Date(now + 330 * 60000).toISOString().slice(0, 10);
export const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export const isTime = (value) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export const businessTimestamp = (date, time) => Date.parse(`${date}T${time}:00+05:30`);
export const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
export const reference = (kind, now) => `CH-${kind}-${dateInIndia(now).replaceAll('-', '')}-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`;

function textField(data, key, { max = 200, min = 0, required = false, pattern } = {}) {
  const value = typeof data[key] === 'string' ? data[key].trim() : '';
  if ((required && !value) || value.length < min || value.length > max || (value && pattern && !pattern.test(value)) || (data[key] != null && typeof data[key] !== 'string')) {
    fail('invalid-argument', `Please check ${key}.`, { fieldErrors: { [key]: `Enter a valid ${key}.` } });
  }
  // Preserve real text, never accept null/control characters in customer fields.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) fail('invalid-argument', `Invalid ${key}.`);
  return value;
}
function integer(data, key, min, max) {
  const value = data[key];
  if (!Number.isSafeInteger(value) || value < min || value > max) fail('invalid-argument', `Please check ${key}.`, { fieldErrors: { [key]: `Use a whole number from ${min} to ${max}.` } });
  return value;
}
export function validateDate(value) { if (!isDate(value)) fail('invalid-argument', 'Choose a valid calendar date.', { fieldErrors: { date: 'Use YYYY-MM-DD.' } }); return value; }
export function normalizePayload(kind, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || JSON.stringify(data).length > 16000) fail('invalid-argument', 'Invalid request.');
  const out = {
    requestId: textField(data, 'requestId', { required: true, min: 16, max: 128, pattern: /^[A-Za-z0-9_-]+$/ }),
    name: textField(data, 'name', { required: true, min: 2, max: 100 }),
    email: textField(data, 'email', { required: true, max: 254, pattern: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/ }).toLowerCase(),
  };
  if (kind !== 'review') {
    const phone = textField(data, 'phone', { required: kind !== 'contact', max: 24, pattern: /^\+?[\d\s()-]{7,24}$/ });
    out.phone = phone.replace(/[\s()-]/g, '');
    if (phone && !/^\+?\d{7,15}$/.test(out.phone)) fail('invalid-argument', 'Enter a valid phone number.', { fieldErrors: { phone: 'Use 7–15 digits with optional country code.' } });
  }
  if (kind === 'cake') {
    out.cakeId = textField(data, 'cakeId', { required: true, max: 128, pattern: /^[\w-]+$/ });
    out.variantId = textField(data, 'variantId', { required: true, max: 128, pattern: /^[\w-]+$/ });
    out.quantity = integer(data, 'quantity', 1, 10);
    out.date = validateDate(data.date);
    if (!isTime(data.time)) fail('invalid-argument', 'Choose a valid time.', { fieldErrors: { time: 'Use HH:mm.' } });
    out.time = data.time;
    out.message = textField(data, 'message', { max: 120 });
    out.instructions = textField(data, 'instructions', { max: 1500 });
    out.expectedTotalPaise = integer(data, 'expectedTotalPaise', 0, 100000000);
  } else if (kind === 'booking') {
    if (!['birthday', 'party'].includes(data.eventType)) fail('invalid-argument', 'Choose birthday or party.');
    out.eventType = data.eventType;
    out.date = validateDate(data.date);
    out.timeSlot = textField(data, 'timeSlot', { required: true, max: 80, pattern: /^[\w-]+$/ });
    out.guests = integer(data, 'guests', 1, 500);
    out.requirements = textField(data, 'requirements', { max: 2000 });
  } else if (kind === 'review') {
    out.rating = integer(data, 'rating', 1, 5);
    out.feedback = textField(data, 'feedback', { max: 2000 });
  } else if (kind === 'contact') {
    out.message = textField(data, 'message', { required: true, min: 5, max: 3000 });
  } else fail('invalid-argument', 'Unknown request.');
  return out;
}

function hoursOn(cafe, date) {
  if ((cafe.closureDates || []).includes(date)) return null;
  const key = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(`${date}T12:00:00Z`).getUTCDay()];
  const hours = Object.prototype.hasOwnProperty.call(cafe.specialDates || {}, date) ? cafe.specialDates[date] : cafe.openingHours?.[key];
  if (!hours || hours.closed || !isTime(hours.open) || !isTime(hours.close) || hours.open === hours.close) return null;
  const start = businessTimestamp(date, hours.open);
  const end = businessTimestamp(hours.close < hours.open ? shiftDate(date, 1) : date, hours.close);
  return { start, end };
}
export function withinOpeningHours(cafe, date, startTime, endTime = startTime) {
  if ((cafe.closureDates || []).includes(date)) return false;
  const start = businessTimestamp(date, startTime);
  const end = businessTimestamp(endTime < startTime ? shiftDate(date, 1) : date, endTime);
  if (endTime < startTime && (cafe.closureDates || []).includes(shiftDate(date, 1))) return false;
  return [date, shiftDate(date, -1)].some((day) => {
    const window = hoursOn(cafe, day);
    return window && start >= window.start && start < window.end && end <= window.end;
  });
}
export function validateCake(data, cake, cafe, now) {
  if (!cake || cake.isPublished === false || cake.published === false || (cake.published !== true && cake.isAvailable !== true) || cake.available === false || cake.isAvailable === false) fail('failed-precondition', 'This cake is currently unavailable.');
  if (cakeStock(cake) !== null && data.quantity > cakeStock(cake)) fail('failed-precondition', 'The requested cake quantity is no longer available.');
  const variant = availableCakeVariants(cake).find(v => v.id === data.variantId);
  if (!variant || !Number.isSafeInteger(variant.pricePaise) || variant.pricePaise < 0) fail('failed-precondition', 'This cake variant is currently unavailable.');
  const totalPaise = variant.pricePaise * data.quantity;
  if (!Number.isSafeInteger(totalPaise) || totalPaise > 100000000) fail('failed-precondition', 'This order amount is unsupported.');
  if (totalPaise !== data.expectedTotalPaise) fail('failed-precondition', 'The price has changed. Please review the updated amount.', { updatedTotalPaise: totalPaise });
  const preparationHours = Number.isFinite(cake.preparationHours) && cake.preparationHours >= 0 ? cake.preparationHours : 24;
  const requiredAt = businessTimestamp(data.date, data.time);
  if (requiredAt <= now || requiredAt < now + preparationHours * 3600000) fail('failed-precondition', `Please allow at least ${preparationHours} hours to prepare this cake.`);
  if (data.date > shiftDate(dateInIndia(now), 365)) fail('invalid-argument', 'Choose a date within the next year.');
  if (!cafe || !withinOpeningHours(cafe, data.date, data.time)) fail('failed-precondition', 'Choose a delivery time within our opening hours.');
  return { totalPaise, unitPricePaise: variant.pricePaise, requiredAt, snapshot: {
    cakeId: data.cakeId, cakeName: String(cake.name || cake.title || ''), variantId: variant.id, variantLabel: String(variant.label || ''),
    weightKg: variant.weightKg ?? null, flavour: String(variant.flavour || ''), eggless: typeof variant.eggless === 'boolean' ? variant.eggless : null,
    unitPricePaise: variant.pricePaise, quantity: data.quantity, totalPaise,
  } };
}

export function bookingSlot(data, settings, cafe, now, { confirmation = false } = {}) {
  if (!settings?.enabled) fail('failed-precondition', 'Celebration requests are currently unavailable.');
  if ((settings.blockedDates || []).includes(data.date) || (cafe?.closureDates || []).includes(data.date)) fail('failed-precondition', 'This date is unavailable.');
  const slot = settings.slots?.find((s) => s.id === data.timeSlot);
  if (!slot || !isTime(slot.start) || !isTime(slot.end) || slot.start === slot.end || !Number.isSafeInteger(slot.capacity) || slot.capacity < 1) fail('failed-precondition', 'This time slot is unavailable.');
  const start = businessTimestamp(data.date, slot.start);
  const leadHours = Number.isFinite(settings.leadHours) && settings.leadHours >= 0 ? settings.leadHours : 24;
  const advanceDays = Number.isSafeInteger(settings.advanceDays) && settings.advanceDays > 0 ? settings.advanceDays : 90;
  if (start <= now || (!confirmation && start < now + leadHours * 3600000)) fail('failed-precondition', `Please allow at least ${leadHours} hours before your celebration.`);
  if (data.date > shiftDate(dateInIndia(now), advanceDays)) fail('failed-precondition', `Bookings open ${advanceDays} days in advance.`);
  if (data.guests > (Number.isSafeInteger(settings.maxGuests) ? settings.maxGuests : 25) || data.guests > slot.capacity) fail('resource-exhausted', 'The guest count exceeds this slot’s capacity.');
  if (!cafe || !withinOpeningHours(cafe, data.date, slot.start, slot.end)) fail('failed-precondition', 'This slot falls outside our opening hours.');
  return slot;
}
export function assertCapacity(used, guests, capacity) {
  if (!Number.isSafeInteger(used) || used < 0) fail('failed-precondition', 'Availability requires staff review.');
  if (used + guests > capacity) fail('resource-exhausted', 'This time slot no longer has enough space.');
  return used + guests;
}
