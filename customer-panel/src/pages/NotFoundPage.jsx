import { Coffee, Home, Search } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
export default function NotFoundPage() { return <section className="container not-found"><SEOHead title="Page not found" noindex /><Coffee size={38} strokeWidth={1.2} /><div className="eyebrow">A LITTLE DETOUR</div><h1>This page wandered off for a coffee.</h1><p>The link may be old or the page may have moved.</p><div className="success-actions"><Button to="/"><Home size={16} />Back to the café</Button><Button to="/menu" variant="outline"><Search size={16} />Browse the menu</Button></div></section>; }
