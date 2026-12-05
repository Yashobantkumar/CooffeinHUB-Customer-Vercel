import { configurationError } from '../../config/environment.js';
import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect } from 'react';
import { useCafe } from '../../context/CafeContext.jsx';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import MobileNavigation from './MobileNavigation.jsx';
import Skeleton from '../common/Skeleton.jsx';
import EmptyState from '../common/EmptyState.jsx';
import Button from '../common/Button.jsx';
import AnalyticsConsent from './PrivacyControls.jsx';
import AnnouncementBar from '../home/AnnouncementBar.jsx';

export default function PageLayout() {
  const { loading, error, retry } = useCafe();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <><a className="skip-link" href="#main">Skip to content</a><Header /><div className="container announcement-container"><AnnouncementBar /></div><main id="main" tabIndex={-1}>{loading ? <Skeleton /> : error ? <div className="container"><EmptyState title="We could not load the live menu" action={!configurationError && <Button onClick={retry}>Try again</Button>}>{error.message || error || 'We couldn’t load the latest café information. Please try again shortly.'}</EmptyState></div> : <Suspense fallback={<Skeleton />}><Outlet /></Suspense>}</main><Footer /><MobileNavigation /><AnalyticsConsent /></>;
}
