export function isCakeCategory(data, categories = []) {
  const values = [data.categoryId, data.category, data.categoryName].filter(value => typeof value === 'string').map(value => value.trim());
  const matched = categories.filter(category => [category.id, category.slug, category.name].some(value => typeof value === 'string' && values.includes(value.trim())));
  return [...values, ...matched.map(category => category.name)].some(value => /^(cake|cakes)$/i.test(value?.trim() || ''));
}

export function canOrderCategoryCake(cake) {
  return cake?.available !== false && Number.isSafeInteger(cake?.stockQuantity) && cake.stockQuantity > 0;
}
