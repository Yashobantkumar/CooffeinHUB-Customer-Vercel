const variables = import.meta.env || {};

export const firebaseConfig = {
  apiKey: variables.VITE_FIREBASE_API_KEY || 'AIzaSyA3GLYMr8sv31IXo-zg670fWhmFWpE9H-U',
  authDomain: variables.VITE_FIREBASE_AUTH_DOMAIN || 'cafe-website-8507d.firebaseapp.com',
  projectId: variables.VITE_FIREBASE_PROJECT_ID || 'cafe-website-8507d',
  storageBucket: variables.VITE_FIREBASE_STORAGE_BUCKET || 'cafe-website-8507d.firebasestorage.app',
  messagingSenderId: variables.VITE_FIREBASE_MESSAGING_SENDER_ID || '280701482891',
  appId: variables.VITE_FIREBASE_APP_ID || '1:280701482891:web:beffe72f168c394a5a618e',
};

export const hasFirebaseConfig = ['apiKey', 'projectId', 'appId'].every((key) => Boolean(firebaseConfig[key]));
export const useEmulators = import.meta.env?.DEV === true && variables.VITE_USE_EMULATORS === 'true';
export const environment = {
  plan: variables.VITE_FIREBASE_PLAN || 'spark',
  useEmulators,
  region: 'asia-south1',
  timezone: 'Asia/Kolkata',
  emulatorHost: variables.VITE_EMULATOR_HOST || '127.0.0.1',
  functionsPort: Number(variables.VITE_FUNCTIONS_EMULATOR_PORT || 5002),
  firestorePort: Number(variables.VITE_FIRESTORE_EMULATOR_PORT || 8080),
  apiOrigin: useEmulators ? '' : variables.VITE_API_ORIGIN,
  appCheckSiteKey: variables.VITE_APP_CHECK_SITE_KEY || '',
  cloudinaryCloudName: variables.VITE_CLOUDINARY_CLOUD_NAME || '',
  siteUrl: variables.VITE_SITE_URL || '',
};

export const configurationError = !useEmulators && !hasFirebaseConfig
  ? 'The café is getting ready. Please check back shortly.'
  : null;
