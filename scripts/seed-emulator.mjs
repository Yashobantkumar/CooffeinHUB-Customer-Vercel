import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { demoData } from '../shared/demo-data.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const project = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT || 'demo-caffeinhub';
if (!host || !/^demo-[a-z0-9-]+$/.test(project)) {
  throw new Error('Safety stop: start the Firestore emulator and use a demo-* project before seeding. No live project can be modified.');
}
if (!getApps().length) initializeApp({ projectId: project });
const db = getFirestore();
const batch = db.batch();
for (const collection of ['categories', 'menuItems', 'cakes', 'gallery', 'announcements']) {
  for (const item of demoData[collection]) {
    const data = { ...item, published: true };
    if (collection === 'menuItems' || collection === 'cakes') {
      const pricePaise = collection === 'cakes' ? item.variants[0].pricePaise : item.discountedPricePaise ?? item.pricePaise;
      Object.assign(data, { price: pricePaise / 100, isAvailable: item.available !== false });
    }
    if (collection === 'menuItems') batch.set(db.collection('products').doc(item.id), data);
    batch.set(db.collection(collection).doc(item.id), data);
  }
}
for (const setting of ['cafe', 'booking', 'ratingSummary', 'policies']) {
  const value = demoData[setting];
  batch.set(db.collection('settings').doc(setting), { ...value, published: true });
}
await batch.commit();
console.info(`Seeded preview content to the local Firestore emulator at ${host} (${project}).`);
