import { queueEmailJobs } from './backend.js';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { fail, fingerprint, digest } from './domain.js';
import { exceedsCakeOrderLimit, isCakeCategory, MAX_CAKE_ORDER_QUANTITY } from '../../shared/cake-category.js';

const collections = { product: 'products', cake: 'cakes' };
const publicFields = ['name', 'description', 'price', 'isAvailable', 'stockQuantity', 'categoryId', 'category', 'imageUrl', 'image'];
const text = value => typeof value === 'string' ? value.trim() : '';

function listing(doc, type) {
  const data = doc.data();
  if (!data || data.isAvailable !== true || !text(data.name)) return null;
  const pricePaise = Math.round(data.price * 100);
  if (typeof data.price !== 'number' || !Number.isSafeInteger(pricePaise) || pricePaise < 0) return null;
  const image = text(data.imageUrl) || text(data.image) || text(data.image?.url);
  return {
    id: doc.id, type, name: text(data.name), description: text(data.description),
    categoryId: text(data.categoryId) || text(data.category), pricePaise,
    available: data.stockQuantity == null || (Number.isSafeInteger(data.stockQuantity) && data.stockQuantity > 0),
    image: image.startsWith('https://') ? { url: image, alt: text(data.name) } : null,
  };
}

export async function readMenu(db) {
  const [products, cakes, categories] = await Promise.all([
    ...Object.values(collections).map(name => db.collection(name).where('isAvailable', '==', true).select(...publicFields).get()),
    db.collection('categories').select('name').get(),
  ]);
  return {
    menuItems: products.docs.map(doc => listing(doc, 'product')).filter(Boolean),
    cakes: cakes.docs.map(doc => listing(doc, 'cake')).filter(Boolean),
    categories: categories.docs.map(doc => ({ id: doc.id, name: text(doc.get('name')) })).filter(category => category.name),
  };
}

function validate(data) {
  const invalid = message => fail('invalid-argument', message);
  if (!data || !/^[a-zA-Z0-9_-]{16,128}$/.test(text(data.requestId))) invalid('Invalid checkout reference.');
  const email = text(data.email).toLowerCase();
  if (data.email !== undefined && (!email || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))) invalid('Enter a valid email address.');
  const customerName = text(data.customerName);
  const phone = text(data.phone).replace(/[ ()-]/g, '');
  if (!customerName || customerName.length > 100 || !/^(?:\+91)?[6-9]\d{9}$/.test(phone)) invalid('Enter your name and Indian mobile number.');
  const { orderType, expectedTotalPaise } = data;
  if (!['pickup', 'delivery'].includes(orderType)) invalid('Choose pickup or delivery.');
  const address = orderType === 'delivery' ? text(data.address) : '';
  if (orderType === 'delivery' && (!address || address.length > 500)) invalid('Enter a delivery address.');
  if (!Number.isSafeInteger(expectedTotalPaise) || expectedTotalPaise < 0) invalid('Review your cart total.');
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 50) invalid('Choose between 1 and 50 items.');
  const seen = new Set();
  const items = data.items.map(line => {
    const { id, type, quantity } = line || {};
    if (!Object.hasOwn(collections, type) || typeof id !== 'string' || !id || id.length > 256 || id.includes('/') || /^\.{1,2}$/.test(id)) invalid('Invalid menu item.');
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) invalid('Choose a quantity from 1 to 20.');
    const key = type + '/' + id;
    if (seen.has(key)) invalid('Combine duplicate cart lines.');
    seen.add(key);
    const expectedUnitPaise = line.expectedUnitPaise;
    if (expectedUnitPaise !== undefined && (!Number.isSafeInteger(expectedUnitPaise) || expectedUnitPaise < 0)) invalid('Review the item price.');
    return { id, type, quantity, ...(expectedUnitPaise !== undefined && { expectedUnitPaise }) };
  });
  return { customerName, phone, orderType, address, expectedTotalPaise, items, ...(email && { email }) };
}

export async function saveGuestOrder(db, data, { ip = 'unknown' } = {}) {
  const checkout = validate(data);
  const hash = fingerprint(checkout);
  const receipt = db.collection('idempotencyKeys').doc('guest-' + text(data.requestId));
  const target = checkout.items.every(line => line.type === 'cake') ? 'cakeOrders' : 'orders';
  const order = db.collection(target).doc();
  return db.runTransaction(async tx => {
    const prior = await tx.get(receipt);
    if (prior.exists) {
      if (prior.get('hash') !== hash) fail('already-exists', 'This checkout reference was used for another order.');
      return prior.get('result');
    }
    const clock = Date.now();
    const limiter = db.collection('rateLimits').doc(digest(`ip:${ip}:${Math.floor(clock / 3600000)}`));
    const count = (await tx.get(limiter)).data()?.count || 0;
    if (count >= 30) fail('resource-exhausted', 'Too many requests. Please try again later.');
    const docs = await tx.getAll(...checkout.items.map(line => db.collection(collections[line.type]).doc(line.id)));
    const productCategoryIds = [...new Set(docs.flatMap((doc, index) => {
      if (checkout.items[index].type !== 'product') return [];
      const category = doc.data()?.category;
      return [doc.get('categoryId'), typeof category === 'string' ? category : category?.id]
        .filter(value => typeof value === 'string' && value.trim());
    }))];
    const categoryDocs = productCategoryIds.length
      ? await tx.getAll(...productCategoryIds.map(id => db.collection('categories').doc(id)))
      : [];
    const categories = categoryDocs.filter(doc => doc.exists).map(doc => ({ id: doc.id, ...doc.data() }));
    const cakeLines = docs.map((doc, index) => checkout.items[index].type === 'cake' || isCakeCategory(doc.data(), categories));
    let total = 0;
    const prices = [];
    const items = docs.map((doc, index) => {
      const { type, id, quantity } = checkout.items[index];
      if (exceedsCakeOrderLimit(doc.data(), type, quantity)) {
        fail('invalid-argument', `You can order at most ${MAX_CAKE_ORDER_QUANTITY} of a cake per request.`);
      }
      const item = listing(doc, type);
      const stock = doc.exists ? doc.get('stockQuantity') : null;
      if (!item?.available || (stock != null && stock < quantity)) fail('failed-precondition', 'An item is unavailable in the requested quantity.');
      total += item.pricePaise * quantity;
      if (!Number.isSafeInteger(total)) fail('failed-precondition', 'Invalid menu total.');
      prices.push({ type, id, pricePaise: item.pricePaise });
      return { [type === 'cake' ? 'cakeId' : 'productId']: id, name: item.name, quantity, unitPrice: item.pricePaise / 100 };
    });
    const changedPrice = prices.some((price, i) => checkout.items[i].expectedUnitPaise !== undefined && checkout.items[i].expectedUnitPaise !== price.pricePaise);
    if (changedPrice || total !== checkout.expectedTotalPaise) fail('failed-precondition', 'Prices changed. Review the updated total.', { updatedTotalPaise: total, prices });
    for (const [index, doc] of docs.entries()) {
      const stock = doc.get('stockQuantity');
      if (stock != null) tx.update(doc.ref, { stockQuantity: stock - items[index].quantity });
    }
    const result = { reference: order.id, status: 'pending' };
    tx.create(order, { customerName: checkout.customerName, customerPhone: checkout.phone, ...(checkout.email && { email: checkout.email }), orderType: checkout.orderType,
      ...(checkout.address && { deliveryAddress: checkout.address }), items, totalAmount: total / 100,
      createdAt: FieldValue.serverTimestamp(), status: 'pending' });
    tx.create(receipt, { hash, result });
    tx.set(limiter, { count: count + 1, expiresAt: Timestamp.fromMillis(clock + 7200000) });
    if (cakeLines.some(Boolean)) {
      const cakeItems = items.filter((_, index) => cakeLines[index]);
      const cakeTotalPaise = items.reduce((sum, item, index) => sum + (cakeLines[index] ? prices[index].pricePaise * item.quantity : 0), 0);
      queueEmailJobs(db, tx, { ...result, name: checkout.customerName, ...(checkout.email && { email: checkout.email }), phone: checkout.phone,
        message: items.map(item => `${item.name} x ${item.quantity}`).join('\n'),
        instructions: `${checkout.orderType}${checkout.address ? ': ' + checkout.address : ''}`,
        snapshot: { cakeName: cakeItems.map(item => item.name).join(', '), quantity: cakeItems.reduce((sum, item) => sum + item.quantity, 0), totalPaise: cakeTotalPaise },
      }, 'cake', order.id);
    }
    return result;
  });
}
