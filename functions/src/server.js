import express from 'express';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createCallables } from './callables.js';
import { createEmailWorker } from './email.js';
import { validateEmailConfig } from './email-config.js';

const env = process.env;
const local = process.argv.includes('--local');
if (!local) validateEmailConfig(env);
if (local && (!/^127\.0\.0\.1:\d+$/.test(env.FIRESTORE_EMULATOR_HOST || '') || env.GCLOUD_PROJECT !== 'demo-caffeinhub')) {
  throw new Error('Start the local API with npm run emulators.');
}
if (!local && (env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST || env.FUNCTIONS_EMULATOR || env.FIREBASE_DEBUG_MODE || !env.GOOGLE_CLOUD_PROJECT)) {
  throw new Error('Set GOOGLE_CLOUD_PROJECT and remove emulator settings before starting the production API.');
}
const db = getFirestore(initializeApp({ projectId: local ? 'demo-caffeinhub' : env.GOOGLE_CLOUD_PROJECT }));
const api = express();
api.get('/healthz', (_request, response) => response.json({ status: 'ok' }));
// Trust only the reverse proxy addresses explicitly configured by the operator.
if (!local && env.TRUST_PROXY) api.set('trust proxy', env.TRUST_PROXY);
api.use(express.json({ limit: '7mb' }));
const endpoints = createCallables(db, {
  callableOptions: { enforceAppCheck: !local },
  cloudConfig: () => ({ cloud: env.CLOUDINARY_CLOUD_NAME, key: env.CLOUDINARY_API_KEY, secret: env.CLOUDINARY_API_SECRET }),
});
for (const [name, handler] of Object.entries(endpoints)) {
  api.options('/api/' + name, handler);
  api.post('/api/' + name, handler);
}

const worker = createEmailWorker(db, { config: () => ({
  mode: local ? 'local' : env.EMAIL_MODE || 'local', apiKey: env.RESEND_API_KEY,
  owner: env.OWNER_EMAIL, sender: env.SENDER_EMAIL, testRecipient: env.TEST_RECIPIENT,
}) });
async function maintain() {
  try {
    await worker.retry();
    // Spark does not include managed TTL deletion.
    const expired = await db.collection('rateLimits').where('expiresAt', '<=', new Date()).limit(200).get();
    if (!expired.empty) {
      const batch = db.batch();
      for (const doc of expired.docs) batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
      await batch.commit();
    }
  } catch (error) {
    console.error('Background processing failed', error.code || error.name);
  } finally {
    setTimeout(maintain, 300000).unref();
  }
}
api.listen(local ? 5001 : Number(env.PORT || 8080), local ? '127.0.0.1' : '0.0.0.0', () => {
  console.log('CaffeinHub API listening');
  void maintain();
});
