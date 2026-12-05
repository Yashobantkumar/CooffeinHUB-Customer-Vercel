import test from 'node:test';
import assert from 'node:assert/strict';
import { isCakeCategory, canOrderCategoryCake } from '../../shared/cake-category.js';

test('cake classification resolves seller category IDs and direct names', () => {
  const categories = [{ id: 'category-123', name: 'Cakes' }];
  assert.equal(isCakeCategory({ category: 'category-123' }, categories), true);
  assert.equal(isCakeCategory({ categoryId: 'category-123', category: 'category-123' }, categories), true);
  assert.equal(isCakeCategory({ category: ' Cake ' }), true);
  assert.equal(isCakeCategory({ category: 'Coffee', name: 'Cake latte' }), false);
  assert.equal(isCakeCategory({ categoryName: 'Coffee', name: 'Birthday Cake' }), false);
  assert.equal(isCakeCategory({ name: 'Birthday Cake' }), true);
  assert.equal(isCakeCategory({ name: 'Bun Maska Cake' }), true);
});

test('cake ordering requires explicit positive stock and availability', () => {
  for (const stockQuantity of [undefined, null, 0, -1, 1.5]) assert.equal(canOrderCategoryCake({ stockQuantity }), false);
  assert.equal(canOrderCategoryCake({ stockQuantity: 2 }), true);
  assert.equal(canOrderCategoryCake({ stockQuantity: 2, available: false }), false);
});
