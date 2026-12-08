import { createCallables } from './callables.js';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';

if (!getApps().length) initializeApp();
const db = getFirestore();
const emulator = process.env.FUNCTIONS_EMULATOR === 'true';
const region = 'asia-south1';
const cloud = defineString('CLOUDINARY_CLOUD_NAME', { default: '' });
const cloudKey = defineSecret('CLOUDINARY_API_KEY');
const cloudSecret = defineSecret('CLOUDINARY_API_SECRET');
const callableOptions = { region, enforceAppCheck: !emulator, maxInstances: 10, timeoutSeconds: 30, memory: '256MiB' };

export const { saveCakeVariants, uploadSellerImage, submitCakeOrder, submitBooking, submitReview, submitContactMessage, getBookingAvailability, confirmBooking, getPublicReviews } = createCallables(db, {
  callableOptions, cloudSecrets: [cloudKey, cloudSecret],
  cloudConfig: () => ({ cloud: cloud.value(), key: cloudKey.value(), secret: cloudSecret.value() }),
});
