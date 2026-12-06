import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { DomainError } from './domain.js';
import { readMenu, saveGuestOrder } from './guestOrders.js';

const db = getFirestore(getApps()[0] || initializeApp());
const options = { region: 'asia-south1', enforceAppCheck: process.env.FUNCTIONS_EMULATOR !== 'true', maxInstances: 10 };

export const getGuestMenu = onCall(options, () => readMenu(db));
export const submitGuestOrder = onCall(options, async ({ data }) => {
  try {
    return await saveGuestOrder(db, data);
  } catch (error) {
    if (error instanceof DomainError) throw new HttpsError(error.code, error.message, error.details);
    throw error;
  }
});

// Export customer requests from the optional Blaze deployment entry point.
export { submitCakeOrder, submitBooking, submitReview, submitContactMessage, getBookingAvailability, confirmBooking } from './index.js';
