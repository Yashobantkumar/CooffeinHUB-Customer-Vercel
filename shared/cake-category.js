export function isCakeCategory(data, categories = []) {
  data = data && typeof data === 'object' ? data : {};
  const values = [data.categoryId, data.category, data.categoryName, data.menuType]
    .flatMap(value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? [value.id, value.slug, value.name] : [])
    .filter(value => typeof value === 'string').map(value => value.trim()).filter(Boolean);
  const normalized = value => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
  const matched = categories.filter(category => [category.id, category.slug, category.name]
    .some(value => typeof value === 'string' && values.some(candidate => normalized(candidate) === normalized(value))));
  const labels = [...values, ...matched.flatMap(category => [category.name, category.slug])];
  // Some seller catalogs omit category documents or save a display label such as
  // "Celebration Cakes". Keep those cake listings discoverable from the product name.
  if (labels.some(value => /(^|[^a-z])cakes?([^a-z]|$)/i.test(value || ''))) return true;
  if (matched.length || [data.category, data.categoryName, data.menuType].some(value => typeof value === 'string' && value.trim())) return false;
  return /(^|[^a-z])cakes?([^a-z]|$)/i.test(typeof data.name === 'string' ? data.name : '');
}

export const MAX_CAKE_ORDER_QUANTITY = 3;

export function maxOrderableCakeQuantity(stock) {
  return Number.isSafeInteger(stock) && stock > 0 ? Math.min(MAX_CAKE_ORDER_QUANTITY, stock) : 0;
}

export function exceedsCakeOrderLimit(item, type, quantity) {
  return (type === 'cake' || isCakeCategory(item)) && quantity > MAX_CAKE_ORDER_QUANTITY;
}

export function canOrderCategoryCake(cake) {
  return cake?.available !== false && Number.isSafeInteger(cake?.stockQuantity) && cake.stockQuantity > 0;
}
