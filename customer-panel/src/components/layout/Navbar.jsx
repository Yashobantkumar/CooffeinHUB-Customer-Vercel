import { NavLink } from 'react-router-dom';
export const links = [['/', 'Home'], ['/menu', 'Menu'], ['/cakes', 'Cakes'], ['/bookings', 'Celebrations'], ['/gallery', 'Our space'], ['/contact', 'Visit us']];
export default function Navbar() { return <nav className="desktop-nav" aria-label="Main navigation">{links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>; }
