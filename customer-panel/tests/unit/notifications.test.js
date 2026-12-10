import test from 'node:test';
import assert from 'node:assert/strict';
import { countUnreadNotifications, loadReadNotificationIds, mapAnnouncement, READ_NOTIFICATIONS_KEY, saveReadNotificationIds, sortAnnouncements } from '../../src/services/notifications.js';

test('maps announcement title and message aliases', () => {
  assert.deepEqual(mapAnnouncement({ id: 'one', heading: 'Fresh', body: 'Today only' }), {
    id: 'one', title: 'Fresh', message: 'Today only', createdAt: null
  });
});

test('sorts announcements newest first using Firestore timestamp values', () => {
  const items = sortAnnouncements([
    { id: 'old', title: 'Old', createdAt: { toMillis: () => 100 } },
    { id: 'new', title: 'New', publishedAt: { toMillis: () => 200 } }
  ]);
  assert.deepEqual(items.map(item => item.id), ['new', 'old']);
});

test('stores per-browser read ids and counts unread announcements', () => {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  saveReadNotificationIds(['one', 'one'], storage);
  const readIds = loadReadNotificationIds(storage);
  assert.deepEqual(readIds, ['one']);
  assert.equal(values.has(READ_NOTIFICATIONS_KEY), true);
  assert.equal(countUnreadNotifications([{ id: 'one' }, { id: 'two' }], readIds), 1);
});

test('ignores malformed browser read state', () => {
  assert.deepEqual(loadReadNotificationIds({ getItem: () => '{broken' }), []);
});
