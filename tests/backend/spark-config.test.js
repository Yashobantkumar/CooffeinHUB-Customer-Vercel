import test from 'node:test';
import assert from 'node:assert/strict';
import { submissionTarget } from '../../customer-panel/src/config/submission.js';
import { validateEmailConfig } from '../../functions/src/email-config.js';

test('Spark submissions never fall back to undeployed Firebase functions', () => {
  assert.throws(() => submissionTarget({}, 'submitContactMessage'), /not available/);
  assert.equal(submissionTarget({ apiOrigin: 'https://api.example.com' }, 'submitBooking'), 'https://api.example.com/api/submitBooking');
  for (const apiOrigin of ['http://api.example.com', 'https://user:password@api.example.com', 'https://api.example.com/path']) {
    assert.throws(() => submissionTarget({ apiOrigin }, 'submitBooking'));
  }
  assert.equal(submissionTarget({ useEmulators: true }, 'submitBooking'), null);
  assert.equal(submissionTarget({ plan: 'blaze' }, 'submitBooking'), null);
});

test('standalone production API cannot silently discard email in local mode', () => {
  const env = { EMAIL_MODE: 'live', RESEND_API_KEY: 'dummy', OWNER_EMAIL: 'owner@example.com', SENDER_EMAIL: 'Cafe <mail@example.com>' };
  assert.doesNotThrow(() => validateEmailConfig(env));
  assert.throws(() => validateEmailConfig({ ...env, EMAIL_MODE: 'local' }), /requires EMAIL_MODE/);
  assert.throws(() => validateEmailConfig({ ...env, RESEND_API_KEY: '' }), /RESEND_API_KEY/);
  assert.throws(() => validateEmailConfig({ ...env, EMAIL_MODE: 'test' }), /TEST_RECIPIENT/);
  assert.throws(() => validateEmailConfig({ ...env, SENDER_EMAIL: 'onboarding@resend.dev' }), /verified sender/);
});
