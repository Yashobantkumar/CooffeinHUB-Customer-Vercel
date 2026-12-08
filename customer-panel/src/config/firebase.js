import { getApps, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { configurationError, environment, firebaseConfig } from './environment.js';
import { initializePublicAppCheck } from './appCheck.js';

let client;

export function getFirebaseClient() {
  if (configurationError) throw new Error(configurationError);
  if (client) return client;
  const config = environment.useEmulators ? {
    apiKey: 'demo-local-api-key',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-caffeinhub',
    appId: '1:1234567890:web:local-emulator',
    authDomain: 'localhost',
  } : firebaseConfig;
  if (environment.useEmulators && !config.projectId.startsWith('demo-')) {
    throw new Error('Emulator mode requires a demo- Firebase project ID.');
  }
  const existing = getApps().find((app) => app.name === '[DEFAULT]');
  const app = existing || initializeApp(config);
  // Reuse an existing App Check instance when the default Firebase app was
  // initialized before this client module (for example after a hot reload).
  const appCheck = initializePublicAppCheck(app);
  const db = getFirestore(app);
  const functions = getFunctions(app, environment.region);
  if (environment.useEmulators && !existing) {
    connectFunctionsEmulator(functions, environment.emulatorHost, environment.functionsPort);
    connectFirestoreEmulator(db, environment.emulatorHost, environment.firestorePort);
  }
  client = { app, appCheck, db, functions };
  return client;
}
