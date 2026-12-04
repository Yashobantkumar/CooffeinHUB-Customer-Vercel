import { NavLink } from 'react-router-dom';
import { House, UtensilsCrossed, CakeSlice, CalendarDays, MapPin } from 'lucide-react';
const items = [['/', 'Home', House], ['/menu', 'Menu', UtensilsCrossed], ['/cakes', 'Cakes', CakeSlice], ['/bookings', 'Bookings', CalendarDays], ['/contact', 'Contact', MapPin]];
export default function MobileNavigation() { return <nav className="mobile-navigation" aria-label="Mobile navigation">{items.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={20} strokeWidth={1.65} /><span>{label}</span></NavLink>)}</nav>; }
