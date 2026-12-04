import { availableCakeVariants, cakeStock } from '../../../shared/cake-options.js';
import { businessDateTime, isCafeOpenAt, validateBookingDate, validateCakeDate } from './dateTime.js';

export const normalizePhone = (value = '') => String(value).replace(/[\s()-]/g, '');
export const isValidEmail = (value = '') => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isValidPhone = (value = '') => /^(?:\+91)?[6-9]\d{9}$/.test(normalizePhone(value));

function contactFields(values, needPhone = true) {
  const errors = {};
  if (!values.name?.trim() || values.name.trim().length < 2 || values.name.length > 100) errors.name = 'Please enter your name (2–100 characters).';
  if (!isValidEmail(values.email || '')) errors.email = 'Please enter a valid email address.';
  if (needPhone && !isValidPhone(values.phone)) errors.phone = 'Please enter a valid 10-digit Indian mobile number.';
  return errors;
}

export function validateContact(values) {
  const errors = contactFields(values, false);
  if (values.phone && !isValidPhone(values.phone)) errors.phone = 'Please enter a valid Indian mobile number.';
  if (!values.message?.trim() || values.message.trim().length < 5 || values.message.length > 2000) errors.message = 'Please write a message of 5–2,000 characters.';
  return errors;
}

export function validateReview(values) {
  const errors = contactFields(values, false);
  if (!Number.isInteger(Number(values.rating)) || Number(values.rating) < 1 || Number(values.rating) > 5) errors.rating = 'Please select a rating from 1 to 5.';
  if ((values.feedback || '').length > 2000) errors.feedback = 'Please keep your review within 2,000 characters.';
  return errors;
}

export function validateCakeOrder(values, cake, now = new Date(), cafe = null) {
  const errors = contactFields(values);
  const variant = availableCakeVariants(cake).find((entry) => entry.id === values.variantId);
  if (!cake || cake.published !== true || cake.available === false) errors.cakeId = 'Please select an available cake.';
  if (!variant) errors.variantId = 'Please select an available cake size and flavour.';
  if (!Number.isInteger(Number(values.quantity)) || Number(values.quantity) < 1 || Number(values.quantity) > 10) errors.quantity = 'Please choose a quantity from 1 to 10.';
  if (cakeStock(cake) !== null && Number(values.quantity) > cakeStock(cake)) errors.quantity = 'The requested quantity exceeds the available stock.';
  const dateError = validateCakeDate(values.date, values.time, cake?.preparationHours ?? 24, now);
  if (dateError) errors.date = dateError;
  else if (cafe && !isCafeOpenAt(cafe, businessDateTime(values.date, values.time), false)) errors.time = 'Please choose a delivery time within the café opening hours.';
  if ((values.message || '').length > 100) errors.message = 'Please keep the cake message within 100 characters.';
  if ((values.instructions || '').length > 2000) errors.instructions = 'Please keep instructions within 2,000 characters.';
  return errors;
}

export function validateBooking(values, settings, cafe, now = new Date()) {
  const errors = contactFields(values);
  if (!['birthday', 'party', 'celebration'].includes(values.eventType)) errors.eventType = 'Please choose an occasion.';
  const slot = settings?.slots?.find((entry) => entry.id === values.timeSlot);
  if (!slot) errors.timeSlot = 'Please choose an available time slot.';
  const dateError = validateBookingDate(values.date, slot?.start, settings, cafe, now);
  if (dateError) errors.date = dateError;
  const max = Math.min(Number(settings?.maxGuests) || 25, Number(slot?.capacity) || 25);
  if (!Number.isInteger(Number(values.guests)) || Number(values.guests) < 1 || Number(values.guests) > max) errors.guests = `Please choose between 1 and ${max} guests.`;
  if ((values.requirements || '').length > 2000) errors.requirements = 'Please keep your requirements within 2,000 characters.';
  return errors;
}
