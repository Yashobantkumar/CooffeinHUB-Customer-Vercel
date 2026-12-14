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
  let listingDocs = [];
  let categoryDocs = [];
  let productWeights = new Map();
  const emitCatalog = () => {
    const categories = categoryDocs.map(entry => ({ ...entry.data(), id: entry.id, name: text(entry.data().name) })).filter(category => category.name);
    const categoryNames = new Map(categories.map(category => [category.id, category.name]));
    const catalog = { categories: [], menuItems: [], cakes: [] };
    catalog.categories = categories;
    for (const entry of listingDocs) {
      const data = entry.data();
      const source = data.source;
      const name = text(data.name);
      const price = Number(data.price);
      const pricePaise = Number.isSafeInteger(data.pricePaise) ? data.pricePaise : Math.round(price * 100);
      if (!['products', 'cakes'].includes(source) || !name || !Number.isSafeInteger(pricePaise) || pricePaise < 0) continue;
      const id = text(data.itemId) || entry.id;
      const quantity = cakeStock(data);
      if (!id || quantity === null) continue;
      const listing = {
        id,
        slug: id,
        itemKind: source === 'cakes' ? 'cake' : 'product',
        name,
        description: text(data.description),
        pricePaise,
        stockQuantity: quantity,
        quantity,
        available: data.isAvailable !== false && data.available !== false && quantity !== 0,
        published: true,
        image: publicImage(data),
        categoryId: text(data.categoryId) || text(data.category),
      };
      listing.categoryName = categoryNames.get(listing.categoryId) || text(data.categoryName) || text(data.category) || listing.categoryId;
      if (source === 'cakes' && Array.isArray(data.variants)) listing.variants = data.variants;
      const categoryCake = source === 'products' && isCakeCategory(data, categories);
      if (categoryCake) {
        listing.itemKind = 'category-cake';
        const weightGrams = Number(productWeights.get(id));
        if (Number.isSafeInteger(weightGrams) && weightGrams > 0) listing.weightGrams = weightGrams;
      }
      if (source === 'cakes' || categoryCake) catalog.cakes.push(listing);
      else catalog.menuItems.push(listing);
    }
    onData(catalog);
  };
  const stopListings = onSnapshot(query(collection(client.db, 'publicMenu'), limit(cap)), (snapshot) => {
    listingDocs = snapshot.docs;
    emitCatalog();
  }, scopedError('publicMenu', onError));
  const stopCategories = onSnapshot(query(collection(client.db, 'categories'), limit(cap)), (snapshot) => {
    categoryDocs = snapshot.docs;
    emitCatalog();
  }, scopedError('categories', onError));
  // Available seller products are already publicly readable. Retain only their
  // cake weights and join by the stable itemId in the public menu projection.
  const stopProductWeights = onSnapshot(query(collection(client.db, 'products'), where('isAvailable', '==', true), limit(cap)), (snapshot) => {
    productWeights = new Map(snapshot.docs.map(entry => [entry.id, entry.data().weightGrams]));
    emitCatalog();
  }, (weightError) => {
    console.warn('Could not load public cake weights from Firestore.', weightError);
  });
  return () => { stopListings(); stopCategories(); stopProductWeights(); };
}

export function subscribePublished(collectionName, onData, onError, maximum = 100) {
  if (!publicCollections.has(collectionName)) throw new Error('Unsupported public collection.');
  const client = getFirebaseClient();
  if (!client) throw new Error('Public subscriptions require a Firebase connection.');
  const cap = Math.min(100, Math.max(1, maximum));
  // Firestore rules are not filters: each public query must constrain the
  // same publication field used by its security rule. Seller schemas vary.
  const states = ['active', 'published'];
  const documentsByState = new Map(states.map((field) => [field, new Map()]));
  const stops = states.map((field) => onSnapshot(
    query(collection(client.db, collectionName), where(field, '==', true), limit(cap)),
    (snapshot) => {
      const documents = documentsByState.get(field);
      documents.clear();
      snapshot.docs.forEach((entry) => documents.set(entry.id, { ...entry.data(), id: entry.id, image: publicImage(entry.data()) }));
      const merged = new Map(states.flatMap((state) => [...documentsByState.get(state)]));
      const items = [...merged.values()].filter((item) => item.active === true || item.published === true);
      items.sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0));
      onData(items);
    },
    scopedError(collectionName, onError),
  ));
  return () => stops.forEach((stop) => stop());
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
