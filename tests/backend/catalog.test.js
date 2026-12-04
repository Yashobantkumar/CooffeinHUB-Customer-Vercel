import test from 'node:test';
import assert from 'node:assert/strict';
import { availableCakeVariants, cakeStock } from '../../shared/cake-options.js';
import { publicImage } from '../../shared/public-image.js';
import { validateCake, businessTimestamp } from '../../functions/src/domain.js';

test('seller-priced cakes open ordering without fabricated weight or egg options', () => {
  const cake = { price: 600, stock: 3, isAvailable: true };
  assert.equal(cakeStock(cake), 3);
  assert.deepEqual(availableCakeVariants(cake), [{ id: 'listed-cake', label: 'As listed by the bakery', pricePaise: 60000, available: true }]);
  assert.deepEqual(availableCakeVariants({ ...cake, stock: 0 }), []);
  assert.deepEqual(availableCakeVariants({ ...cake, isAvailable: false }), []);
  assert.deepEqual(availableCakeVariants({ stock: 3 }), []);
  assert.equal(availableCakeVariants({ pricePaise: 60000, published: true }).length, 1);
});

test('cake requests recheck seller stock and price on the server', () => {
  const cake = { name: 'Listed cake', price: 600, stock: 2, isAvailable: true };
  const cafe = { openingHours: { sat: { open: '08:00', close: '22:00' } } };
  const request = { cakeId: 'listed', variantId: 'listed-cake', quantity: 2, expectedTotalPaise: 120000, date: '2026-11-28', time: '12:00' };
  const now = businessTimestamp('2026-11-26', '10:00');
  assert.equal(validateCake(request, cake, cafe, now).totalPaise, 120000);
  assert.throws(() => validateCake(request, { ...cake, stock: 1 }, cafe, now), /quantity/);
  assert.throws(() => validateCake(request, { ...cake, price: 650 }, cafe, now), /price/);
  assert.throws(() => validateCake(request, { ...cake, published: false }, cafe, now), /unavailable/);
});

test('seller gallery URL fields become renderable image objects', () => {
  const url = 'https://res.cloudinary.com/demo/image/upload/photo.jpg';
  for (const field of ['imageUrl', 'url', 'image']) {
    assert.deepEqual(publicImage({ title: 'Our space', [field]: url }), { url, alt: 'Our space' });
  }
  assert.equal(publicImage({ imageUrl: 'javascript:alert(1)' }), null);
  assert.deepEqual(publicImage({ image: { publicId: 'gallery/photo', alt: 'Window' } }), { publicId: 'gallery/photo', alt: 'Window' });
});
