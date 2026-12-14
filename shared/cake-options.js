export function cakeStock(cake) {
  const value = cake?.stockQuantity ?? cake?.stock ?? cake?.quantity ?? cake?.availableQuantity;
  if (value == null) return null;
  if (value === '') return 0;
  const stock = Number(value);
  return Number.isSafeInteger(stock) && stock >= 0 ? stock : 0;
}

export function validCakeVariant(option) {
  return option && typeof option.id === 'string' && /^[\w-]{1,128}$/.test(option.id)
    && Number.isFinite(option.weightKg) && option.weightKg > 0
    && typeof option.eggless === 'boolean' && typeof option.available === 'boolean'
    && Number.isSafeInteger(option.pricePaise) && option.pricePaise >= 0;
}

export function availableCakeVariants(cake) {
  if (!cake || cake.available === false || cake.isAvailable === false || cakeStock(cake) === 0) return [];
  if (Array.isArray(cake.variants) && cake.variants.length) {
    return cake.variants.filter(option => validCakeVariant(option) && option.available);
  }
  const pricePaise = cake.pricePaise ?? (cake.price != null && cake.price !== '' ? Math.round(Number(cake.price) * 100) : null);
  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0) return [];
  return [{ id: 'listed-cake', label: 'As listed by the bakery', pricePaise, available: true,
    ...(Number.isSafeInteger(cake.weightGrams) && cake.weightGrams > 0 ? { weightGrams: cake.weightGrams } : {}) }];
}
