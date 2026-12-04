import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
export default function PrivacyControls() {
  const measurement = import.meta.env.VITE_GA_MEASUREMENT_ID;
  const { pathname } = useLocation();
  const [consent, setConsent] = useState(() => { try { return localStorage.getItem('caffeinhub-analytics'); } catch { return null; } });
  useEffect(() => {
    if (consent !== 'accepted' || !/^G-[A-Z0-9]+$/.test(measurement || '')) return;
    if (document.getElementById('cafe-analytics')) return;
    const script = document.createElement('script'); script.id = 'cafe-analytics'; script.async = true; script.src = `https://www.googletagmanager.com/gtag/js?id=${measurement}`;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', measurement, { send_page_view: false, allow_google_signals: false }); document.head.appendChild(script);
  }, [consent, measurement]);
  useEffect(() => { if (consent === 'accepted' && typeof window.gtag === 'function') window.gtag('event', 'page_view', { page_path: pathname }); }, [consent, pathname]);
  const choose = choice => { try { localStorage.setItem('caffeinhub-analytics', choice); } catch { /* Consent remains in memory when storage is unavailable. */ } setConsent(choice); if (choice === 'declined' && measurement) window[`ga-disable-${measurement}`] = true; };
  if (!measurement) return null;
  return consent ? <button className="privacy-control" onClick={() => setConsent(null)}>Cookie preferences</button> : <aside className="cookie-banner" aria-label="Analytics preference"><p>May we use optional analytics to understand which pages are helpful? Form details are never sent.</p><button onClick={() => choose('accepted')}>Allow analytics</button><button onClick={() => choose('declined')}>No thanks</button></aside>;
}
