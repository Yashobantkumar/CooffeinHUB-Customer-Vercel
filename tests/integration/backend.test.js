import { createApi } from '../../functions/src/api.js';
import { createEmailWorker } from '../../functions/src/email.js';
import { once } from 'node:events';

import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createBackend } from '../../functions/src/backend.js';
import { uploadSellerImage } from '../../functions/src/sellerImages.js';
import { imageUrl } from '../../customer-panel/src/utils/imageOptimizer.js';
import { DomainError } from '../../functions/src/domain.js';
import { addDays, businessDate } from '../../customer-panel/src/utils/dateTime.js';

const projectId = process.env.GCLOUD_PROJECT || 'demo-caffeinhub';
if (!projectId.startsWith('demo-') || !process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Integration tests require the Firestore emulator and a demo-* project.');
}
const app = getApps()[0] || initializeApp({ projectId });
const db = getFirestore(app);

test('seller uploads save a Cloudinary reference and preserve it on failure', async () => {
  const ref = db.collection('gallery').doc('sample-upload');
  await ref.set({ published: false, displayOrder: 1 });
  const data = { collection: 'gallery', id: ref.id, alt: 'Sample', base64: 'aW1hZ2U=' };
  const auth = { token: { seller: true } };
  const options = {
    db, config: () => ({ cloud: 'sample', key: 'example', secret: 'example' }),
    send: async (url, { body }) => {
      assert.equal(url, 'https://api.cloudinary.com/v1_1/sample/image/upload');
      assert.equal(await body.get('file').text(), 'image');
      const publicId = body.get('public_id');
      return Response.json({ public_id: publicId, secure_url: `https://res.cloudinary.com/sample/image/upload/v1/${publicId}.png` });
    },
  };
  await assert.rejects(uploadSellerImage({ data }, options), { code: 'permission-denied' });
  const saved = await uploadSellerImage({ auth, data }, options);
  assert.deepEqual(Object.keys(saved).sort(), ['alt', 'publicId', 'url']);
  assert.match(imageUrl(saved), /image\/upload\/f_auto,q_auto,c_fill,w_800\/v1\//);
  await assert.rejects(uploadSellerImage({ auth, data }, { ...options, send: async () => new Response(null, { status: 400 }) }), { code: 'invalid-argument' });
  assert.deepEqual((await ref.get()).data(), { published: false, displayOrder: 1, image: saved });
});

const futureDate = addDays(businessDate(), 3);
const weekly = Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(day => [day, { open: '00:00', close: '23:59', closed: false }]));
const cafe = { published: true, openingHours: weekly, closureDates: [], specialDates: {}, manualStatus: 'auto' };
const bookingSettings = { published: true, enabled: true, leadHours: 24, advanceDays: 90, maxGuests: 4, blockedDates: [], slots: [{ id: 'afternoon', label: 'Afternoon', start: '12:00', end: '14:00', capacity: 4 }] };
const cake = { published: true, name: 'Berry cake', available: true, preparationHours: 24, variants: [{ id: 'one-kg', label: '1 kg', weightKg: 1, flavour: 'Berry', eggless: true, pricePaise: 120000, available: true }] };

test('requests persist privately, remain idempotent, recheck price, and enforce capacity at confirmation', async () => {
  for (const name of ['settings', 'cakes', 'cakeOrders', 'bookings', 'reviews', 'contactMessages', 'emailJobs', 'emailLogs', 'idempotencyKeys', 'rateLimits', 'bookingCapacities']) {
    await db.recursiveDelete(db.collection(name));
  }
  await db.collection('settings').doc('cafe').set(cafe);
  await db.collection('settings').doc('booking').set(bookingSettings);
  await db.collection('cakes').doc('berry-cake').set(cake);
  const backend = createBackend(db);
  const context = { ip: '127.0.0.1' };

  const order = { requestId: 'cake-request-id-0000001', name: 'Aarav Sharma', email: 'aarav@example.com', phone: '+919876543210', cakeId: 'berry-cake', variantId: 'one-kg', quantity: 2, date: futureDate, time: '12:00', expectedTotalPaise: 240000 };
  const submittedOrder = await backend.submit('cake', order, context);
  assert.equal(submittedOrder.status, 'pending');
  assert.equal((await backend.submit('cake', order, context)).reference, submittedOrder.reference);
  assert.equal((await db.collection('cakeOrders').doc(submittedOrder.reference).get()).data().snapshot.totalPaise, 240000);
  assert.equal((await db.collection('emailJobs').where('record.reference', '==', submittedOrder.reference).get()).size, 1);
  await assert.rejects(backend.submit('cake', { ...order, name: 'Different person' }, context), error => error.code === 'already-exists');

  await db.collection('cakes').doc('berry-cake').set({ ...cake, variants: [{ ...cake.variants[0], pricePaise: 125000 }] });
  await assert.rejects(backend.submit('cake', { ...order, requestId: 'cake-price-change-id-00001' }, context), error => error instanceof DomainError && error.details.updatedTotalPaise === 250000);

  const bookingA = { requestId: 'booking-request-id-0000001', name: 'Nila Patel', email: 'nila@example.com', phone: '+919876543211', eventType: 'birthday', date: futureDate, timeSlot: 'afternoon', guests: 2 };
  const bookingB = { ...bookingA, requestId: 'booking-request-id-0000002', name: 'Dev Mehta', email: 'dev@example.com', guests: 3 };
  const [requestA, requestB] = await Promise.all([backend.submit('booking', bookingA, context), backend.submit('booking', bookingB, context)]);
  assert.equal(requestA.status, 'pending');
  assert.equal(requestB.status, 'pending');
  assert.equal((await db.collection('bookingCapacities').get()).size, 0, 'pending requests must not reserve capacity');
  const seller = { auth: { uid: 'seller-1', token: { seller: true } } };
  assert.equal((await backend.confirm({ bookingId: requestA.reference, requestId: 'confirm-request-id-00000001' }, seller)).status, 'confirmed');
  await assert.rejects(backend.confirm({ bookingId: requestB.reference, requestId: 'confirm-request-id-00000002' }, seller), error => error.code === 'resource-exhausted');
  assert.equal((await db.collection('bookingCapacities').doc(`${futureDate}_afternoon`).get()).data().guests, 2);
  await assert.rejects(backend.confirm({ bookingId: requestB.reference, requestId: 'confirm-request-id-00000003' }, { auth: { uid: 'visitor', token: {} } }), error => error.code === 'permission-denied');

  const review = await backend.submit('review', { requestId: 'review-request-id-00000001', name: 'Mira Rao', email: 'mira@example.com', rating: 5 }, context);
  assert.equal((await db.collection('reviews').doc(review.reference).get()).data().status, 'pending');
  const enquiry = await backend.submit('contact', { requestId: 'contact-request-id-00000001', name: 'Mira Rao', email: 'mira@example.com', message: 'Could you tell me when the café is open?' }, context);
  assert.equal((await db.collection('contactMessages').doc(enquiry.reference).get()).data().status, 'pending');
});
test('Vercel API stores requests before Formspree and avoids duplicate notifications', async t => {
  await db.recursiveDelete(db.collection('emailJobs'));
  await db.recursiveDelete(db.collection('contactMessages'));
  const notifications = [];
  const worker = createEmailWorker(db, {
    endpoint: () => 'https://formspree.io/f/xvkrozbj',
    fallbackEmail: () => 'seller@example.invalid',
    fetchImpl: async (url, options) => { notifications.push({ url, payload: JSON.parse(options.body) }); return Response.json({ ok: true }); },
  });
  const api = createApi(db, { local: true, env: { FORMSPREE_ENDPOINT: 'https://formspree.io/f/xvkrozbj' }, worker });
  const server = api.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const payload = { requestId: crypto.randomUUID(), name: 'Synthetic Visitor', email: 'synthetic@example.invalid', message: 'Synthetic integration enquiry' };
  const post = () => fetch(origin + '/api/submitContactMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: payload }) });
  const first = await post();
  const body = await first.json();
  assert.equal(first.status, 200);
  assert.equal(body.result.status, 'pending');
  assert.equal((await db.doc(`contactMessages/${body.result.reference}`).get()).exists, true);
  assert.equal((await db.doc(`emailJobs/${body.result.reference}_submission_owner`).get()).data().status, 'sent');
  const emailLog = (await db.doc(`emailLogs/${body.result.reference}_submission_owner_1`).get()).data();
  assert.equal(emailLog.status, 'sent');
  assert.equal('email' in emailLog, false);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].url, 'https://formspree.io/f/xvkrozbj');
  assert.equal(notifications[0].payload._subject, 'CaffeinHub | New Contact Enquiry');
  assert.equal(notifications[0].payload.email, payload.email);
  const duplicate = await post();
  assert.deepEqual(await duplicate.json(), body);
  assert.equal(notifications.length, 1);

  await db.collection('cakes').doc('email-test-cake').set({
    published: true, available: true, name: 'Email Test Cake', preparationHours: 24,
    variants: [{ id: 'one-kg', label: '1 kg', weightKg: 1, flavour: 'Chocolate', eggless: true, pricePaise: 120000, available: true }],
  });
  await db.collection('publicMenu').doc('cakes_email-test-cake').set({ source: 'cakes', itemId: 'email-test-cake', name: 'Email Test Cake', price: 1200, quantity: 5 });
  const cakeOrder = {
    requestId: crypto.randomUUID(), name: 'Synthetic Cake Customer', email: 'cake-customer@example.invalid', phone: '9999999999',
    cakeId: 'email-test-cake', variantId: 'one-kg', quantity: 2, date: futureDate, time: '15:30',
    instructions: 'Synthetic seller email test', expectedTotalPaise: 240000,
  };
  const cakeResponse = await fetch(origin + '/api/submitCakeOrder', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: cakeOrder }),
  });
  const cakeBody = await cakeResponse.json();
  assert.equal(cakeResponse.status, 200);
  assert.equal((await db.doc(`cakeOrders/${cakeBody.result.reference}`).get()).get('status'), 'pending');
  assert.equal((await db.doc(`emailJobs/${cakeBody.result.reference}_submission_owner`).get()).get('status'), 'sent');
  assert.equal(notifications.length, 2);
  assert.equal(notifications[1].payload._subject, 'CaffeinHub | New Cake Order');
  assert.equal(notifications[1].payload['Cake name'], 'Email Test Cake');
  assert.equal(notifications[1].payload.Quantity, 2);
  assert.equal(notifications[1].payload['Special instructions'], 'Synthetic seller email test');
  assert.equal(notifications[1].payload.email, cakeOrder.email);

  await db.collection('cakes').doc('guest-checkout-cake').set({ name: 'Guest Checkout Cake', price: 900, isAvailable: true, stockQuantity: 4 });
  const guestCakeOrder = {
    requestId: crypto.randomUUID(), customerName: 'Synthetic Guest Checkout', phone: '9999999999', orderType: 'pickup',
    expectedTotalPaise: 90000, items: [{ id: 'guest-checkout-cake', type: 'cake', quantity: 1, expectedUnitPaise: 90000 }],
  };
  const guestCakeResponse = await fetch(origin + '/api/submitGuestOrder', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: guestCakeOrder }),
  });
  const guestCakeBody = await guestCakeResponse.json();
  assert.equal(guestCakeResponse.status, 200);
  assert.equal((await db.doc(`cakeOrders/${guestCakeBody.result.reference}`).get()).get('status'), 'pending');
  assert.equal((await db.doc(`emailJobs/${guestCakeBody.result.reference}_submission_owner`).get()).get('status'), 'sent');
  assert.equal(notifications.length, 3);
  assert.equal(notifications[2].payload._subject, 'CaffeinHub | New Cake Order');
  assert.equal(notifications[2].payload['Cake name'], 'Guest Checkout Cake');
  assert.equal(notifications[2].payload['Customer name'], 'Synthetic Guest Checkout');
  assert.equal(notifications[2].payload['Phone number'], '9999999999');
  assert.equal(notifications[2].payload.email, 'seller@example.invalid');
  assert.equal(Object.hasOwn(notifications[2].payload, 'Customer email'), false);

  await db.collection('categories').doc('seller-cakes-category').set({ name: 'Cakes' });
  await db.collection('products').doc('seller-category-cake').set({
    name: 'Black Forest Cake', price: 750, isAvailable: true, stockQuantity: 3, categoryId: 'seller-cakes-category',
  });
  const categoryCakeOrder = {
    requestId: crypto.randomUUID(), customerName: 'Synthetic Category Cake Guest', email: 'guest@example.invalid', phone: '9999999999',
    orderType: 'pickup', expectedTotalPaise: 75000,
    // This mirrors CategoryCakeOrderPage, which submits a cake-category listing as a product.
    items: [{ id: 'seller-category-cake', type: 'product', quantity: 1, expectedUnitPaise: 75000 }],
  };
  const categoryCakeResponse = await fetch(origin + '/api/submitGuestOrder', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: categoryCakeOrder }),
  });
  const categoryCakeBody = await categoryCakeResponse.json();
  assert.equal(categoryCakeResponse.status, 200);
  assert.equal((await db.doc(`orders/${categoryCakeBody.result.reference}`).get()).get('status'), 'pending');
  assert.equal((await db.doc(`emailJobs/${categoryCakeBody.result.reference}_submission_owner`).get()).get('status'), 'sent');
  assert.equal(notifications.length, 4);
  assert.equal(notifications[3].payload._subject, 'CaffeinHub | New Cake Order');
  assert.equal(notifications[3].payload['Cake name'], 'Black Forest Cake');
  assert.equal(notifications[3].payload.Quantity, 1);
  assert.equal(notifications[3].payload.email, categoryCakeOrder.email);

  const secured = createApi(db, { env: { FORMSPREE_ENDPOINT: 'https://formspree.io/f/xvkrozbj' }, worker }).listen(0, '127.0.0.1');
  await once(secured, 'listening');
  t.after(() => secured.close());
  const denied = await fetch(`http://127.0.0.1:${secured.address().port}/api/submitContactMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: { ...payload, requestId: crypto.randomUUID() } }) });
  assert.equal(denied.status, 401);
  const publicReviews = await fetch(`http://127.0.0.1:${secured.address().port}/api/getPublicReviews`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }) });
  assert.equal(publicReviews.status, 200);
  assert.deepEqual(await publicReviews.json(), { result: { reviews: [], total: 0, average: 0 } });
});
