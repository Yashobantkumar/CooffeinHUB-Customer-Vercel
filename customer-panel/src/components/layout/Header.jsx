import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, Search, X, Coffee } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
import Navbar, { links } from './Navbar.jsx';

export default function Header() {
  const { cafe } = useCafe();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  function search(e) { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); setSearchOpen(false); navigate(`/search?q=${encodeURIComponent(q)}`); }
  return <><header className="site-header"><div className="header-inner"><button className="icon-button mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button><Link className="brand" to="/" aria-label={`${cafe?.name || 'CoffeineHub'} home`}><span>{cafe?.name || 'CoffeineHub'}<span className="brand-dot">.</span></span><small>CAFÉ & BAKEHOUSE</small></Link><Navbar /><div className="header-actions"><button className="icon-button" onClick={() => setSearchOpen(!searchOpen)} aria-label="Search the menu" aria-expanded={searchOpen}>{searchOpen ? <X /> : <Search />}</button><Link to="/contact" className="visit-icon" aria-label="Plan your visit"><Coffee size={19} /></Link></div></div>{searchOpen && <form className="header-search container" onSubmit={search}><Search size={19} /><input name="q" aria-label="Search menu and cakes" placeholder="Find your next favourite…" autoFocus required maxLength={100} /><button type="submit" className="text-link">Search</button></form>}{open && <nav className="mobile-drawer" aria-label="More pages">{[...links, ['/about', 'Our story'], ['/reviews', 'Customer ratings']].map(([to, label]) => <Link key={to} to={to} onClick={() => setOpen(false)}>{label}</Link>)}</nav>}</header></>;
}

