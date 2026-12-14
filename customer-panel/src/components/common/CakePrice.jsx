import { cakeStartingPrice, cakeWeightLabel } from '../../utils/cakeOptions.js';
import { formatPrice } from '../../utils/currency.js';

export default function CakePrice({ cake, option }) {
  const { pricePaise, weight } = option
    ? { pricePaise: option.pricePaise, weight: cakeWeightLabel(option) || cakeWeightLabel(cake) }
    : cakeStartingPrice(cake);

  if (!Number.isSafeInteger(pricePaise)) return null;

  return <>{formatPrice(pricePaise)}{weight && <small className="cake-price-weight">· {weight}</small>}</>;
}
