export function isCakeCategory(data, categories = []) {
  const values = [data.categoryId, data.category, data.categoryName]
    .flatMap(value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? [value.id, value.slug, value.name] : [])
    .filter(value => typeof value === 'string').map(value => value.trim()).filter(Boolean);
  const normalized = value => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
  const matched = categories.filter(category => [category.id, category.slug, category.name]
    .some(value => typeof value === 'string' && values.some(candidate => normalized(candidate) === normalized(value))));
  const labels = [...values, ...matched.flatMap(category => [category.name, category.slug])];
  // Some seller catalogs omit category documents or save a display label such as
  // "Celebration Cakes". Keep those cake listings discoverable from the product name.
  if (labels.some(value => /(^|[^a-z])cakes?([^a-z]|$)/i.test(value || ''))) return true;
  if (matched.length || [data.category, data.categoryName].some(value => typeof value === 'string' && value.trim())) return false;
  return /(^|[^a-z])cakes?([^a-z]|$)/i.test(typeof data.name === 'string' ? data.name : '');
}

export function canOrderCategoryCake(cake) {
  return cake?.available !== false && Number.isSafeInteger(cake?.stockQuantity) && cake.stockQuantity > 0;
}
