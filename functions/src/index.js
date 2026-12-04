import { createCallables } from './callables.js';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret, defineString } from 'firebase-functions/params';
import { createEmailWorker } from './email.js';

if (!getApps().length) initializeApp();
const db = getFirestore();
const apiKey = defineSecret('RESEND_API_KEY');
const owner = defineSecret('OWNER_EMAIL');
const sender = defineSecret('SENDER_EMAIL');
const emailMode = defineString('EMAIL_MODE', { default: 'local' });
const testRecipient = defineString('TEST_RECIPIENT', { default: '' });
const emulator = process.env.FUNCTIONS_EMULATOR === 'true';
const region = 'asia-south1';
const cloud = defineString('CLOUDINARY_CLOUD_NAME', { default: '' });
const cloudKey = defineSecret('CLOUDINARY_API_KEY');
const cloudSecret = defineSecret('CLOUDINARY_API_SECRET');
const callableOptions = { region, enforceAppCheck: !emulator, maxInstances: 10, timeoutSeconds: 30, memory: '256MiB' };
const emailOptions = { region, secrets: [apiKey, owner, sender], maxInstances: 2, memory: '256MiB' };
const worker = createEmailWorker(db, { config: () => {
  const mode = emulator ? 'local' : emailMode.value();
  return mode === 'local' ? { mode } : { mode, apiKey: apiKey.value(), owner: owner.value(), sender: sender.value(), testRecipient: testRecipient.value() };
} });

export const { saveCakeVariants, uploadSellerImage, submitCakeOrder, submitBooking, submitReview, submitContactMessage, getBookingAvailability, confirmBooking } = createCallables(db, {
  callableOptions, cloudSecrets: [cloudKey, cloudSecret],
  cloudConfig: () => ({ cloud: cloud.value(), key: cloudKey.value(), secret: cloudSecret.value() }),
});
export const processEmailJob = onDocumentCreated({ ...emailOptions, document: 'emailJobs/{jobId}', retry: true, timeoutSeconds: 60 }, (event) => worker.process(event.params.jobId));
export const retryEmailJobs = onSchedule({ ...emailOptions, schedule: 'every 5 minutes', timeZone: 'Asia/Kolkata', timeoutSeconds: 300 }, () => worker.retry());
