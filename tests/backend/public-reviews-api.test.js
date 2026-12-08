import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApi } from '../../functions/src/api.js';

test('public accepted ratings stay readable while private review submissions require App Check', async (t) => {
  const db = {
    collection: (name) => {
      assert.equal(name, 'reviews');
      return { where: () => ({ get: async () => ({ docs: [] }) }) };
    },
  };
  const server = createApi(db, { env: {}, worker: { process: async () => {} } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;

  const reviews = await fetch(`${origin}/api/getPublicReviews`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }),
  });
  assert.equal(reviews.status, 200);
  assert.deepEqual(await reviews.json(), { result: { reviews: [], total: 0, average: 0 } });

  const privateSubmission = await fetch(`${origin}/api/submitReview`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }),
  });
  assert.equal(privateSubmission.status, 401);
});
