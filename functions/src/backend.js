import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { assertCapacity, bookingSlot, dateInIndia, digest, fail, fingerprint, normalizePayload, reference, validateCake, validateDate } from './domain.js';

const collections = { cake: 'cakeOrders', booking: 'bookings', review: 'reviews', contact: 'contactMessages' };
const prefixes = { cake: 'CA', booking: 'BK', review: 'RV', contact: 'EN' };
const object = (snapshot) => snapshot.exists ? snapshot.data() : null;
const capacityId = (date, slot) => `${date}_${slot}`;
const stamp = () => FieldValue.serverTimestamp();

export function queueEmailJobs(db, transaction, record, kind, id, { confirmation = false, now = Date.now } = {}) {
  // Formspree free notifications are seller-only. Confirmation requests remain in Firestore.
  if (confirmation) return;
  const recipients = ['owner'];
  for (const audience of recipients) {
    const jobId = `${id}_${confirmation ? 'confirmation' : 'submission'}_${audience}`;
    transaction.create(db.collection('emailJobs').doc(jobId), {
      kind, audience, confirmation: false, status: 'pending', attempts: 0,
      record: { ...record, submittedAt: new Date(now()).toISOString() },
      createdAt: stamp(), firstQueuedAt: Timestamp.fromMillis(now()), nextAttemptAt: Timestamp.fromMillis(now()),
    });
  }
}

export function createBackend(db, { now = Date.now } = {}) {

  async function publicReviews() {
    const snapshot = await db.collection('reviews').where('status', '==', 'accepted').get();
    const reviews = snapshot.docs.filter((entry) => {
      const reference = entry.data().reference;
      return !entry.id.toLowerCase().startsWith('demo-')
        && !(typeof reference === 'string' && reference.toLowerCase().startsWith('demo-'));
    }).map((entry) => {
      const review = entry.data();
      return {
        reference: typeof review.reference === 'string' ? review.reference : entry.id,
        name: typeof review.name === 'string' ? review.name : 'Customer',
        rating: Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5 ? review.rating : null,
        feedback: typeof review.feedback === 'string' ? review.feedback : '',
        createdAt: review.createdAt?.toDate?.().toISOString?.() || null,
      };
    }).filter((review) => review.rating !== null)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const total = reviews.length;
    const average = total ? Math.round(reviews.reduce((sum, review) => sum + review.rating, 0) / total * 10) / 10 : 0;
    return { reviews, total, average };
  }

  async function rateReads(transaction, kind, email, ip, clock) {
    const hour = Math.floor(clock / 3600000);
    const limits = [
      { key: `ip:${ip || 'unknown'}:${hour}`, max: 30 },
      { key: `${kind}:email:${email}:${hour}`, max: kind === 'review' ? 3 : 8 },
    ];
    return Promise.all(limits.map(async ({ key, max }) => {
      const ref = db.collection('rateLimits').doc(digest(key));
      const snapshot = await transaction.get(ref);
      const count = snapshot.exists ? snapshot.data().count : 0;
      if (count >= max) fail('resource-exhausted', 'Too many requests. Please try again later.', { retryAfterSeconds: 3600 - Math.floor(clock % 3600000 / 1000) });
      return { ref, count };
    }));
  }

  async function submit(kind, raw, { ip = 'unknown' } = {}) {
    const data = normalizePayload(kind, raw);
    const key = db.collection('idempotencyKeys').doc(digest(`${kind}:${data.requestId}`));
    const payloadHash = fingerprint(data);
    const clock = now();
    const id = reference(prefixes[kind], clock);
    return db.runTransaction(async (transaction) => {
      const prior = object(await transaction.get(key));
      if (prior) {
        if (prior.payloadHash !== payloadHash) fail('already-exists', 'This request key was already used. Start a new submission.');
        return prior.result;
      }
      let calculated = {};
      if (kind === 'cake') {
        const [cake, listing] = await Promise.all([transaction.get(db.collection('cakes').doc(data.cakeId)), transaction.get(db.collection('publicMenu').doc(`cakes_${data.cakeId}`))]);
        const record = object(cake);
        const publicListing = object(listing);
        const listed = publicListing?.source === 'cakes' && publicListing.itemId === data.cakeId;
        calculated = validateCake(data, record && listed && record.published !== false && record.isPublished !== false ? { ...record, published: true } : record, clock);
        calculated.requiredAt = Timestamp.fromMillis(calculated.requiredAt);
      }
      if (kind === 'booking') {
        const [settings, capacity] = await Promise.all([
          transaction.get(db.collection('settings').doc('booking')),
          transaction.get(db.collection('bookingCapacities').doc(capacityId(data.date, data.timeSlot))),
        ]);
        const slot = bookingSlot(data, object(settings), clock);
        assertCapacity(object(capacity)?.guests || 0, data.guests, slot.capacity);
        calculated.slotSnapshot = { id: slot.id, label: slot.label || slot.id, start: slot.start, end: slot.end, capacity: slot.capacity };
      }
      const limits = await rateReads(transaction, kind, data.email, ip, clock);
      const { requestId: _requestId, expectedTotalPaise: _expected, ...fields } = data;
      const result = { reference: id, status: 'pending' };
      const record = { ...fields, ...calculated, ...result, createdAt: stamp(), updatedAt: stamp() };
      transaction.create(db.collection(collections[kind]).doc(id), record);
      transaction.create(key, { payloadHash, result, createdAt: stamp(), kind });
      limits.forEach(({ ref, count }) => transaction.set(ref, { count: count + 1, expiresAt: Timestamp.fromMillis(clock + 7200000) }));
      // Timestamp sentinels are not nested into email record payloads.
      queueEmailJobs(db, transaction, { ...fields, ...result, ...(calculated.snapshot ? { snapshot: calculated.snapshot } : {}), ...(calculated.slotSnapshot ? { slotSnapshot: calculated.slotSnapshot } : {}) }, kind, id, { now });
      return result;
    });
  }

  async function availability(raw, { ip = 'unknown' } = {}) {
    const date = validateDate(raw?.date);
    const clock = now();
    // A separate generous limiter protects the public availability read endpoint.
    await db.runTransaction(async (transaction) => {
      const ref = db.collection('rateLimits').doc(digest(`availability:${ip}:${Math.floor(clock / 60000)}`));
      const old = object(await transaction.get(ref));
      if ((old?.count || 0) >= 60) fail('resource-exhausted', 'Please wait before checking availability again.');
      transaction.set(ref, { count: (old?.count || 0) + 1, expiresAt: Timestamp.fromMillis(clock + 3600000) });
    });
    return db.runTransaction(async (transaction) => {
      const booking = await transaction.get(db.collection('settings').doc('booking'));
      const settings = object(booking);
      const slots = (settings?.slots || []).filter((slot) => typeof slot.id === 'string' && /^[\w-]{1,80}$/.test(slot.id)).slice(0, 30);
      const capacities = await Promise.all(slots.map((slot) => transaction.get(db.collection('bookingCapacities').doc(capacityId(date, slot.id)))));
      return {
        date, timezone: 'Asia/Kolkata',
        slots: slots.map((slot, index) => {
          let eligible = true;
          try { bookingSlot({ date, timeSlot: slot.id, guests: 1 }, settings, clock); } catch { eligible = false; }
          const used = object(capacities[index])?.guests ?? 0;
          const remaining = eligible && Number.isSafeInteger(used) && used >= 0 ? Math.max(0, slot.capacity - used) : 0;
          return { id: slot.id, label: slot.label || slot.id, start: slot.start || '', end: slot.end || '', available: remaining > 0, remaining };
        }),
      };
    });
  }

  async function confirm(raw, { auth } = {}) {
    if (!auth?.uid || auth.token?.seller !== true) fail('permission-denied', 'Seller access is required.');
    if (typeof raw?.bookingId !== 'string' || !/^[\w-]{1,128}$/.test(raw.bookingId) || typeof raw?.requestId !== 'string' || !/^[\w-]{16,128}$/.test(raw.requestId)) fail('invalid-argument', 'A valid bookingId and requestId are required.');
    const bookingRef = db.collection('bookings').doc(raw.bookingId);
    const key = db.collection('idempotencyKeys').doc(digest(`confirm:${auth.uid}:${raw.requestId}`));
    const payloadHash = fingerprint({ bookingId: raw.bookingId });
    return db.runTransaction(async (transaction) => {
      const [priorSnapshot, bookingSnapshot, settingsSnapshot] = await Promise.all([
        transaction.get(key), transaction.get(bookingRef), transaction.get(db.collection('settings').doc('booking')),
      ]);
      const prior = object(priorSnapshot);
      if (prior) {
        if (prior.payloadHash !== payloadHash) fail('already-exists', 'This request key belongs to another confirmation.');
        return prior.result;
      }
      const booking = object(bookingSnapshot);
      if (!booking) fail('not-found', 'Booking not found.');
      const result = { reference: booking.reference, status: 'confirmed' };
      if (booking.status === 'confirmed') return result;
      if (booking.status !== 'pending') fail('failed-precondition', 'Only pending requests can be confirmed.');
      const slot = bookingSlot(booking, object(settingsSnapshot), now(), { confirmation: true });
      const counter = db.collection('bookingCapacities').doc(capacityId(booking.date, booking.timeSlot));
      const used = object(await transaction.get(counter))?.guests ?? 0;
      const guests = assertCapacity(used, booking.guests, slot.capacity);
      transaction.set(counter, { date: booking.date, slotId: slot.id, guests, updatedAt: stamp() });
      transaction.update(bookingRef, { status: 'confirmed', confirmedAt: stamp(), confirmedBy: auth.uid, updatedAt: stamp() });
      transaction.create(key, { payloadHash, result, kind: 'confirm', createdAt: stamp() });
      const { createdAt: _created, updatedAt: _updated, ...emailRecord } = booking;
      queueEmailJobs(db, transaction, { ...emailRecord, status: 'confirmed' }, 'booking', booking.reference, { confirmation: true, now });
      return result;
    });
  }
  return { submit, availability, confirm, publicReviews };
}

export { dateInIndia };
