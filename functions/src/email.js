import { FieldValue } from 'firebase-admin/firestore';

const subjects = {
  contact: 'CaffeinHub | New Contact Enquiry',
  booking: 'CaffeinHub | New Celebration Booking',
  cake: 'CaffeinHub | New Cake Order',
  review: 'CaffeinHub | New Customer Review & Rating',
};

function fields(job) {
  const record = job.record || {};
  const values = {
    'Submission type': ({ contact: 'Contact enquiry', booking: 'Celebration booking', cake: 'Cake order', review: 'Customer review' })[job.kind],
    'Reference ID': record.reference,
    'Customer name': record.name,
    'Customer email': record.email,
    'Phone number': record.phone,
  };
  if (job.kind === 'contact') Object.assign(values, { Subject: record.subject, Message: record.message });
  if (job.kind === 'booking') Object.assign(values, {
    'Celebration type': record.eventType, 'Preferred date': record.date,
    'Preferred time': record.slotSnapshot ? `${record.slotSnapshot.label} (${record.slotSnapshot.start}–${record.slotSnapshot.end})` : record.time, 'Number of guests': record.guests,
    'Special requirements': record.requirements, 'Booking status': record.status || 'pending',
  });
  if (job.kind === 'cake') Object.assign(values, {
    'Cake name': record.snapshot?.cakeName, Weight: record.snapshot?.weight,
    Flavour: record.snapshot?.flavour, Variant: record.snapshot?.variantLabel,
    'Egg preference': record.snapshot?.eggless == null ? undefined : record.snapshot.eggless ? 'Eggless' : 'Contains egg',
    Quantity: record.snapshot?.quantity ?? record.quantity,
    Price: record.snapshot?.totalPaise == null ? undefined : `INR ${(record.snapshot.totalPaise / 100).toFixed(2)}`,
    'Required date': record.date, 'Required time': record.time, 'Special instructions': record.instructions || record.message,
    'Order status': record.status || 'pending',
  });
  if (job.kind === 'review') Object.assign(values, {
    'Rating out of five': record.rating == null ? undefined : `${record.rating}/5`,
    'Review or feedback': record.feedback,
    'Moderation status': record.moderationStatus || 'pending review',
  });
  values['Submission date and time'] = record.submittedAt || record.createdAt || new Date().toISOString();
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== ''));
}

export function formspreePayload(job, { fallbackEmail } = {}) {
  const data = fields(job);
  const replyTo = job.record.email || fallbackEmail;
  return { ...data, _subject: subjects[job.kind], ...(replyTo && { email: replyTo }) };
}

export function createEmailWorker(db, { endpoint = () => process.env.FORMSPREE_ENDPOINT, fallbackEmail = () => process.env.OWNER_EMAIL, fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  async function process(id) {
    const ref = db.collection('emailJobs').doc(id);
    const job = await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) return null;
      const current = snapshot.data();
      if (current.status !== 'pending') return { existing: current.status };
      // Mark uncertain before network I/O so a hard function termination cannot be replayed.
      transaction.update(ref, { status: 'uncertain', attempts: (current.attempts || 0) + 1, updatedAt: FieldValue.serverTimestamp() });
      return current;
    });
    if (!job) return { status: 'missing' };
    if (job.existing) return { status: job.existing };
    const attempt = (job.attempts || 0) + 1;
    const log = async (status, errorCode) => {
      try {
        await db.collection('emailLogs').doc(`${id}_${attempt}`).set({ jobId: id, attempt, status, ...(errorCode && { errorCode }), at: FieldValue.serverTimestamp() });
      } catch { /* Notification logs are diagnostic; never affect customer submission success. */ }
    };
    const url = endpoint();
    if (!url || !/^https:\/\/formspree\.io\/f\/[\w]+$/.test(url)) {
      await ref.update({ status: 'failed', errorCode: 'configuration-invalid', updatedAt: FieldValue.serverTimestamp() });
      await log('failed', 'configuration-invalid');
      return { status: 'failed' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(formspreePayload(job, { fallbackEmail: fallbackEmail() })), signal: controller.signal,
      });
      if (response.status === 429) {
        await ref.update({ status: 'failed', errorCode: 'quota-or-rate-limit', updatedAt: FieldValue.serverTimestamp() });
        await log('failed', 'quota-or-rate-limit');
        return { status: 'failed' };
      }
      if (!response.ok) {
        await ref.update({ status: 'failed', errorCode: 'provider-rejected', updatedAt: FieldValue.serverTimestamp() });
        await log('failed', 'provider-rejected');
        return { status: 'failed' };
      }
      let body;
      try { body = await response.json(); } catch { body = null; }
      if (body && body.ok === false) {
        await ref.update({ status: 'failed', errorCode: 'provider-rejected', updatedAt: FieldValue.serverTimestamp() });
        await log('failed', 'provider-rejected');
        return { status: 'failed' };
      }
      await ref.update({ status: 'sent', sentAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      await log('sent');
      return { status: 'sent' };
    } catch (error) {
      // The provider may have accepted a timed-out request; never retry automatically.
      const uncertain = error?.name === 'AbortError' || error instanceof TypeError;
      await ref.update({ status: uncertain ? 'uncertain' : 'failed', errorCode: uncertain ? 'delivery-uncertain' : 'provider-unavailable', updatedAt: FieldValue.serverTimestamp() });
      await log(uncertain ? 'uncertain' : 'failed', uncertain ? 'delivery-uncertain' : 'provider-unavailable');
      return { status: uncertain ? 'uncertain' : 'failed' };
    } finally { clearTimeout(timer); }
  }
  return { process, retry: async () => ({ processed: 0 }) };
}
