import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCafe } from '../../context/CafeContext';
import { canonicalUrl, PRIVATE_ROUTES, safeUrl, siteOrigin } from './seo-data';

function setMeta(selector, attributes, value) {
  let element = document.head.querySelector(selector);
  if (!value) { element?.remove(); return; }
  if (!element) {
    element = document.createElement('meta');
    Object.entries(attributes).forEach(([key, content]) => element.setAttribute(key, content));
    document.head.append(element);
  }
  element.setAttribute('content', value);
}

export default function SEOHead({ title, description, image, noindex = false }) {
  const { pathname } = useLocation();
  const { cafe } = useCafe();
  const brand = cafe?.name || 'CaffeinHub';
  const origin = siteOrigin(import.meta.env.VITE_SITE_URL);
  const pageTitle = title ? `${title} | ${brand}` : brand;
  const pageDescription = description || cafe?.description || cafe?.tagline || 'Explore the CaffeinHub menu, signature cakes and celebration requests.';
  const canonical = canonicalUrl(origin, pathname);
  const hidden = noindex || !origin || PRIVATE_ROUTES.test(pathname) || import.meta.env.VITE_NOINDEX === 'true';

  useEffect(() => {
    document.title = pageTitle;
    setMeta('meta[name="description"]', { name: 'description' }, pageDescription);
    setMeta('meta[name="robots"]', { name: 'robots' }, hidden ? 'noindex, nofollow' : 'index, follow');
    setMeta('meta[property="og:title"]', { property: 'og:title' }, pageTitle);
    setMeta('meta[property="og:description"]', { property: 'og:description' }, pageDescription);
    setMeta('meta[property="og:type"]', { property: 'og:type' }, 'website');
    setMeta('meta[property="og:url"]', { property: 'og:url' }, canonical);
    setMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, brand);
    setMeta('meta[property="og:image"]', { property: 'og:image' }, safeUrl(image));
    setMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, image ? 'summary_large_image' : 'summary');
    setMeta('meta[name="google-site-verification"]', { name: 'google-site-verification' }, import.meta.env.VITE_GOOGLE_SITE_VERIFICATION);
    let link = document.head.querySelector('link[rel="canonical"]');
    if (canonical) {
      if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link); }
      link.href = canonical;
    } else link?.remove();
  }, [pageTitle, pageDescription, image, hidden, canonical, brand]);
  return null;
}
