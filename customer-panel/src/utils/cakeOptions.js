import { availableCakeVariants } from '../../../shared/cake-options.js';

export { availableCakeVariants };

export function cakeWeightLabel(option) {
  if (Number.isSafeInteger(option?.weightGrams) && option.weightGrams > 0) {
    return option.weightGrams >= 1000 ? `${option.weightGrams / 1000} kg` : `${option.weightGrams} g`;
  }
  return Number.isFinite(option?.weightKg) && option.weightKg > 0 ? `${option.weightKg} kg` : '';
}

export function cakeStartingPrice(cake) {
  const variants = availableCakeVariants(cake);
  const pricePaise = Number.isSafeInteger(cake?.pricePaise)
    ? cake.pricePaise
    : variants.reduce((lowest, option) => Math.min(lowest, option.pricePaise), Infinity);
  const pricedOption = variants.find(option => option.pricePaise === pricePaise);
  return { pricePaise, weight: cakeWeightLabel(pricedOption) || (cake?.itemKind === 'category-cake' ? cakeWeightLabel(cake) : '') };
}

export function cakeOptionLabel(option) {
  if (option.id === 'listed-cake') return [cakeWeightLabel(option), option.label].filter(Boolean).join(' · ');
  const weight = option.weightKg + ' kg';
  const type = option.eggless ? 'Eggless' : 'Contains egg';
  return [weight, type, option.flavour || option.label].filter(Boolean).join(' · ');
}
