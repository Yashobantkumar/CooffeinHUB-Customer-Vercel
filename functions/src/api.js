import express from 'express';
import { createBackend } from './backend.js';
import { saveGuestOrder, readMenu } from './guestOrders.js';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { DomainError } from './domain.js';
import { validateEmailConfig } from './email-config.js';
import { createEmailWorker } from './email.js';
import { validCakeVariant } from './cakeVariants.js';
import { uploadSellerImage } from './sellerImages.js';

export function createApi(db, { env = process.env, local = false, worker = createEmailWorker(db, { endpoint: () => validateEmailConfig(env) }) } = {}) {
  const api = express();
  api.disable('x-powered-by');
  // Vercel overwrites X-Forwarded-For at its ingress. Never trust an arbitrary chain.
  if (env.VERCEL === '1') api.set('trust proxy', 1);
  api.use(express.json({ limit: '7mb' }));
  api.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
  const backend = createBackend(db);
  const publicCustomerEndpoints = new Set([
    'submitCakeOrder', 'submitBooking', 'submitReview', 'submitContactMessage',
    'getBookingAvailability', 'getPublicReviews',
  ]);
  const handlers = {
    submitCakeOrder: (data, context) => backend.submit('cake', data, context),
    submitBooking: (data, context) => backend.submit('booking', data, context),
    submitReview: (data, context) => backend.submit('review', data, context),
    submitContactMessage: (data, context) => backend.submit('contact', data, context),
    getBookingAvailability: (data, context) => backend.availability(data, context),
    confirmBooking: (data, context) => backend.confirm(data, context),
    getPublicReviews: () => backend.publicReviews(),
    saveCakeVariants: async (data, context) => {
      if (context.auth?.token?.seller !== true) throw Object.assign(new Error('Seller access required.'), { code: 'permission-denied' });
      const { cakeId, variants } = data || {};
      if (typeof cakeId !== 'string' || !/^[\w-]{1,128}$/.test(cakeId) || !Array.isArray(variants) || !variants.length || !variants.every(validCakeVariant) || new Set(variants.map(item => item.id)).size !== variants.length) {
        throw Object.assign(new Error('Provide a cake listing and valid unique variants.'), { code: 'invalid-argument' });
      }
      const options = variants.map(({ id, weightKg, eggless, pricePaise, available, label, flavour }) => ({ id, weightKg, eggless, pricePaise, available, ...(typeof label === 'string' && { label }), ...(typeof flavour === 'string' && { flavour }) }));
      await db.collection('cakes').doc(cakeId).update({ variants: options });
      return { cakeId };
    },
    uploadSellerImage: (data, context) => uploadSellerImage({ data, auth: context.auth }, { db, config: () => ({ cloud: env.CLOUDINARY_CLOUD_NAME, key: env.CLOUDINARY_API_KEY, secret: env.CLOUDINARY_API_SECRET }) }),
    submitGuestOrder: (data, context) => saveGuestOrder(db, data, context),
    getGuestMenu: () => readMenu(db),
  };
  api.post('/api/:name', async (req, res) => {
    const handler = handlers[req.params.name];
    if (!handler) return res.status(404).json({ error: 'Not found' });
    try {
      // Customer routes are anonymous by design. Backend validation,
      // idempotency and rate limits protect submissions without blocking them
      // when the browser's reCAPTCHA provider cannot mint an App Check token.
      // Seller routes remain protected by App Check and seller authentication.
      if (!local && !publicCustomerEndpoints.has(req.params.name)) {
        const token = req.get('X-Firebase-AppCheck');
        if (!token) return res.status(401).json({ error: { status: 'UNAUTHENTICATED', message: 'App verification is required.' } });
        try { await getAppCheck().verifyToken(token); }
        catch { return res.status(401).json({ error: { status: 'UNAUTHENTICATED', message: 'App verification failed.' } }); }
      }
      let auth = null;
      if (['confirmBooking', 'saveCakeVariants', 'uploadSellerImage'].includes(req.params.name)) {
        const bearer = /^Bearer (.+)$/.exec(req.get('Authorization') || '');
        if (!bearer) return res.status(401).json({ error: { status: 'UNAUTHENTICATED', message: 'Seller sign-in is required.' } });
        try { auth = await getAuth().verifyIdToken(bearer[1], true); }
        catch { return res.status(401).json({ error: { status: 'UNAUTHENTICATED', message: 'Seller sign-in could not be verified.' } }); }
      }
      if (['confirmBooking', 'saveCakeVariants', 'uploadSellerImage'].includes(req.params.name) && auth?.seller !== true) {
        return res.status(403).json({ error: { status: 'PERMISSION_DENIED', message: 'Seller access is required.' } });
      }
      const result = await handler(req.body?.data, { ip: req.ip || 'unknown', auth });
      if (req.params.name.startsWith('submit')) {
        try { await worker.process(`${result.reference}_submission_owner`); }
        catch { /* Firestore remains authoritative when notification delivery fails. */ }
      }
      return res.json({ result });
    } catch (error) {
      const rawCode = error instanceof DomainError ? error.code : error?.code || 'internal';
      const code = typeof rawCode === 'string' ? rawCode.replace(/^functions\//, '') : 'internal';
      const status = ({ 'invalid-argument': 400, 'failed-precondition': 400, 'already-exists': 409, 'resource-exhausted': 429, 'permission-denied': 403, unauthenticated: 401, 'not-found': 404 })[code] || 500;
      return res.status(status).json({ error: { status: code.replaceAll('-', '_').toUpperCase(), message: error.message || 'Request failed', details: error.details } });
    }
  });
  return api;
}
