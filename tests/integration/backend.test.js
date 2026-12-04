import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { initializeApp as initializeClient, deleteApp } from 'firebase/app';
import { getFunctions, httpsCallableFromURL } from 'firebase/functions';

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
  assert.equal((await db.collection('emailJobs').where('record.reference', '==', submittedOrder.reference).get()).size, 2);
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
test('Spark API accepts a customer request over HTTP and requires seller access for confirmation', { timeout: 30000 }, async t => {
  const server = spawn(process.execPath, ['functions/src/server.js', '--local'], { stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => server.kill());
  const ready = await Promise.race([
    once(server.stdout, 'data').then(([chunk]) => chunk.toString()),
    once(server, 'exit').then(([code]) => { throw new Error('API exited ' + code); }),
  ]);
  assert.match(ready, /API listening/);
  const client = initializeClient({ projectId, apiKey: 'local-test' });
  t.after(() => deleteApp(client));
  const endpoint = name => httpsCallableFromURL(getFunctions(client), 'http://127.0.0.1:5001/api/' + name);
  const payload = { requestId: crypto.randomUUID(), name: 'Test Visitor', email: 'demo@example.invalid', message: 'Demo enquiry' };
  const { data } = await endpoint('submitContactMessage')(payload);
  assert.equal(data.status, 'pending');
  assert.deepEqual((await endpoint('submitContactMessage')(payload)).data, data);
  assert.equal((await db.collection('contactMessages').doc(data.reference).get()).data().message, payload.message);
  await assert.rejects(endpoint('confirmBooking')({}), { code: 'functions/permission-denied' });
});
