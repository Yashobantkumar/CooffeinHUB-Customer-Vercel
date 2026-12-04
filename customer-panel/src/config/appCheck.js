import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { environment } from './environment.js';

export function initializePublicAppCheck(app) {
  if (environment.useEmulators || typeof window === 'undefined') return null;
  // App Check is optional for local integration until the site key is configured.
  // Let Firestore reads proceed so public menu availability is determined by its rules.
  if (!environment.appCheckSiteKey) return null;
  return initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(environment.appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}
