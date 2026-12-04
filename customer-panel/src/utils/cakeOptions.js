export { availableCakeVariants } from '../../../shared/cake-options.js';

export function cakeOptionLabel(option) {
  if (option.id === 'listed-cake') return option.label;
  const weight = option.weightKg + ' kg';
  const type = option.eggless ? 'Eggless' : 'Contains egg';
  return [weight, type, option.flavour || option.label].filter(Boolean).join(' · ');
}
