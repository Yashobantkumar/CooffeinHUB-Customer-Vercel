import { getCafeMap } from '../../../../shared/cafe-map.js';
/** Shared by the browser and the build-time public-content renderer. */
export const PRIVATE_ROUTES = /(?:^\/checkout$|^\/search$|\/order$|^\/cake-order(?:\/|$)|^\/booking(?:\/|$)|^\/bookings\/(?:birthday|party)$|^\/reviews\/(?:write|success)$)/;

export function siteOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : '';
  } catch { return ''; }
}

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
  } catch { return undefined; }
}

export function canonicalUrl(origin, path = '/') {
  const safeOrigin = siteOrigin(origin);
  if (!safeOrigin) return '';
  return `${safeOrigin}${path === '/' ? '/' : `/${path.replace(/^\/+|\/+$/g, '')}`}`;
}

export function jsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function cafeSchema(cafe, origin, { isDemo = false } = {}) {
  if (isDemo || !cafe?.name || !siteOrigin(origin)) return null;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CafeOrCoffeeShop',
    '@id': `${siteOrigin(origin)}/#cafe`,
    name: cafe.name,
    url: `${siteOrigin(origin)}/`,
  };
  const description = cafe.description || cafe.tagline;
  if (description) schema.description = description;
  if (cafe.phone) schema.telephone = cafe.phone;
  if (cafe.email) schema.email = cafe.email;
  schema.hasMap = getCafeMap(cafe).directions;
  const address = cafe.address;
  if (typeof address === 'string' && address.trim()) schema.address = address;
  else if (address && typeof address === 'object') {
    const fields = ['streetAddress', 'addressLocality', 'addressRegion', 'postalCode', 'addressCountry'];
    const postal = Object.fromEntries(fields.filter(key => typeof address[key] === 'string' && address[key]).map(key => [key, address[key]]));
    if (Object.keys(postal).length) schema.address = { '@type': 'PostalAddress', ...postal };
  }
  const social = Array.isArray(cafe.socialLinks) ? cafe.socialLinks.map(item => typeof item === 'string' ? item : item.url) : Object.values(cafe.socialLinks || cafe.socials || {});
  const sameAs = social.map(safeUrl).filter(Boolean);
  if (sameAs.length) schema.sameAs = sameAs;
  // Selected customer ratings are intentionally never used as aggregateRating.
  return schema;
}

export function menuSchema(items, origin, name = 'Menu') {
  if (!siteOrigin(origin) || !items.length) return null;
  return {
    '@context': 'https://schema.org', '@type': 'Menu', name,
    url: canonicalUrl(origin, '/menu'),
    hasMenuItem: items.filter(item => item.published === true).map(item => ({
      '@type': 'MenuItem', name: item.name,
      ...(item.description ? { description: item.description } : {}),
      ...(item.slug ? { url: canonicalUrl(origin, `/menu/${item.slug}`) } : {}),
      ...(Number.isInteger(item.pricePaise) && item.pricePaise >= 0 ? { offers: {
        '@type': 'Offer', priceCurrency: 'INR', price: ((Number.isInteger(item.discountedPricePaise) && item.discountedPricePaise >= 0 ? item.discountedPricePaise : item.pricePaise) / 100).toFixed(2),
        availability: item.available === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      } } : {}),
    })),
  };
}

export function breadcrumbSchema(items, origin) {
  if (!siteOrigin(origin) || !items?.length) return null;
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem', position: index + 1, name: item.label,
      ...(item.to ? { item: canonicalUrl(origin, item.to) } : {}),
    })),
  };
}
