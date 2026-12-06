import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createApi } from '../../functions/src/api.js';
import { validateEmailConfig } from '../../functions/src/email-config.js';

let api;
export default function handler(request, response) {
  if (!api) {
    const env = process.env;
    validateEmailConfig(env);
    if (!env.GOOGLE_CLOUD_PROJECT || !env.FIREBASE_ADMIN_CLIENT_EMAIL || !env.FIREBASE_ADMIN_PRIVATE_KEY ||
        env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST || env.FUNCTIONS_EMULATOR || env.FIREBASE_DEBUG_MODE) {
      throw new Error('Configure production Firebase Admin credentials and remove emulator settings.');
    }
    const app = getApps()[0] || initializeApp({
      projectId: env.GOOGLE_CLOUD_PROJECT,
      credential: cert({ projectId: env.GOOGLE_CLOUD_PROJECT, clientEmail: env.FIREBASE_ADMIN_CLIENT_EMAIL,
        privateKey: env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n') }),
    });
    api = createApi(getFirestore(app));
  }
  return api(request, response);
}
