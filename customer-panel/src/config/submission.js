export function submissionTarget({ useEmulators, plan = 'spark', apiOrigin }, name) {
  if (useEmulators) return null;
  if (apiOrigin) {
    const origin = new URL(apiOrigin);
    if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
      throw new Error('The café submission service is not configured correctly. Please contact the café directly.');
    }
    return new URL(`/api/${name}`, origin).href;
  }
  if (plan === 'blaze') return null;
  throw new Error('Online enquiries are not available yet. Please contact the café directly.');
}
