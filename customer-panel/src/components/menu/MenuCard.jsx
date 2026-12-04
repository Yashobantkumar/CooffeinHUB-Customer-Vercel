import { Link } from 'react-router-dom';
import OptimizedImage from '../common/OptimizedImage.jsx';
import { formatPrice } from '../../utils/currency.js';
import { availableCakeVariants } from '../../utils/cakeOptions.js';
export default function MenuCard({ item, compact = false }) {
  const itemId = encodeURIComponent(item.slug || item.id);
  const destination = item.itemKind === 'category-cake'
    ? `/menu/${itemId}`
    : item.itemKind === 'cake'
    ? (availableCakeVariants(item).length ? `/cakes/${itemId}/order` : '/cakes')
    : `/menu/${itemId}`;
  return <Link to={destination} className={`menu-card ${compact ? 'compact' : ''}`}><div className="menu-image-wrap"><OptimizedImage image={item.image} sizes="(max-width: 640px) 48vw, 25vw" />{item.tags?.[0] && <span className="photo-label">{item.tags[0]}</span>}{item.available === false && <span className="unavailable-label">Back soon</span>}</div><div className="menu-card-body"><h3>{item.name}</h3>{!compact && <p>{item.description}</p>}<div className="card-bottom"><span className="price">{Number.isSafeInteger(item.discountedPricePaise) && <del>{formatPrice(item.pricePaise)}</del>}{formatPrice(item.discountedPricePaise ?? item.pricePaise)}</span><span className="item-note">{item.itemKind === 'product' ? 'Available at the café' : item.itemKind === 'category-cake' ? 'View cake details' : 'Order this cake'}</span></div></div></Link>;
}
