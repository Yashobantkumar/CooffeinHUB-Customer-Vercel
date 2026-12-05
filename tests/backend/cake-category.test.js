import test from 'node:test';
import assert from 'node:assert/strict';
import { isCakeCategory, canOrderCategoryCake, exceedsCakeOrderLimit, maxOrderableCakeQuantity } from '../../shared/cake-category.js';

test('cake classification resolves seller category IDs and direct names', () => {
  const categories = [{ id: 'category-123', name: 'Cakes' }];
  assert.equal(isCakeCategory({ category: 'category-123' }, categories), true);
  assert.equal(isCakeCategory({ categoryId: 'category-123', category: 'category-123' }, categories), true);
  assert.equal(isCakeCategory({ category: ' Cake ' }), true);
  assert.equal(isCakeCategory({ category: 'Coffee', name: 'Cake latte' }), false);
  assert.equal(isCakeCategory({ categoryName: 'Coffee', name: 'Birthday Cake' }), false);
  assert.equal(isCakeCategory({ name: 'Birthday Cake' }), true);
  assert.equal(isCakeCategory({ name: 'Bun Maska Cake' }), true);
  assert.equal(isCakeCategory({ menuType: 'Cake', name: 'Black Forest' }), true);
});

test('caps a cake item at three per request, while leaving non-cake lines alone', () => {
  assert.equal(exceedsCakeOrderLimit({ menuType: 'Cake' }, 'product', 4), true);
  assert.equal(exceedsCakeOrderLimit({ menuType: 'Cake' }, 'product', 3), false);
  assert.equal(exceedsCakeOrderLimit({}, 'cake', 4), true);
  assert.equal(exceedsCakeOrderLimit({ menuType: 'Drink' }, 'product', 20), false);
});

test('quantity control cap is the lesser of three and published stock', () => {
  assert.equal(maxOrderableCakeQuantity(10), 3);
  assert.equal(maxOrderableCakeQuantity(2), 2);
  assert.equal(maxOrderableCakeQuantity(1), 1);
  assert.equal(maxOrderableCakeQuantity(0), 0);
});

test('cake ordering requires explicit positive stock and availability', () => {
  for (const stockQuantity of [undefined, null, 0, -1, 1.5]) assert.equal(canOrderCategoryCake({ stockQuantity }), false);
  assert.equal(canOrderCategoryCake({ stockQuantity: 2 }), true);
  assert.equal(canOrderCategoryCake({ stockQuantity: 2, available: false }), false);
});
