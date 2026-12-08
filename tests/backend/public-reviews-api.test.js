import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApi } from '../../functions/src/api.js';

test('public accepted ratings exclude demo fixtures and customer submissions bypass App Check', async (t) => {
  const db = {
    collection: (name) => {
      assert.equal(name, 'reviews');
      const docs = [
        { id: 'real-review', data: () => ({ status: 'accepted', reference: 'CH-RV-001', name: 'Guest', rating: 5, feedback: 'Lovely.' }) },
        { id: 'demo-coffee', data: () => ({ status: 'accepted', reference: 'demo-coffee', rating: 5 }) },
        { id: 'pending-review', data: () => ({ status: 'pending', reference: 'CH-RV-002', rating: 4 }) },
      ];
      return { where: (field, operator, value) => {
        assert.equal(operator, '==');
        return { get: async () => ({ docs: docs.filter((entry) => entry.data()[field] === value) }) };
      } };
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
  assert.deepEqual(await reviews.json(), {
    result: {
      reviews: [{ reference: 'CH-RV-001', name: 'Guest', rating: 5, feedback: 'Lovely.', createdAt: null }],
      total: 1,
      average: 5,
    },
  });

  // Invalid form data reaches backend validation, proving customer routes are
  // no longer rejected at the App Check gate before processing.
  for (const name of ['submitCakeOrder', 'submitBooking', 'submitReview', 'submitContactMessage', 'getBookingAvailability']) {
    const submission = await fetch(`${origin}/api/${name}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }),
    });
    assert.equal(submission.status, 400, `${name} should reach backend validation`);
  }

  // Seller mutation routes still require App Check before seller auth.
  const sellerMutation = await fetch(`${origin}/api/saveCakeVariants`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }),
  });
  assert.equal(sellerMutation.status, 401);
});
