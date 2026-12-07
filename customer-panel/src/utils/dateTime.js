export const BUSINESS_TIMEZONE = 'Asia/Kolkata';
const DAY_MS = 86400000;
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const clock = new Intl.DateTimeFormat('en-IN', { timeZone: BUSINESS_TIMEZONE, hour: 'numeric', minute: '2-digit', hour12: true });

export function businessDate(now = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(new Date(now)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function isValidDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function isValidTime(time) {
  return typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function businessDateTime(date, time) {
  if (!isValidDate(date) || !isValidTime(time)) return new Date(NaN);
  return new Date(`${date}T${time}:00+05:30`);
}

export function addDays(date, count) {
  if (!isValidDate(date)) return '';
  return new Date(new Date(`${date}T12:00:00Z`).getTime() + count * DAY_MS).toISOString().slice(0, 10);
}

export function formatBusinessDate(date) {
  if (!isValidDate(date)) return '';
  return new Intl.DateTimeFormat('en-IN', { timeZone: BUSINESS_TIMEZONE, day: 'numeric', month: 'long', year: 'numeric' }).format(businessDateTime(date, '12:00'));
}

export function formatTime(time) {
  return isValidTime(time) ? clock.format(businessDateTime('2026-01-01', time)) : '';
}

export function validateCakeDate(date, time, preparationHours = 24, now = new Date()) {
  const when = businessDateTime(date, time).getTime();
  if (!Number.isFinite(when)) return 'Please choose a valid date and time.';
  const minimum = new Date(now).getTime() + Math.max(0, Number(preparationHours) || 0) * 3600000;
  if (when < minimum) return `This cake needs at least ${preparationHours} hours of preparation. Please choose a later time.`;
  return '';
}

export function validateBookingDate(date, time, settings, now = new Date()) {
  if (!settings?.enabled) return 'Celebration requests are currently unavailable.';
  const when = businessDateTime(date, time).getTime();
  if (!Number.isFinite(when)) return 'Please choose a valid date and time.';
  const current = new Date(now).getTime();
  if (when <= current) return 'Please choose a future date and time.';
  if (when < current + Math.max(0, Number(settings.leadHours) || 0) * 3600000) return `Please allow at least ${settings.leadHours} hours before your celebration.`;
  if (date > addDays(businessDate(now), Math.max(0, Number(settings.advanceDays) || 90))) return `Please choose a date within the next ${settings.advanceDays || 90} days.`;
  if (settings.blockedDates?.includes(date)) return 'This date is unavailable. Please choose another date.';
  return '';
}
