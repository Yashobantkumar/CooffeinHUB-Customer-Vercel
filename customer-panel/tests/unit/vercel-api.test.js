import test from 'node:test';
import assert from 'node:assert/strict';
import { callVercelApi } from '../../src/services/vercelApi.js';

test('Vercel API requests explicitly include App Check and unwrap callable results', async () => {
  let request;
  const result = await callVercelApi('/api/getPublicReviews', {}, 'app-check-token', async (...args) => {
    request = args;
    return { ok: true, json: async () => ({ result: { total: 3, average: 4.7, reviews: [] } }) };
  });

  assert.equal(request[0], '/api/getPublicReviews');
  assert.equal(request[1].headers['X-Firebase-AppCheck'], 'app-check-token');
  assert.deepEqual(JSON.parse(request[1].body), { data: {} });
  assert.deepEqual(result, { total: 3, average: 4.7, reviews: [] });
});

test('read-only public review endpoint can be called without an App Check token', async () => {
  let request;
  const result = await callVercelApi('/api/getPublicReviews', {}, null, async (...args) => {
    request = args;
    return { ok: true, json: async () => ({ result: { total: 0, average: 0, reviews: [] } }) };
  });

  assert.equal(request[1].headers['X-Firebase-AppCheck'], undefined);
  assert.deepEqual(result, { total: 0, average: 0, reviews: [] });
});

test('Vercel API errors preserve callable error codes', async () => {
  await assert.rejects(
    callVercelApi('/api/getPublicReviews', {}, 'app-check-token', async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'App verification is required.' } }),
    })),
    (error) => error.code === 'functions/unauthenticated' && error.message === 'App verification is required.',
  );
});
