import test, { before, after } from 'node:test';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, where, limit, orderBy } from 'firebase/firestore';

const emulator = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [host, port] = emulator.split(':');
let testEnv;

test('seller edits text but uploads must use the image callable', async () => {
  const db = testEnv.authenticatedContext('seller-media', { seller: true }).firestore();
  const ref = doc(db, 'gallery', 'front-window');
  const draft = { published: false, displayOrder: 1 };
  const arbitrary = { url: 'https://example.com/photo.jpg' };
  await assertFails(setDoc(ref, { ...draft, image: arbitrary }));
  await assertSucceeds(setDoc(ref, draft));
  await assertFails(setDoc(ref, { images: [arbitrary] }, { merge: true }));
  await testEnv.withSecurityRulesDisabled(context =>
    setDoc(doc(context.firestore(), 'gallery', 'front-window'), { ...draft, image: { publicId: 'legacy/photo' } }));
  await assertSucceeds(setDoc(ref, { title: 'Window' }, { merge: true }));
  await assertFails(setDoc(ref, { image: arbitrary }, { merge: true }));
});

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-caffeinhub-rules',
    firestore: { host, port: Number(port), rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});

after(async () => testEnv?.cleanup());

test('public visitors read only published content with bounded queries', async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'menuItems', 'published'), { name: 'Published', published: true, displayOrder: 1 });
    await setDoc(doc(db, 'menuItems', 'draft'), { name: 'Draft', published: false, displayOrder: 2 });
  });
  const db = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, 'menuItems', 'published')));
  await assertFails(getDoc(doc(db, 'menuItems', 'draft')));
  await assertSucceeds(getDocs(query(collection(db, 'menuItems'), where('published', '==', true), orderBy('displayOrder'), limit(50))));
  await assertFails(getDocs(query(collection(db, 'menuItems'), where('published', '==', true), orderBy('displayOrder'))));
});

test('published seller announcements can be queried publicly with the published field', async () => {
  await testEnv.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), 'announcements', 'seller-offer'), {
    title: 'Offer', message: 'Today only', published: true,
  }));
  const visitor = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDocs(query(collection(visitor, 'announcements'), where('published', '==', true), limit(100))));
  await assertFails(getDocs(query(collection(visitor, 'announcements'), limit(100))));
  await assertFails(getDocs(collection(visitor, 'announcements')));
});

test('active seller announcement documents are publicly readable and inactive ones are hidden', async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'announcements', 'offer'), {
      active: true, body: '10% off on birthday cake for today', title: 'Offer', type: 'offer', createdAt: new Date(),
    });
    await setDoc(doc(db, 'announcements', 'inactive'), { active: false, body: 'Old offer', title: 'Old', type: 'offer' });
  });
  const visitor = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(visitor, 'announcements', 'offer')));
  await assertFails(getDoc(doc(visitor, 'announcements', 'inactive')));
  await assertSucceeds(getDocs(query(collection(visitor, 'announcements'), where('active', '==', true), limit(100))));
});

test('active gallery photos can be queried publicly while inactive photos stay private', async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'gallery', 'shop-front'), { active: true, imageUrl: 'https://res.cloudinary.com/demo/front.jpg', title: 'Shop front' });
    await setDoc(doc(db, 'gallery', 'private-draft'), { active: false, imageUrl: 'https://res.cloudinary.com/demo/draft.jpg', title: 'Draft' });
  });
  const visitor = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(visitor, 'gallery', 'shop-front')));
  await assertFails(getDoc(doc(visitor, 'gallery', 'private-draft')));
  await assertSucceeds(getDocs(query(collection(visitor, 'gallery'), where('active', '==', true), limit(100))));
  await assertFails(getDocs(query(collection(visitor, 'gallery'), limit(100))));
});

test('customers can read live seller catalogue collections but not seller-only records', async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'categories', 'coffee'), { name: 'Coffee' });
    await setDoc(doc(db, 'products', 'latte'), { name: 'Latte', price: 180, isAvailable: true });
    await setDoc(doc(db, 'products', 'hidden-latte'), { name: 'Hidden latte', price: 180, isAvailable: false });
    await setDoc(doc(db, 'cakes', 'celebration-cake'), { name: 'Celebration cake', price: 1200, isAvailable: true });
  });
  const db = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDocs(query(collection(db, 'categories'), limit(100))));
  await assertSucceeds(getDocs(query(collection(db, 'products'), where('isAvailable', '==', true), limit(100))));
  await assertSucceeds(getDoc(doc(db, 'products', 'latte')));
  await assertFails(getDoc(doc(db, 'products', 'hidden-latte')));
  await assertSucceeds(getDocs(query(collection(db, 'cakes'), where('isAvailable', '==', true), limit(100))));
  await assertFails(getDocs(collection(db, 'products')));
});

test('seller publishes complete public menu listings; public visitors can read but not write them', async () => {
  const seller = testEnv.authenticatedContext('menu-seller', { seller: true }).firestore();
  const listing = doc(seller, 'publicMenu', 'products_latte');
  const data = { source: 'products', itemId: 'latte', name: 'Latte', price: 180, stockQuantity: 12, isAvailable: true };
  await assertFails(setDoc(listing, { ...data, quantity: '12' }));
  await assertFails(setDoc(listing, { ...data, privateSupplierNote: 'secret' }));
  await assertSucceeds(setDoc(listing, data));
  await assertSucceeds(setDoc(listing, { quantity: 8 }, { merge: true }));

  const visitor = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(visitor, 'publicMenu', 'products_latte')));
  await assertSucceeds(getDocs(query(collection(visitor, 'publicMenu'), limit(100))));
  await assertFails(setDoc(doc(visitor, 'publicMenu', 'fake'), data));
});

test('customer records and private collections stay inaccessible to visitors', async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'cakeOrders', 'request'), { status: 'pending', name: 'Private customer' });
    await setDoc(doc(context.firestore(), 'settings', 'owner'), { privateToken: 'not-for-customers' });
  });
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'cakeOrders', 'request')));
  await assertFails(getDocs(collection(db, 'cakeOrders')));
  await assertFails(getDocs(collection(db, 'orders')));
  await assertFails(getDoc(doc(db, 'orders', 'request')));
  await assertFails(setDoc(doc(db, 'orders', 'request'), { status: 'pending' }));
  await assertFails(getDoc(doc(db, 'settings', 'owner')));
  await assertFails(setDoc(doc(db, 'contactMessages', 'public-write'), { name: 'Visitor' }));
});

test('seller claims permit private reads but never direct customer record writes', async () => {
  await testEnv.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'reviews', 'one'), { rating: 5, status: 'pending' });
  });
  const sellerDb = testEnv.authenticatedContext('seller-1', { seller: true }).firestore();
  await assertSucceeds(getDoc(doc(sellerDb, 'reviews', 'one')));
  await assertFails(setDoc(doc(sellerDb, 'reviews', 'two'), { rating: 4, status: 'pending' }));
});
test('cake listing needs seller-saved options before publication', async () => {
  const seller = testEnv.authenticatedContext('cake-seller', { seller: true }).firestore();
  const ref = doc(seller, 'cakes', 'test-listing');
  const draft = { published: false, displayOrder: 1 };
  await assertSucceeds(setDoc(ref, draft));
  await assertFails(setDoc(ref, { published: true }, { merge: true }));
  await assertFails(setDoc(ref, { variants: [{ pricePaise: 100 }] }, { merge: true }));
  await testEnv.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), 'cakes', 'test-listing'),
    { ...draft, variants: [{ id: 'small', weightKg: 1, eggless: true, available: true, pricePaise: 100 }] }));
  await assertSucceeds(setDoc(ref, { published: true }, { merge: true }));
});
