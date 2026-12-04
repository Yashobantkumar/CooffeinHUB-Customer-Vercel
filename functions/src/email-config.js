export function validateEmailConfig(env) {
  if (!['test', 'live'].includes(env.EMAIL_MODE)) {
    throw new Error('The standalone API requires EMAIL_MODE=test or live. Local delivery is only available with --local.');
  }
  for (const key of ['RESEND_API_KEY', 'OWNER_EMAIL', 'SENDER_EMAIL', ...(env.EMAIL_MODE === 'test' ? ['TEST_RECIPIENT'] : [])]) {
    if (!env[key]?.trim()) throw new Error(`Missing server email setting: ${key}`);
  }
  if (env.EMAIL_MODE === 'live' && /onboarding@resend\.dev/i.test(env.SENDER_EMAIL)) {
    throw new Error('Live email requires a verified sender domain.');
  }
}
