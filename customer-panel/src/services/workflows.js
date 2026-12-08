import { httpsCallable } from 'firebase/functions';
import { getToken } from 'firebase/app-check';
import { getFirebaseClient } from '../config/firebase.js';
import { environment } from '../config/environment.js';
import { submissionTarget } from '../config/submission.js';
import { callVercelApi } from './vercelApi.js';

export function createRequestId() {
  return globalThis.crypto.randomUUID();
}

// Customer forms are anonymous by design. App Check's browser reCAPTCHA
// provider has been failing to mint tokens on the production domain, which
// prevented requests from ever reaching the validated, rate-limited backend.
// Seller operations remain protected; these are the public customer routes.
const publicCustomerEndpoints = new Set([
  'submitCakeOrder',
  'submitBooking',
  'submitReview',
  'submitContactMessage',
  'getBookingAvailability',
  'getPublicReviews',
]);

const messages = {
  'functions/not-found': 'The submission service is not available yet. Please contact the café directly or try again later.',
  'functions/internal': 'The café could not receive this request right now. Please try again shortly. If it continues, contact the café directly.',
  'functions/unavailable': 'We could not connect just now. Please try again with the same request.',
  'functions/deadline-exceeded': 'The request is taking longer than expected. Please retry to safely check the same request.',
  'functions/resource-exhausted': 'Too many requests. Please wait a little before trying again.',
  'functions/unauthenticated': 'We could not verify this browser. Please refresh and try again.',
  'functions/permission-denied': 'This request could not be verified. Please refresh and try again.',
};

export async function callEndpoint(name, payload) {
  try {
    const target = submissionTarget(environment, name);
    const client = getFirebaseClient();
    if (target) {
      const requiresAppCheck = !publicCustomerEndpoints.has(name);
      if (!client.appCheck && requiresAppCheck) {
        throw Object.assign(new Error('App verification is not configured for this site.'), { code: 'functions/unauthenticated' });
      }
      const token = requiresAppCheck ? (await getToken(client.appCheck)).token : null;
      const endpoint = target.startsWith('/') ? new URL(target, globalThis.location.origin).href : target;
      return await callVercelApi(endpoint, payload, token);
    }
    const call = httpsCallable(client.functions, name, { timeout: 60000 });
    return (await call(payload)).data;
  } catch (error) {
    if (messages[error.code]) error.message = messages[error.code];
    throw error;
  }
}

function submit(name, payload) {
  if (!payload.requestId) throw new Error('A request ID is required. Please review your request again.');
  return callEndpoint(name, payload);
}

export const submitCakeOrder = (payload) => submit('submitCakeOrder', payload);
export const submitBooking = (payload) => submit('submitBooking', payload);
export const submitReview = (payload) => submit('submitReview', payload);
export const submitContactMessage = (payload) => submit('submitContactMessage', payload);

export async function getBookingAvailability(date) {
  const selectedDate = typeof date === 'string' ? date : date.date;
  return callEndpoint('getBookingAvailability', { date: selectedDate });
}

export async function getPublicReviews() {
  return callEndpoint('getPublicReviews');
}
