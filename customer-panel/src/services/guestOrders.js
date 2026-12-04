import { httpsCallable } from 'firebase/functions';
import { getFirebaseClient } from '../config/firebase.js';

export async function guestCall(name, data) {
  const result = await httpsCallable(getFirebaseClient().functions, name)(data);
  return result.data;
}
