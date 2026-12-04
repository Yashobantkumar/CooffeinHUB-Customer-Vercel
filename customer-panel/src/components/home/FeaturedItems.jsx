import { Link } from 'react-router-dom';
import { useCafe } from '../../context/CafeContext.jsx';
import MenuCard from '../menu/MenuCard.jsx';
export default function FeaturedItems() { const { menuItems } = useCafe(); const items = menuItems.filter(item => item.featured).slice(0, 4); if (!items.length) return null; return <section className="section-block"><div className="section-title-row"><div><div className="eyebrow">DAILY RITUALS, LITTLE JOYS</div><h2>Some things just hit the spot.</h2></div><Link className="text-link" to="/menu">Explore the menu <span aria-hidden="true">↗</span></Link></div><div className="featured-grid">{items.map(item => <MenuCard key={item.id} item={item} compact />)}</div></section>; }
