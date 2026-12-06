export const BUSINESS_TIMEZONE = 'Asia/Kolkata';
const DAY_MS = 86400000;
const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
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

function closureOn(cafe, date) {
  return cafe.closureDates?.includes(date) || cafe.specialDates?.[date]?.closed === true;
}

function scheduleOn(cafe, date) {
  if (closureOn(cafe, date)) return null;
  const special = cafe.specialDates?.[date];
  const day = weekdays[new Date(`${date}T12:00:00Z`).getUTCDay()];
  // The seller panel's weekly editor stores `weeklyHours`; retain support for
  // the older `openingHours` field used by existing café documents.
  const hours = special || cafe.openingHours?.[day] || cafe.weeklyHours?.[day];
  if (!hours || hours.closed || !isValidTime(hours.open) || !isValidTime(hours.close) || hours.open === hours.close) return null;
  return hours;
}

function intervalOn(cafe, date) {
  const hours = scheduleOn(cafe, date);
  if (!hours) return null;
  const nextDate = addDays(date, 1);
  const start = businessDateTime(date, hours.open).getTime();
  let end = businessDateTime(hours.close < hours.open ? nextDate : date, hours.close).getTime();
  // A specific schedule or closure on the following date takes precedence at midnight.
  if (hours.close < hours.open && (closureOn(cafe, nextDate) || cafe.specialDates?.[nextDate])) end = businessDateTime(nextDate, '00:00').getTime();
  return { start, end };
}

function manualAt(cafe, timestamp) {
  const manual = cafe.manualStatus;
  const status = typeof manual === 'string' ? manual : manual?.status;
  const expiry = typeof manual === 'object' && manual?.until ? new Date(manual.until).getTime() : Infinity;
  if ((status === 'open' || status === 'closed') && expiry > timestamp) return { status, expiry };
  return null;
}

function statusAt(cafe, timestamp, includeManual = true) {
  const manual = includeManual ? manualAt(cafe, timestamp) : null;
  if (manual) return manual.status === 'open';
  const today = businessDate(timestamp);
  if (closureOn(cafe, today)) return false;
  return [addDays(today, -1), today].some((date) => {
    const interval = intervalOn(cafe, date);
    return interval && timestamp >= interval.start && timestamp < interval.end;
  });
}

export function isCafeOpenAt(cafe, now = new Date(), includeManual = true) {
  return Boolean(cafe && statusAt(cafe, new Date(now).getTime(), includeManual));
}

export function getCafeStatus(cafe, now = new Date()) {
  if (!cafe) return { isOpen: false, label: 'Hours coming soon', detail: 'Opening hours are being updated.', nextChangeAt: null, timezone: BUSINESS_TIMEZONE, source: 'unavailable' };
  const timestamp = new Date(now).getTime();
  const today = businessDate(now);
  const manual = manualAt(cafe, timestamp);
  const isOpen = statusAt(cafe, timestamp);
  const candidates = [];
  for (let day = -1; day <= 8; day += 1) {
    const date = addDays(today, day);
    const interval = intervalOn(cafe, date);
    if (interval) candidates.push(interval.start, interval.end);
    candidates.push(businessDateTime(date, '00:00').getTime());
  }
  if (manual && Number.isFinite(manual.expiry)) candidates.push(manual.expiry);
  const nextChange = candidates.filter((value) => value > timestamp).sort((a, b) => a - b).find((value) => statusAt(cafe, value) !== isOpen);
  const nextChangeAt = nextChange ? new Date(nextChange).toISOString() : null;
  let detail = isOpen ? 'Come in and stay a little while.' : 'We look forward to seeing you soon.';
  if (nextChange) {
    const sameDay = businessDate(nextChange) === today;
    detail = `${isOpen ? 'Open until' : 'Opens'} ${clock.format(nextChange)}${sameDay ? '' : ` on ${new Intl.DateTimeFormat('en-IN', { timeZone: BUSINESS_TIMEZONE, weekday: 'short' }).format(nextChange)}`}`;
  }
  return { isOpen, label: isOpen ? 'Open now' : 'Closed now', detail, nextChangeAt, timezone: BUSINESS_TIMEZONE, source: manual ? 'manual' : 'schedule' };
}

export function validateCakeDate(date, time, preparationHours = 24, now = new Date()) {
  const when = businessDateTime(date, time).getTime();
  if (!Number.isFinite(when)) return 'Please choose a valid date and time.';
  const minimum = new Date(now).getTime() + Math.max(0, Number(preparationHours) || 0) * 3600000;
  if (when < minimum) return `This cake needs at least ${preparationHours} hours of preparation. Please choose a later time.`;
  return '';
}

export function validateBookingDate(date, time, settings, cafe, now = new Date()) {
  if (!settings?.enabled) return 'Celebration requests are currently unavailable.';
  const when = businessDateTime(date, time).getTime();
  if (!Number.isFinite(when)) return 'Please choose a valid date and time.';
  const current = new Date(now).getTime();
  if (when <= current) return 'Please choose a future date and time.';
  if (when < current + Math.max(0, Number(settings.leadHours) || 0) * 3600000) return `Please allow at least ${settings.leadHours} hours before your celebration.`;
  if (date > addDays(businessDate(now), Math.max(0, Number(settings.advanceDays) || 90))) return `Please choose a date within the next ${settings.advanceDays || 90} days.`;
  if (settings.blockedDates?.includes(date)) return 'This date is unavailable. Please choose another date.';
  if (!isCafeOpenAt(cafe, when, false)) return 'Please choose a time within the café opening hours.';
  return '';
}
