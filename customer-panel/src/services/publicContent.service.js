import { cakeStock } from '../../../shared/cake-options.js';
import { isCakeCategory } from '../../../shared/cake-category.js';
import { publicImage } from '../../../shared/public-image.js';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { getFirebaseClient } from '../config/firebase.js';

const publicCollections = new Set(['gallery', 'announcements']);
const publicSettings = new Set(['cafe', 'booking', 'ratingSummary', 'policies']);

const text = (value) => typeof value === 'string' ? value.trim() : '';
const scopedError = (collectionName, onError) => (error) => {
  if (error && typeof error === 'object') error.firebaseCollection = collectionName;
  onError?.(error);
};

export function subscribeSellerCatalog(onData, onError, maximum = 100) {
  const client = getFirebaseClient();
  if (!client) throw new Error('Public subscriptions require a Firebase connection.');
  const cap = Math.min(100, Math.max(1, maximum));
  let productDocs = [];
  let publicMenuDocs = [];
  let categoryDocs = [];
  const emitCatalog = () => {
    const categories = categoryDocs.map(entry => ({ ...entry.data(), id: entry.id, name: text(entry.data().name) })).filter(category => category.name);
    const categoryNames = new Map(categories.map(category => [category.id, category.name]));
    const catalog = { categories: [], menuItems: [], cakes: [] };
    catalog.categories = categories;
    const productIds = new Set(productDocs.flatMap(entry => [entry.id, text(entry.data().itemId)]));
    const publicListings = publicMenuDocs
      .filter(entry => entry.data().source === 'cakes' || !productIds.has(text(entry.data().itemId) || entry.id))
      .map(entry => ({ entry, source: entry.data().source }));
    for (const { entry, source } of [
      ...productDocs.map(entry => ({ entry, source: 'products' })),
      ...publicListings,
    ]) {
      const data = entry.data();
      const name = text(data.name);
      const price = Number(data.price);
      const pricePaise = Number.isSafeInteger(data.pricePaise) ? data.pricePaise : Math.round(price * 100);
      if (!['products', 'cakes'].includes(source) || !name || !Number.isSafeInteger(pricePaise) || pricePaise < 0) continue;
      const id = text(data.itemId) || entry.id;
      const listing = {
        id,
        slug: id,
        itemKind: source === 'cakes' ? 'cake' : 'product',
        name,
        description: text(data.description),
        pricePaise,
        stockQuantity: cakeStock(data),
        available: data.isAvailable !== false && data.available !== false && cakeStock(data) !== 0,
        published: true,
        image: publicImage(data),
        categoryId: text(data.categoryId) || text(data.category),
      };
      listing.categoryName = categoryNames.get(listing.categoryId) || text(data.categoryName) || text(data.category) || listing.categoryId;
      if (source === 'cakes' && Array.isArray(data.variants)) listing.variants = data.variants;
      const categoryCake = source === 'products' && isCakeCategory(data, categories);
      if (categoryCake) listing.itemKind = 'category-cake';
      if (source === 'cakes' || categoryCake) catalog.cakes.push(listing);
      else catalog.menuItems.push(listing);
    }
    onData(catalog);
  };
  const stopProducts = onSnapshot(query(collection(client.db, 'products'), where('isAvailable', '==', true), limit(cap)), (snapshot) => {
    productDocs = snapshot.docs;
    emitCatalog();
  }, scopedError('products', onError));
  const stopMenu = onSnapshot(query(collection(client.db, 'publicMenu'), limit(cap)), (snapshot) => {
    publicMenuDocs = snapshot.docs;
    emitCatalog();
  }, scopedError('publicMenu', onError));
  const stopCategories = onSnapshot(query(collection(client.db, 'categories'), limit(cap)), (snapshot) => {
    categoryDocs = snapshot.docs;
    emitCatalog();
  }, scopedError('categories', onError));
  return () => { stopProducts(); stopMenu(); stopCategories(); };
}

export function subscribePublished(collectionName, onData, onError, maximum = 100) {
  if (!publicCollections.has(collectionName)) throw new Error('Unsupported public collection.');
  const client = getFirebaseClient();
  if (!client) throw new Error('Public subscriptions require a Firebase connection.');
  const contentParts = [collection(client.db, collectionName), where('published', '==', true)];
  contentParts.push(limit(Math.min(100, Math.max(1, maximum))));
  const contentQuery = query(...contentParts);
  return onSnapshot(contentQuery,
    (snapshot) => {
      const items = snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id, image: publicImage(entry.data()) }));
      items.sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0));
      onData(items);
    },
    scopedError(collectionName, onError),
  );
}

export function subscribePublicSetting(settingName, onData, onError) {
  if (!publicSettings.has(settingName)) throw new Error('Unsupported public setting.');
  const client = getFirebaseClient();
  if (!client) throw new Error('Public subscriptions require a Firebase connection.');
  return onSnapshot(doc(client.db, 'settings', settingName), (snapshot) => {
    const value = snapshot.exists() ? snapshot.data() : null;
    onData(value?.published === true ? value : null);
  }, scopedError(`settings/${settingName}`, onError));
}
