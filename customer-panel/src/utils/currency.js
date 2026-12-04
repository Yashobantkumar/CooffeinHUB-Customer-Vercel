const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatPrice(paise) {
  return Number.isSafeInteger(paise) && paise >= 0 ? inr.format(paise / 100) : 'Price unavailable';
}

export const formatCurrency = formatPrice;

export function calculateTotal(pricePaise, quantity) {
  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return null;
  const total = pricePaise * quantity;
  return Number.isSafeInteger(total) ? total : null;
}
