import { Link, useLocation } from 'react-router-dom';
import { useCafe } from '../context/CafeContext.jsx';
import { DEFAULT_POLICIES } from '../content/policies.js';
import PageHeading from '../components/common/PageHeading.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SEOHead from '../components/seo/SEOHead.jsx';
const routeKey = { '/privacy': 'privacy', '/terms': 'terms', '/cancellation': 'cancellation' };
export default function PolicyPage() { const { pathname } = useLocation(); const { policies } = useCafe(); const key = routeKey[pathname]; const doc = policies?.[key] || DEFAULT_POLICIES[key]; return <div className="container policy-page"><SEOHead title={doc?.title || 'Our policies'} /><PageHeading eyebrow="THE DETAILS, THOUGHTFULLY" title={doc?.title || 'Our policies'}>Clear details help make every visit a little easier.</PageHeading>{doc?.body ? <article className="policy-copy"><ul className="policy-points">{doc.body.split(/\n\s*\n/).map((paragraph, i) => <li key={i}>{paragraph}</li>)}</ul>{doc.updatedAt && <small>Last updated {doc.updatedAt}</small>}</article> : <EmptyState title="This page is being prepared" /> }<div className="policy-navigation"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms & conditions</Link><Link to="/cancellation">Cancellations</Link></div></div>; }
