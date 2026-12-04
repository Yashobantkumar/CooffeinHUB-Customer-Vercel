import { availableCakeVariants, cakeOptionLabel } from '../utils/cakeOptions.js';
import { Link } from 'react-router-dom';
import { CakeSlice, Clock3, CalendarDays, MapPin } from 'lucide-react';
import { useCafe } from '../context/CafeContext.jsx';
import OptimizedImage from '../components/common/OptimizedImage.jsx';
import Button from '../components/common/Button.jsx';
import PageHeading from '../components/common/PageHeading.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { formatPrice } from '../utils/currency.js';
import SEOHead from '../components/seo/SEOHead.jsx';

export default function CakesPage() {
  const { cakes } = useCafe();
  return <div className="container cakes-page"><SEOHead title="Celebration Cakes" description="Signature cakes, thoughtfully handcrafted for your special day." /><PageHeading eyebrow="HANDMADE & FRESH · 100% NATURAL" title="Cakes for your special days">Please place your cake order at least 24 hours in advance. Every cake is made with care.</PageHeading><section className="cake-intro-strip"><CakeSlice /><div><strong>Thoughtfully made</strong><span>Handcrafted with care, baked fresh for your celebration.</span></div><Clock3 /><div><strong>A little planning</strong><span>Give our bakers a day or two for your special cake.</span></div></section><div className="section-title-row cake-list-heading"><div><div className="eyebrow">BAKEHOUSE SELECTION</div><h2>Signature Creations</h2></div><span>{cakes.length} lovely bakes</span></div>{cakes.length ? <div className="cakes-list">{cakes.map((cake, index) => <article className="cake-card" key={cake.id}><div className="cake-photo"><OptimizedImage image={cake.image} sizes="(max-width: 680px) 100vw, 55vw" /><span className="photo-label">{cake.badge || ['BAKED FRESH', 'MADE WITH LOVE', 'A LITTLE CELEBRATION'][index % 3]}</span></div><div className="cake-card-body"><div className="eyebrow">{cake.flavour || 'FROM OUR BAKEHOUSE'}</div><h3>{cake.name}</h3><p>{cake.description}</p><div className="variant-pills">{availableCakeVariants(cake).map(v => <span key={v.id}>{cakeOptionLabel(v)}</span>)}</div><div className="cake-card-actions"><div><span className="muted">From</span><strong className="price">{formatPrice(cake.pricePaise ?? Math.min(...availableCakeVariants(cake).map(v => v.pricePaise)))}</strong></div><Button to={cake.itemKind === 'category-cake' ? `/menu/${encodeURIComponent(cake.slug || cake.id)}` : `/cakes/${cake.slug || cake.id}/order`} disabled={cake.itemKind === 'category-cake' ? false : cake.available === false || !availableCakeVariants(cake).length}>{cake.itemKind === 'category-cake' ? 'View cake' : 'Order a cake'}</Button></div></div></article>)}</div> : <EmptyState title="The next batch is on its way" /> }<div className="cake-consult"><CalendarDays size={20} /><span>Have a celebration date in mind?</span><Link to="/bookings">Plan your celebration <MapPin size={15} /></Link></div></div>;
}
