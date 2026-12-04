import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as browserApp } from 'firebase/app';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const projectId = 'demo-caffeinhub';
if (process.env.GCLOUD_PROJECT !== projectId || !/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw Error('Requires local emulators.');
const db = getFirestore(initializeApp({ projectId }));
const functions = getFunctions(browserApp({ projectId, apiKey: 'demo-key', appId: 'demo-app' }), 'asia-south1');
connectFunctionsEmulator(functions, '127.0.0.1', Number(process.env.VITE_FUNCTIONS_EMULATOR_PORT || 5002));
const getMenu = httpsCallable(functions, 'getGuestMenu');
const submit = httpsCallable(functions, 'submitGuestOrder');

test('guest menu, repricing, concurrent checkout and seller order documents', async () => {
  const product = db.doc('products/coffee');
  const cake = db.doc('cakes/bake');
  assert.deepEqual((await getMenu()).data.menuItems, []);
  await Promise.all([
    product.set({ name: 'Coffee', price: 80.50, isAvailable: true, purchaseCost: 25, imageUrl: 'https://example.com/coffee.png' }),
    cake.set({ name: 'Bake', price: 120, isAvailable: true, stockQuantity: 3 }),
    db.doc('products/hidden').set({ name: 'Private', price: 80, isAvailable: false }),
    db.doc('categories/drinks').set({ name: 'Drinks', sellerNotes: 'private' }),
  ]);
  const menu = (await getMenu()).data;
  assert.deepEqual(menu.categories, [{ id: 'drinks', name: 'Drinks' }]);
  assert.deepEqual(menu.menuItems, [{ id: 'coffee', type: 'product', name: 'Coffee', available: true, pricePaise: 8050,
    categoryId: '', description: '', image: { url: 'https://example.com/coffee.png', alt: 'Coffee' } }]);
  assert.equal(menu.cakes[0].name, 'Bake');
  const items = [{ id: 'coffee', type: 'product', quantity: 2 }, { id: 'bake', type: 'cake', quantity: 1 }];
  const input = { requestId: crypto.randomUUID(), items, customerName: 'Emulator guest', phone: '9999999999', orderType: 'pickup', expectedTotalPaise: 28100 };
  for (const quantity of [0, -1, 1.5, 21]) await assert.rejects(submit({ ...input, items: [{ ...items[0], quantity }] }), { code: 'functions/invalid-argument' });
  await assert.rejects(submit({ ...input, items: [{ ...items[0], id: 'hidden' }] }), { code: 'functions/failed-precondition' });
  await assert.rejects(submit({ ...input, items: [{ ...items[1], quantity: 4 }] }), { code: 'functions/failed-precondition' });
  await assert.rejects(submit({ ...input, orderType: 'delivery' }), { code: 'functions/invalid-argument' });
  await product.update({ price: 90 });
  await assert.rejects(submit({ ...input, items: items.map(line => ({ ...line, unitPrice: 1 })) }), error =>
    error.code === 'functions/failed-precondition' && error.details.updatedTotalPaise === 30000);
  assert.equal((await db.collection('orders').get()).size, 0);
  const confirmed = { ...input, expectedTotalPaise: 30000 };
  const [first, second] = await Promise.all([submit(confirmed), submit(confirmed)]);
  assert.deepEqual(first.data, second.data);
  const saved = (await db.doc('orders/' + first.data.reference).get()).data();
  assert.ok(saved.createdAt.toMillis() > 0);
  assert.deepEqual({ ...saved, createdAt: undefined }, { createdAt: undefined, status: 'pending', customerName: input.customerName,
    customerPhone: input.phone, orderType: 'pickup', totalAmount: 300,
    items: [{ productId: 'coffee', name: 'Coffee', quantity: 2, unitPrice: 90 }, { cakeId: 'bake', name: 'Bake', quantity: 1, unitPrice: 120 }] });
  assert.equal((await db.collection('orders').get()).size, 1);
  assert.equal((await db.collection('cakeOrders').get()).size, 0);
  assert.equal((await cake.get()).get('stockQuantity'), 2);
  assert.equal((await product.get()).get('stockQuantity'), undefined);
  await assert.rejects(submit({ ...confirmed, customerName: 'Another guest' }), { code: 'functions/already-exists' });
  const delivery = await submit({ ...input, requestId: crypto.randomUUID(), orderType: 'delivery', address: 'Test street', items: [items[1]], expectedTotalPaise: 12000 });
  assert.equal((await db.doc('cakeOrders/' + delivery.data.reference).get()).get('deliveryAddress'), 'Test street');
  assert.equal((await db.collection('orders').get()).size, 1);
});


test('deployed customer callables accept contact, ratings and bookings and queue private emails', async () => {
  const weekly = Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(day => [day, { open: '00:00', close: '23:59', closed: false }]));
  await db.doc('settings/cafe').set({ published: true, openingHours: weekly, closureDates: [], specialDates: {} });
  await db.doc('settings/booking').set({ published: true, enabled: true, leadHours: 24, advanceDays: 90, maxGuests: 10, blockedDates: [], slots: [{ id: 'afternoon', label: 'Afternoon', start: '12:00', end: '14:00', capacity: 10 }] });
  const date = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  const availability = (await httpsCallable(functions, 'getBookingAvailability')({ date })).data;
  assert.equal(availability.slots[0].available, true);
  const common = { name: 'Demo Guest', email: 'guest@example.invalid', phone: '9999999999' };
  for (const [endpoint, collection, fields, recipients] of [
    ['submitContactMessage', 'contactMessages', { message: 'A local test enquiry.' }, ['owner', 'customer']],
    ['submitReview', 'reviews', { rating: 4, feedback: 'Local test feedback.' }, ['owner']],
    ['submitBooking', 'bookings', { eventType: 'birthday', date, timeSlot: 'afternoon', guests: 4, requirements: 'Local test celebration.' }, ['owner', 'customer']],
  ]) {
    const payload = { ...common, ...fields, requestId: crypto.randomUUID() };
    const call = httpsCallable(functions, endpoint);
    const result = (await call(payload)).data;
    assert.equal(result.status, 'pending');
    assert.deepEqual((await call(payload)).data, result);
    const saved = await db.doc(`${collection}/${result.reference}`).get();
    assert.equal(saved.get('email'), common.email);
    for (const audience of recipients) {
      const job = await db.doc(`emailJobs/${result.reference}_submission_${audience}`).get();
      assert.equal(job.get('audience'), audience);
      assert.equal(job.get('record.reference'), result.reference);
    }
  }
});
