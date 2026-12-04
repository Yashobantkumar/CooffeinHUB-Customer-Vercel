import { Link } from 'react-router-dom';
import { Heart, Instagram } from 'lucide-react';
import { useCafe } from '../../context/CafeContext.jsx';
export default function Footer() {
  const { cafe } = useCafe();
  return <footer className="site-footer"><div className="footer-signoff"><Heart size={21} strokeWidth={1.25} /><p>Warm bread & slow brewed coffees.</p><span>A LITTLE PAUSE. A LOT OF HEART.</span></div><div className="footer-bottom container"><span>© {new Date().getFullYear()} {cafe?.name || 'CoffeineHub'}</span><nav aria-label="Footer navigation"><Link to="/about">Our story</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/cancellation">Cancellations</Link>{/^https:\/\//.test(cafe?.socials?.instagram || '') && <a href={cafe.socials.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={16} /></a>}</nav></div></footer>;
}

