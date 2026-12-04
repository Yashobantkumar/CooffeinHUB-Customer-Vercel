import { getCafeMap } from '../../shared/cafe-map.js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageUrl as deliveryUrl } from '../src/utils/imageOptimizer.js';
import { loadEnv } from 'vite';
import { breadcrumbSchema, cafeSchema, canonicalUrl, jsonForHtml, menuSchema, siteOrigin } from '../src/components/seo/seo-data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const env = { ...loadEnv('production', root, ''), ...process.env };
const origin = siteOrigin(env.VITE_SITE_URL);
const emulator = env.VITE_USE_EMULATORS === 'true';
const configured = Boolean(env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_APP_ID);
const noindex = emulator || !configured || !origin || env.VITE_NOINDEX === 'true' || env.VERCEL_ENV === 'preview';
const collections = ['categories', 'menuItems', 'cakes', 'gallery', 'announcements'];
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const money = value => `₹${(Number(value) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const paragraph = value => value ? `<p>${escape(value)}</p>` : '';
const paragraphs = value => String(value || '').split(/\n\s*\n/).map(paragraph).join('');
const link = (route, label) => `<a href="${escape(route)}">${escape(label)}</a>`;

async function requestJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Public SEO data request failed (${response.status}). Verify published data, Firestore rules and build App Check configuration.`);
  return response.json();
}

async function fetchPublicData() {
  if (!configured) return { cafe: {}, ...Object.fromEntries(collections.map(name => [name, []])) };
  let appCheckToken = env.SEO_APP_CHECK_TOKEN;
  if (!emulator && env.SEO_APP_CHECK_DEBUG_TOKEN) {
    if (!env.VITE_FIREBASE_APP_ID) throw new Error('VITE_FIREBASE_APP_ID is required for build App Check.');
    const app = `projects/${encodeURIComponent(env.VITE_FIREBASE_PROJECT_ID)}/apps/${encodeURIComponent(env.VITE_FIREBASE_APP_ID)}`;
    const result = await requestJson(`https://firebaseappcheck.googleapis.com/v1/${app}:exchangeDebugToken?key=${encodeURIComponent(env.VITE_FIREBASE_API_KEY)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ debugToken: env.SEO_APP_CHECK_DEBUG_TOKEN }),
    });
    appCheckToken = result.token;
  }
  const host = env.VITE_EMULATOR_HOST || '127.0.0.1';
  if (emulator && !['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error('SEO emulator reads require a loopback host.');
  if (emulator && !env.VITE_FIREBASE_PROJECT_ID.startsWith('demo-')) throw new Error('SEO emulator reads require a demo- Firebase project.');
  const project = env.VITE_FIREBASE_PROJECT_ID;
  const endpoint = emulator ? `http://${host}:5002/${project}/asia-south1/getGuestMenu` : `https://asia-south1-${project}.cloudfunctions.net/getGuestMenu`;
  const headers = { 'Content-Type': 'application/json', ...(appCheckToken ? { 'X-Firebase-AppCheck': appCheckToken } : {}) };
  const { result: menu } = await requestJson(endpoint, { method: 'POST', headers, body: JSON.stringify({ data: {} }) });
  const result = { cafe: {}, gallery: [], announcements: [] };
  for (const key of ['menuItems', 'cakes', 'categories']) {
    result[key] = menu[key].map(item => ({ ...item, slug: item.id, published: true }));
  }
  return result;
}

function imageUrl(image) {
  return deliveryUrl(image, { cloudName: env.VITE_CLOUDINARY_CLOUD_NAME, width: 1200 });
}

function itemCard(item, type) {
  if (!slugPattern.test(item.slug || '')) return '';
  const image = imageUrl(item.image);
  const prices = type === 'cakes' && !Number.isInteger(item.pricePaise) ? (item.variants || []).filter(variant => variant.available === true).map(variant => variant.pricePaise) : [item.discountedPricePaise ?? item.pricePaise];
  const price = prices.length ? Math.min(...prices.filter(Number.isInteger)) : null;
  return `<article>${image ? `<img src="${escape(image)}" alt="${escape(item.image?.alt || item.name)}" loading="lazy" width="400" height="300">` : ''}<h2>${link(`/${type}/${item.slug}`, item.name)}</h2>${paragraph(item.description)}${Number.isFinite(price) ? paragraph(`${type === 'cakes' ? 'From ' : ''}${money(price)}`) : ''}${item.available === false ? '<p>Currently unavailable</p>' : ''}</article>`;
}

function details(item, type) {
  let content = paragraph(item.description);
  const image = imageUrl(item.image);
  if (image) content += `<img src="${escape(image)}" alt="${escape(item.image?.alt || item.name)}" width="800" height="600">`;
  if (type === 'cakes' && !item.type) {
    content += `<ul>${(item.variants || []).map(variant => `<li>${escape(variant.label || variant.flavour)} — ${money(variant.pricePaise)}${variant.eggless ? ' · Eggless' : ''}${variant.available === true ? '' : ' · Currently unavailable'}</li>`).join('')}</ul>`;
    if (item.preparationHours) content += paragraph(`Please allow at least ${item.preparationHours} hours for preparation.`);
    content += link(`/cakes/${item.slug}/order`, 'Request this cake');
  } else if (Number.isInteger(item.pricePaise)) content += paragraph(money(item.discountedPricePaise ?? item.pricePaise));
  return content;
}

export async function generate() {
  const template = await readFile(path.join(dist, 'index.html'), 'utf8');
  if (!/<div\s+id=["']root["'][^>]*>\s*<\/div>/.test(template)) throw new Error('Expected an empty #root in the Vite build. Run Vite before prerendering.');
  const data = await fetchPublicData();
  for (const collection of collections) data[collection] = (data[collection] || []).filter(item => item.published === true);
  const cafe = data.cafe || {};
  const brand = cafe.name || 'CaffeinHub';
  const location = cafe.locality ? ` in ${cafe.locality}` : '';
  const menu = data.menuItems;
  const cakes = data.cakes;
  const pages = [];
  const add = (route, title, description, content, extra = {}) => pages.push({ route, title, description, content, ...extra });
  const cafeContent = paragraph(cafe.description || cafe.tagline) + (cafe.address ? `<address>${escape(cafe.address)}</address>` : '');
  add('/', `Coffee, fresh bakes & warm moments${location}`, cafe.description || `Discover the ${brand} menu, signature cakes and celebration requests.`, `${cafeContent}<h2>Explore our menu</h2>${menu.slice(0, 4).map(item => itemCard(item, 'menu')).join('')}<h2>Signature cakes</h2>${cakes.slice(0, 3).map(item => itemCard(item, 'cakes')).join('')}${link('/bookings', 'Plan a celebration')}`);
  add('/checkout', 'Your cart', 'Review and submit your order request.', '', { noindex: true });
  add('/menu', `Our menu${location}`, `Explore the published coffee, tea, food and fresh bakes at ${brand}.`, `<div>${menu.map(item => itemCard(item, 'menu')).join('') || '<p>The menu will appear here when published by the café.</p>'}</div>`, { schema: noindex ? null : menuSchema(menu, origin, `${brand} menu`) });
  add('/cakes', `Signature cakes${location}`, `Explore ${brand} signature cakes, available variants and cake requests.`, cakes.map(item => itemCard(item, 'cakes')).join('') || '<p>Our cake collection will appear here when published.</p>');
  for (const category of data.categories) {
    if (!slugPattern.test(category.slug || '')) continue;
    const categoryItems = menu.filter(item => item.categoryId === category.id || item.categorySlug === category.slug);
    add(`/menu/category/${category.slug}`, category.name, category.description || `${category.name} on the ${brand} menu.`, paragraph(category.description) + categoryItems.map(item => itemCard(item, 'menu')).join(''));
  }
  for (const [type, items] of [['menu', menu], ['cakes', cakes]]) for (const item of items) {
    if (!slugPattern.test(item.slug || '')) continue;
    add(`/${type}/${item.slug}`, item.name, item.description || `Explore ${item.name} at ${brand}.`, details(item, type), { image: imageUrl(item.image), breadcrumbs: [{ label: 'Home', to: '/' }, { label: type === 'cakes' ? 'Cakes' : 'Menu', to: `/${type}` }, { label: item.name, to: `/${type}/${item.slug}` }] });
    if (type === 'cakes') add(`/cakes/${item.slug}/order`, `Request ${item.name}`, `Send a cake request to ${brand}.`, '<p>Select an available variant and share your preferred date. All requests are pending until the café accepts them.</p>', { noindex: true });
  }
  for (const [route, title, description] of [
    ['/bookings', 'Birthday & party bookings', 'Plan a celebration with us. Send a request and our team will check availability.'],
    ['/bookings/birthday', 'Birthday celebrations', 'Send a birthday celebration request. A request is not a confirmed reservation.'],
    ['/bookings/party', 'Party bookings', 'Tell us about your occasion and preferred date. The café will confirm availability by email.'],
    ['/gallery', 'A look around', 'Explore our café gallery and fresh bakes.'],
    ['/reviews', 'Featured customer ratings', 'Read our selected customer rating summary and share your experience.'],
    ['/about', `Our story`, cafe.story || cafe.description || `Learn more about ${brand}.`],
  ]) add(route, title, description, paragraph(description), { noindex: /^\/bookings\//.test(route) });
  const galleryPage = pages.find(page => page.route === '/gallery');
  galleryPage.content += data.gallery.map(item => {
    const image = item.image || item;
    const url = imageUrl(image);
    return url ? `<figure><img src="${escape(url)}" alt="${escape(image.alt || item.title || 'Café gallery')}" width="800" height="600" loading="lazy">${item.caption ? `<figcaption>${escape(item.caption)}</figcaption>` : ''}</figure>` : '';
  }).join('');
  const rating = data.ratingSummary;
  if (rating?.published === true && Number.isFinite(rating.average) && rating.count > 0) pages.find(page => page.route === '/reviews').content += paragraph(`Selected customer rating: ${rating.average} out of 5, from ${rating.count} featured ratings. This selection does not represent every submitted review.`);
  const hours = Object.entries(cafe.openingHours || {}).map(([day, value]) => `<li>${escape(day)}: ${value.closed ? 'Closed' : `${escape(value.open)}–${escape(value.close)}`}</li>`).join('');
  add('/contact', `Visit & contact us${location}`, `Find ${brand} contact details, opening hours and directions.`, `${cafeContent}${cafe.phone ? `<p><a href="tel:${escape(cafe.phone.replace(/[^+\d]/g, ''))}">${escape(cafe.phone)}</a></p>` : ''}${cafe.email ? `<p><a href="mailto:${escape(cafe.email)}">${escape(cafe.email)}</a></p>` : ''}${link(getCafeMap(cafe).directions, 'Get directions')}${hours ? `<h2>Opening hours</h2><p>Times are in Asia/Kolkata. Special dates and temporary closures may apply.</p><ul>${hours}</ul>` : ''}`);
  for (const [route, key, title] of [['/privacy', 'privacy', 'Privacy policy'], ['/terms', 'terms', 'Terms & conditions'], ['/cancellation', 'cancellation', 'Cancellation policy']]) {
    const policy = data.policies?.[key];
    add(route, policy?.title || title, `${title} for ${brand}.`, paragraphs(policy?.body) || '<p>The café has not published this policy yet. Please contact the team before submitting personal information.</p>', { noindex: !policy?.body });
  }
  for (const [route, title] of [['/cake-order/summary', 'Review your cake request'], ['/cake-order/success', 'Cake request received'], ['/booking/summary', 'Review your booking request'], ['/booking/success', 'Booking request received'], ['/reviews/write', 'Share your experience'], ['/reviews/success', 'Thank you for your feedback'], ['/search', 'Search the café']]) add(route, title, `${title} at ${brand}.`, '<p>Continue in the interactive website. Requests remain pending until the café confirms them.</p>', { noindex: true });
  for (const [route, title] of [['/_fallback/cake-order', 'Request a signature cake'], ['/_fallback/category', 'Explore our menu'], ['/_fallback/menu-item', 'Menu item'], ['/_fallback/cake', 'Signature cake']]) add(route, title, `Explore ${brand}.`, paragraph('Loading the latest published café content…'), { noindex: true, fallback: true });
  add('/404', 'Page not found', 'This page could not be found.', `<p>The page may have moved or is no longer available.</p>${link('/', 'Return home')}`, { noindex: true });
  const unique = new Set();
  for (const page of pages) {
    if (unique.has(page.route)) throw new Error(`Duplicate SEO route: ${page.route}. Fix published slugs before building.`);
    unique.add(page.route);
    const title = `${page.title} | ${brand}`;
    const canonical = page.fallback || page.route === '/404' ? '' : canonicalUrl(origin, page.route);
    const hidden = noindex || page.noindex;
    const ogImage = page.image || imageUrl(cafe.heroImage);
    const schemas = hidden ? [] : [cafeSchema(cafe, origin), page.schema, breadcrumbSchema(page.breadcrumbs, origin)].filter(Boolean);
    const head = `<title>${escape(title)}</title><meta name="description" content="${escape(page.description)}"><meta name="robots" content="${hidden ? 'noindex, nofollow' : 'index, follow'}">${canonical ? `<link rel="canonical" href="${escape(canonical)}">` : ''}<meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:site_name" content="${escape(brand)}">${canonical ? `<meta property="og:url" content="${escape(canonical)}">` : ''}${ogImage ? `<meta property="og:image" content="${escape(ogImage)}">` : ''}<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}">${env.VITE_GOOGLE_SITE_VERIFICATION ? `<meta name="google-site-verification" content="${escape(env.VITE_GOOGLE_SITE_VERIFICATION)}">` : ''}${schemas.map(schema => `<script type="application/ld+json" data-prerender-schema>${jsonForHtml(schema)}</script>`).join('')}`;
    const content = `<div id="root"><div class="prerender-page"><header>${link('/', brand)}<nav aria-label="Main navigation">${[['/menu', 'Menu'], ['/cakes', 'Cakes'], ['/bookings', 'Bookings'], ['/gallery', 'Gallery'], ['/contact', 'Contact']].map(([route, label]) => link(route, label)).join(' ')}</nav></header><main><h1>${escape(page.title)}</h1>${page.content}</main><footer>${link('/privacy', 'Privacy')} ${link('/terms', 'Terms')} ${link('/cancellation', 'Cancellation')}</footer></div></div>`;
    const html = template
      .replace(/<title>[\s\S]*?<\/title>/gi, '')
      .replace(/<meta\s+[^>]*(?:name=["'](?:description|robots|twitter:card|google-site-verification)["']|property=["']og:[^"']+["'])[^>]*>/gi, '')
      .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi, '')
      .replace('</head>', `${head}</head>`)
      .replace(/<div\s+id=["']root["'][^>]*>\s*<\/div>/, content);
    const file = page.route === '/' ? path.join(dist, 'index.html') : path.join(dist, `${page.route.slice(1)}.html`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  const indexed = pages.filter(page => !noindex && !page.noindex);
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexed.map(page => `<url><loc>${escape(canonicalUrl(origin, page.route))}</loc></url>`).join('')}</urlset>\n`;
  const robots = noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /search\nDisallow: /cake-order/\nDisallow: /booking/\nDisallow: /reviews/write\nDisallow: /reviews/success\nDisallow: /_fallback/\nDisallow: /cakes/*/order\nSitemap: ${origin}/sitemap.xml\n`;
  await Promise.all([writeFile(path.join(dist, 'sitemap.xml'), sitemap), writeFile(path.join(dist, 'robots.txt'), robots), writeFile(path.join(dist, 'seo-report.json'), JSON.stringify({ generatedAt: new Date().toISOString(), source: emulator ? 'emulator' : configured ? 'guest-menu-callable' : 'unconfigured', noindex, routeCount: pages.length, indexedRoutes: indexed.map(page => page.route) }, null, 2))]);
  console.log(`Prerendered ${pages.length} HTML routes; ${indexed.length} indexable routes (${noindex ? 'noindex preview' : 'published content'}).`);
}

generate().catch(error => { console.error(error.message); process.exitCode = 1; });
