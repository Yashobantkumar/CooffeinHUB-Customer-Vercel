import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
import Navbar, { links } from './Navbar.jsx';
import NotificationCenter from './NotificationCenter.jsx';

export default function Header() {
  const { cafe } = useCafe();
  const [open, setOpen] = useState(false);
  return <><header className="site-header"><div className="header-inner"><button className="icon-button mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button><Link className="brand" to="/" aria-label={`${cafe?.name || 'CoffeineHub'} home`}><span>{cafe?.name || 'CoffeineHub'}<span className="brand-dot">.</span></span><small>CAFÉ & BAKEHOUSE</small></Link><Navbar /><div className="header-actions"><NotificationCenter /><Link to="/contact" className="visit-icon" aria-label="Plan your visit"><img src="/cafe-logo.png" alt="" className="visit-logo" /></Link></div></div>{open && <nav className="mobile-drawer" aria-label="More pages">{[...links, ['/about', 'Our story'], ['/reviews', 'Customer ratings']].map(([to, label]) => <Link key={to} to={to} onClick={() => setOpen(false)}>{label}</Link>)}</nav>}</header></>;
}

