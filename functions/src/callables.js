import { readMenu, saveGuestOrder } from './guestOrders.js';
import { validCakeVariant } from './cakeVariants.js';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { createBackend } from './backend.js';
import { DomainError } from './domain.js';
import { uploadSellerImage as saveSellerImage } from './sellerImages.js';

export function createCallables(db, { callableOptions, cloudConfig, cloudSecrets = [], processEmail = null }) {
  const backend = createBackend(db);
  function callable(handler, options = {}) {
    return onCall({ ...callableOptions, ...options }, async (request) => {
      try {
        return await handler(request);
      } catch (error) {
        if (error instanceof DomainError) throw new HttpsError(error.code, error.message, error.details);
        if (error instanceof HttpsError) throw error;
        logger.error('Callable operation failed', { operation: handler.name || 'customer-request', type: error?.constructor?.name || 'Error', code: typeof error?.code === 'string' ? error.code : 'unknown' });
        throw new HttpsError('internal', 'We could not complete this request. Please retry with the same request key.');
      }
    });
  }
  async function deliver(operation) {
    const result = await operation;
    if (processEmail) {
      try { await processEmail(`${result.reference}_submission_owner`); }
      catch { logger.error('Notification processing deferred', { operation: 'formspree-notification' }); }
    }
    return result;
  }
  const context = (request) => ({ ip: request.rawRequest.ip || 'unknown', auth: request.auth });
  const saveCakeVariants = callable(async ({ auth, data }) => {
    if (auth?.token?.seller !== true) throw new HttpsError('permission-denied', 'Seller access required.');
    const { cakeId, variants } = data || {};
    if (typeof cakeId !== 'string' || !/^[\w-]{1,128}$/.test(cakeId)) throw new HttpsError('invalid-argument', 'Choose a cake listing.');
    if (!Array.isArray(variants) || !variants.length || !variants.every(validCakeVariant)
        || new Set(variants.map(v => v.id)).size !== variants.length) {
      throw new HttpsError('invalid-argument', 'Give each option a unique ID, weight, egg type, price and availability.');
    }
    const options = variants.map(({ id, weightKg, eggless, pricePaise, available, label, flavour }) => ({
      id, weightKg, eggless, pricePaise, available,
      ...(typeof label === 'string' && { label }), ...(typeof flavour === 'string' && { flavour }),
    }));
    await db.collection('cakes').doc(cakeId).update({ variants: options });
    return { cakeId };
  });
  const uploadSellerImage = callable(request => saveSellerImage(request, {
    db, config: cloudConfig,
  }), { secrets: cloudSecrets, timeoutSeconds: 90, concurrency: 2, memory: '512MiB' });
  // Public customer requests are anonymous by design and protected by backend
  // validation, idempotency, and rate limits. Do not make them depend on the
  // production browser's currently failing reCAPTCHA token exchange.
  const publicRequestOptions = { enforceAppCheck: false };
  const submitCakeOrder = callable((request) => deliver(backend.submit('cake', request.data, context(request))), publicRequestOptions);
  const submitBooking = callable((request) => deliver(backend.submit('booking', request.data, context(request))), publicRequestOptions);
  const submitReview = callable((request) => deliver(backend.submit('review', request.data, context(request))), publicRequestOptions);
  const submitContactMessage = callable((request) => deliver(backend.submit('contact', request.data, context(request))), publicRequestOptions);
  const getBookingAvailability = callable((request) => backend.availability(request.data, context(request)), publicRequestOptions);
  const confirmBooking = callable((request) => backend.confirm(request.data, context(request)));
  const getPublicReviews = callable(() => backend.publicReviews(), { enforceAppCheck: false });
  const getGuestMenu = callable(() => readMenu(db));
  const submitGuestOrder = callable(request => deliver(saveGuestOrder(db, request.data, context(request))));
  return { getGuestMenu, submitGuestOrder, saveCakeVariants, uploadSellerImage, submitCakeOrder, submitBooking, submitReview, submitContactMessage, getBookingAvailability, confirmBooking, getPublicReviews };
}
