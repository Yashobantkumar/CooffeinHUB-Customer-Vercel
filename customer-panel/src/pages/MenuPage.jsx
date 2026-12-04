import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Search, SlidersHorizontal, CakeSlice, X } from 'lucide-react';
import { useCafe } from '../context/CafeContext.jsx';
import PageHeading from '../components/common/PageHeading.jsx';
import MenuCard from '../components/menu/MenuCard.jsx';
import AnnouncementBar from '../components/home/AnnouncementBar.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
import Button from '../components/common/Button.jsx';

export default function MenuPage() {
  const { categories, menuItems, cakes } = useCafe();
  const catalogue = useMemo(() => [...menuItems, ...cakes], [menuItems, cakes]);
  const { slug } = useParams();
  const selectedCategory = slug && categories.find(c => c.slug === slug || c.id === slug);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const active = selectedCategory?.id || category;
  const items = useMemo(() => catalogue.filter(item => (active === 'all' || item.categoryId === active) && (!availableOnly || item.available !== false) && (maxPrice === 'all' || (item.discountedPricePaise ?? item.pricePaise) <= Number(maxPrice)) && `${item.name} ${item.description} ${(item.dietary || []).join(' ')}`.toLowerCase().includes(query.toLowerCase())), [catalogue, active, availableOnly, maxPrice, query]);
  return <div className="container menu-page"><SEOHead title={selectedCategory?.name || 'Our Menu'} description="Simple, fresh food and warm drinks made every day. Explore the latest café menu." /><PageHeading eyebrow="FRESH FROM THE HEARTH" title={selectedCategory?.name || 'Our Menu'}>{selectedCategory?.description || 'Simple, fresh food and warm drinks made every day.'}</PageHeading><AnnouncementBar /><div className="menu-toolbar"><nav className="filter-tabs" aria-label="Menu categories">{slug ? <Link className="filter-tab" to="/menu">All items</Link> : <button aria-pressed={active === 'all'} className={`filter-tab ${active === 'all' ? 'selected' : ''}`} onClick={() => setCategory('all')}>All items</button>}{categories.map(c => slug ? <Link key={c.id} to={`/menu/category/${c.slug || c.id}`} className={`filter-tab ${active === c.id ? 'selected' : ''}`}>{c.name}</Link> : <button key={c.id} aria-pressed={active === c.id} className={`filter-tab ${active === c.id ? 'selected' : ''}`} onClick={() => setCategory(c.id)}>{c.name}</button>)}</nav><div className="menu-search"><Search size={17} /><input type="search" placeholder="Find a favourite…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search menu" /><button className={`icon-button ${filtersOpen ? 'active' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-label="Show price and availability filters" aria-expanded={filtersOpen}><SlidersHorizontal size={18} /></button></div></div>{filtersOpen && <div className="expanded-filters"><label><input type="checkbox" checked={availableOnly} onChange={e => setAvailableOnly(e.target.checked)} /> Available today</label><label>Price <select aria-label="Maximum price" value={maxPrice} onChange={e => setMaxPrice(e.target.value)}><option value="all">All prices</option><option value="20000">Under ₹200</option><option value="30000">Under ₹300</option><option value="50000">Under ₹500</option></select></label><button className="text-link" onClick={() => { setAvailableOnly(false); setMaxPrice('all'); setQuery(''); }}>Reset <X size={14} /></button></div>}<p className="results-caption" aria-live="polite">{items.length} items available at the café</p>{items.length ? <div className="menu-grid">{items.map(item => <MenuCard key={item.id} item={item} />)}</div> : <EmptyState title="No matches just yet">Try another search or adjust your filters.</EmptyState>}<section className="menu-cake-callout"><CakeSlice size={33} strokeWidth={1.2} /><div><h2>Need a whole cake for a celebration?</h2><p>Explore our signature creations, baked for your special day.</p></div><Button variant="cream" to="/cakes">View celebration cakes</Button></section><p className="menu-footnote">Made fresh, in small batches. Please let our team know about any allergies when you visit.</p></div>;
}
