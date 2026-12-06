const DEFAULT_ENDPOINT = 'https://formspree.io/f/xvkrozbj';

export function validateEmailConfig(env) {
  const endpoint = env.FORMSPREE_ENDPOINT || DEFAULT_ENDPOINT;
  if (!/^https:\/\/formspree\.io\/f\/[\w]+$/.test(endpoint)) throw new Error('FORMSPREE_ENDPOINT must be a Formspree form URL.');
  return endpoint;
}
