import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';

export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const names = { cake: 'cake request', booking: 'celebration request', review: 'review', contact: 'enquiry' };
export function renderEmail(job) {
  const r = job.record;
  const owner = job.audience === 'owner';
  const title = job.confirmation ? 'Your celebration is confirmed' : owner ? `New ${names[job.kind]}` : `We received your ${names[job.kind]}`;
  const intro = job.confirmation
    ? 'Our team has confirmed the date, time and guest count below. We look forward to welcoming you.'
    : owner ? 'A customer request is ready for your review in the seller panel.'
      : 'Thank you for getting in touch. Our team will review your request and reply by email. This acknowledgement does not confirm an order or reservation.';
  const rows = [ ['Reference', r.reference], ['Name', r.name] ];
  if (owner) rows.push(['Email', r.email], ['Phone', r.phone]);
  if (r.snapshot) rows.push(['Cake', r.snapshot.cakeName], ['Variant', r.snapshot.variantLabel], ['Quantity', r.snapshot.quantity], ['Requested total', `INR ${(r.snapshot.totalPaise / 100).toFixed(2)}`]);
  if (r.date) rows.push(['Date', r.date]);
  if (r.time || r.slotSnapshot) rows.push(['Time (Asia/Kolkata)', r.time || `${r.slotSnapshot.label}: ${r.slotSnapshot.start}–${r.slotSnapshot.end}`]);
  if (r.guests) rows.push(['Guests', r.guests]);
  if (r.rating) rows.push(['Rating', `${r.rating}/5 — pending moderation`]);
  for (const [key, label] of [['message', 'Message'], ['instructions', 'Instructions'], ['requirements', 'Requirements'], ['feedback', 'Feedback']]) if (r[key]) rows.push([label, r[key]]);
  const present = rows.filter(([, value]) => value !== undefined && value !== '');
  const text = `${title}\n\n${intro}\n\n${present.map(([label, value]) => `${label}: ${value}`).join('\n')}\n\nCaffeinHub — Cafe & Bakehouse`;
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"></head><body style="margin:0;background:#fbf5ef;color:#44271e;font:16px Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="560" style="width:100%;max-width:560px;background:#fffaf6;border:1px solid #eadbd2;border-radius:12px"><tr><td style="padding:28px"><div style="font:30px Georgia,serif;color:#692717">CaffeinHub</div><div style="font-size:10px;letter-spacing:3px">CAFE &amp; BAKEHOUSE</div><h1 style="font:26px Georgia,serif;margin-top:32px">${escapeHtml(title)}</h1><p style="line-height:1.7">${escapeHtml(intro)}</p><table role="presentation" width="100%" style="border-collapse:collapse">${present.map(([label, value]) => `<tr><td style="padding:12px 8px 12px 0;border-bottom:1px solid #eadbd2;font-size:13px;vertical-align:top;width:36%">${escapeHtml(label)}</td><td style="padding:12px 0;border-bottom:1px solid #eadbd2;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(value)}</td></tr>`).join('')}</table><p style="margin-top:30px;font:italic 18px Georgia,serif">Warm bread &amp; slow brewed coffees.</p></td></tr></table></td></tr></table></body></html>`;
  return { subject: `${title} · ${r.reference}`, html, text };
}

export function createEmailWorker(db, { config, now = Date.now, send = sendResend } = {}) {
  async function process(id) {
    const ref = db.collection('emailJobs').doc(id);
    const leaseToken = randomUUID();
    const clock = now();
    const job = await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) return null;
      const data = snapshot.data();
      if (['sent', 'failed'].includes(data.status)) return null;
      if (data.status === 'processing' && data.leaseUntil?.toMillis() > clock) return null;
      if (data.nextAttemptAt?.toMillis() > clock) return null;
      if (data.attempts >= 8 || clock - data.firstQueuedAt.toMillis() >= 23 * 3600000) {
        transaction.update(ref, { status: 'failed', errorCode: 'retry-window-exhausted', updatedAt: FieldValue.serverTimestamp() });
        return null;
      }
      transaction.update(ref, { status: 'processing', attempts: data.attempts + 1, leaseToken, leaseUntil: Timestamp.fromMillis(clock + 120000), updatedAt: FieldValue.serverTimestamp() });
      return { ...data, attempts: data.attempts + 1 };
    });
    if (!job) return;
    let permanent = false;
    try {
      const settings = config();
      let providerRequest = job.providerRequest;
      let deliveryMode = job.deliveryMode;
      if (!providerRequest) {
        deliveryMode = settings.mode;
        if (!['local', 'test', 'live'].includes(deliveryMode)) throw Object.assign(new Error('email-mode-invalid'), { permanent: true });
        const target = job.audience === 'owner' ? settings.owner : job.record.email;
        const to = deliveryMode === 'test' ? settings.testRecipient : target;
        const from = deliveryMode === 'local' ? 'CaffeinHub <local@example.invalid>' : settings.sender;
        if (deliveryMode !== 'local' && (!settings.apiKey || !to || !from || (deliveryMode === 'live' && /onboarding@resend\.dev/i.test(from)))) throw Object.assign(new Error('email-configuration-invalid'), { permanent: true });
        providerRequest = { from, to: [deliveryMode === 'local' ? target || 'owner@example.invalid' : to], ...renderEmail(job) };
        await db.runTransaction(async (transaction) => {
          const latest = (await transaction.get(ref)).data();
          if (latest.leaseToken !== leaseToken) throw new Error('lease-lost');
          transaction.update(ref, { providerRequest, deliveryMode });
        });
      }
      // A request's delivery mode and complete provider payload never change on retries.
      const result = deliveryMode === 'local' ? { id: `local-${id}`, local: true } : await send(providerRequest, settings.apiKey, `caffeinhub/${id}`);
      await db.runTransaction(async (transaction) => {
        const latest = (await transaction.get(ref)).data();
        if (latest.leaseToken !== leaseToken) return;
        transaction.update(ref, { status: 'sent', providerId: result.id, local: Boolean(result.local), sentAt: FieldValue.serverTimestamp(), leaseUntil: Timestamp.fromMillis(0), updatedAt: FieldValue.serverTimestamp() });
        transaction.set(db.collection('emailLogs').doc(`${id}_${job.attempts}`), { jobId: id, attempt: job.attempts, status: 'sent', local: Boolean(result.local), at: FieldValue.serverTimestamp() });
      });
    } catch (error) {
      permanent = Boolean(error.permanent);
      const exhausted = permanent || job.attempts >= 8 || clock - job.firstQueuedAt.toMillis() >= 22 * 3600000;
      // Never log provider response bodies, customer data or credential material.
      const errorCode = permanent ? 'configuration-or-provider-rejection' : 'delivery-temporarily-unavailable';
      await db.runTransaction(async (transaction) => {
        const latest = (await transaction.get(ref)).data();
        if (latest.leaseToken !== leaseToken) return;
        transaction.update(ref, { status: exhausted ? 'failed' : 'retry', errorCode, nextAttemptAt: Timestamp.fromMillis(clock + Math.min(3600000, 60000 * 2 ** (job.attempts - 1))), leaseUntil: Timestamp.fromMillis(0), updatedAt: FieldValue.serverTimestamp() });
        transaction.set(db.collection('emailLogs').doc(`${id}_${job.attempts}`), { jobId: id, attempt: job.attempts, status: exhausted ? 'failed' : 'retry', errorCode, at: FieldValue.serverTimestamp() });
      });
    }
  }
  async function retry() {
    const clock = Timestamp.fromMillis(now());
    const [pending, stale] = await Promise.all([
      db.collection('emailJobs').where('status', 'in', ['pending', 'retry']).where('nextAttemptAt', '<=', clock).orderBy('nextAttemptAt').limit(50).get(),
      db.collection('emailJobs').where('status', '==', 'processing').where('leaseUntil', '<=', clock).orderBy('leaseUntil').limit(50).get(),
    ]);
    // Sequential sends keep bursts inside conservative provider rate limits.
    for (const document of [...pending.docs, ...stale.docs]) await process(document.id);
  }
  return { process, retry };
}

export async function sendResend(payload, apiKey, idempotencyKey) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Object.assign(new Error('provider-request-failed'), { permanent: response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status) });
  const result = await response.json();
  if (typeof result.id !== 'string') throw new Error('provider-response-invalid');
  return { id: result.id };
}
