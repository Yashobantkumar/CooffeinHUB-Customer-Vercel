export const READ_NOTIFICATIONS_KEY = 'caffeinhub.notifications.read.v1';

function timestampValue(value) {
  if (value && typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value) || 0;
  return 0;
}

export function mapAnnouncement(item = {}) {
  const title = [item.title, item.heading, item.name].find(value => typeof value === 'string' && value.trim())?.trim() || '';
  const message = [item.message, item.body, item.text, item.content, item.description].find(value => typeof value === 'string' && value.trim())?.trim() || '';
  const id = typeof item.id === 'string' && item.id ? item.id : `${title}-${message}`;
  return { id, title, message, createdAt: item.publishedAt || item.createdAt || item.timestamp || item.updatedAt || null };
}

export function sortAnnouncements(items = []) {
  return items.map(mapAnnouncement).filter(item => item.title || item.message).sort((a, b) => timestampValue(b.createdAt) - timestampValue(a.createdAt));
}

export function loadReadNotificationIds(storage) {
  try {
    const value = JSON.parse((storage ?? globalThis.localStorage)?.getItem(READ_NOTIFICATIONS_KEY) || '[]');
    return Array.isArray(value) ? value.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveReadNotificationIds(ids, storage) {
  try { (storage ?? globalThis.localStorage)?.setItem(READ_NOTIFICATIONS_KEY, JSON.stringify([...new Set(ids)])); } catch { /* Read state is best effort and never blocks notifications. */ }
}

export function countUnreadNotifications(items, readIds) {
  const read = new Set(readIds);
  return items.reduce((count, item) => count + (read.has(item.id) ? 0 : 1), 0);
}
