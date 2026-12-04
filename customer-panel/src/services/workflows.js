import { httpsCallable, httpsCallableFromURL } from 'firebase/functions';
import { getFirebaseClient } from '../config/firebase.js';
import { environment } from '../config/environment.js';

export function createRequestId() {
  return globalThis.crypto.randomUUID();
}

const messages = {
  'functions/not-found': 'The submission service is not available yet. Please contact the café directly or try again later.',
  'functions/internal': 'The café could not receive this request right now. Please try again shortly. If it continues, contact the café directly.',
  'functions/unavailable': 'We could not connect just now. Please try again with the same request.',
  'functions/deadline-exceeded': 'The request is taking longer than expected. Please retry to safely check the same request.',
  'functions/resource-exhausted': 'Too many requests. Please wait a little before trying again.',
  'functions/unauthenticated': 'We could not verify this browser. Please refresh and try again.',
  'functions/permission-denied': 'This request could not be verified. Please refresh and try again.',
};

async function callEndpoint(name, payload) {
  try {
    const client = getFirebaseClient();
    const call = environment.apiOrigin
      ? httpsCallableFromURL(client.functions, new URL('/api/' + name, environment.apiOrigin).href, { timeout: 30000 })
      : httpsCallable(client.functions, name, { timeout: 30000 });
    const result = await call(payload);
    return result.data;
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
