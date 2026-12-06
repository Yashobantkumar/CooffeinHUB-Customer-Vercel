import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createApi } from './api.js';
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
const api = createApi(db, { env, local });
api.listen(local ? 5001 : Number(env.PORT || 8080), local ? '127.0.0.1' : '0.0.0.0', () => {
  console.log('CaffeinHub API listening');
});
