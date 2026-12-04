import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { JSDOM } from 'jsdom';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';

const projectId = 'demo-caffeinhub';
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || '';
const firestorePort = firestoreHost.match(/^127\.0\.0\.1:(\d+)$/)?.[1];
if (process.env.GCLOUD_PROJECT !== projectId || !firestorePort) throw Error('Local emulators required.');

test('guest reviews cart, confirms a new price and receives the saved pickup reference', async t => {
  const db = getFirestore(initializeApp({ projectId }));
  const item = db.doc('products/ui-coffee');
  await item.set({ name: 'UI espresso', price: 75, isAvailable: true });
  await db.doc('publicMenu/ui-coffee').set({
    source: 'products', itemId: 'ui-coffee', name: 'UI espresso', price: 75,
    pricePaise: 7500, isAvailable: true,
  });
  process.env.VITE_FIRESTORE_EMULATOR_PORT = firestorePort;
  process.env.VITE_USE_EMULATORS = 'true';
  process.env.VITE_FIREBASE_PROJECT_ID = projectId;
  const bundle = await build({
    configFile: false, plugins: [react()], root: 'customer-panel', logLevel: 'silent',
    define: { 'import.meta.env': JSON.stringify({ DEV: true, VITE_USE_EMULATORS: 'true', VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIRESTORE_EMULATOR_PORT: firestorePort, VITE_FUNCTIONS_EMULATOR_PORT: process.env.VITE_FUNCTIONS_EMULATOR_PORT || 5002 }),
      'import.meta.env.DEV': 'true' },
    build: { write: false, minify: false, rollupOptions: { input: 'customer-panel/src/main.jsx',
      output: { format: 'iife', inlineDynamicImports: true } } },
  });
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/menu', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window;
  Object.assign(w, { AbortController, AbortSignal, Request, Response, Headers, TextDecoder, TextEncoder, ReadableStream,
    fetch: (url, options) => {
      assert.equal(new URL(url).hostname, '127.0.0.1');
      return fetch(url, options);
    }, scrollTo() {} });
  w.eval(bundle.output.find(file => file.type === 'chunk').code);
  const find = (selector, label) => [...w.document.querySelectorAll(selector)].find(e => e.textContent.includes(label));
  async function until(get) {
    for (let i = 0; i < 200; i++) {
      const result = get();
      if (result) return result;
      await delay(50);
    }
    assert.fail(w.document.body.textContent.slice(0, 1500));
  }
  const card = await until(() => find('.menu-card', 'UI espresso'));
  card.parentElement.querySelector('button').click();
  (await until(() => find('a', 'View cart (1)'))).click();
  await until(() => find('legend', 'Review your order'));
  w.document.querySelector('[aria-label="Increase UI espresso"]').click();
  await until(() => find('strong', 'Total ₹150'));
  for (const [selector, value] of [['[autocomplete=name]', 'DOM Guest'], ['[type=tel]', '9999999999']]) {
    const input = w.document.querySelector(selector);
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new w.Event('input', { bubbles: true }));
  }
  await item.update({ price: 80 });
  w.document.querySelector('button[type=submit]').click();
  await until(() => find('[role=alert]', 'Prices changed'));
  assert.ok(find('strong', 'Total ₹160'));
  w.document.querySelector('button[type=submit]').click();
  const receipt = await until(() => find('p[role=status]', 'Reference'));
  const saved = await db.doc('orders/' + receipt.querySelector('strong').textContent).get();
  assert.equal(saved.get('totalAmount'), 160);
  assert.equal(saved.get('customerName'), 'DOM Guest');
  assert.equal(saved.get('items')[0].quantity, 2);
  assert.ok(find('h1', 'Order received'));
});


test('celebrations loads seller settings and contact and rating forms use the callable service', async t => {
  const db = getFirestore();
  await db.doc('settings/cafe').set({ published: true, name: 'Local test café' });
  await db.doc('settings/booking').set({
    published: true,
    enabled: true,
    description: 'Emulator booking settings are loaded.',
    leadHours: 24,
    advanceDays: 90,
    maxGuests: 12,
    slots: [{ id: 'afternoon', label: 'Afternoon', start: '12:00', end: '14:00', capacity: 12 }],
  });
  process.env.VITE_FIRESTORE_EMULATOR_PORT = firestorePort;
  process.env.VITE_USE_EMULATORS = 'true';
  process.env.VITE_FIREBASE_PROJECT_ID = projectId;
  const bundle = await build({
    configFile: false, plugins: [react()], root: 'customer-panel', logLevel: 'silent',
    define: { 'import.meta.env': JSON.stringify({ DEV: true, VITE_USE_EMULATORS: 'true', VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIRESTORE_EMULATOR_PORT: firestorePort, VITE_FUNCTIONS_EMULATOR_PORT: process.env.VITE_FUNCTIONS_EMULATOR_PORT || 5002 }),
      'import.meta.env.DEV': 'true' },
    build: { write: false, minify: false, rollupOptions: { input: 'customer-panel/src/main.jsx',
      output: { format: 'iife', inlineDynamicImports: true } } },
  });
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/bookings', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window;
  Object.assign(w, { AbortController, AbortSignal, Request, Response, Headers, TextDecoder, TextEncoder, ReadableStream,
    fetch: (url, options) => {
      assert.equal(new URL(url).hostname, '127.0.0.1');
      return fetch(url, options);
    }, scrollTo() {} });
  w.eval(bundle.output.find(file => file.type === 'chunk').code);
  const find = (selector, label) => [...w.document.querySelectorAll(selector)].find(e => e.textContent.includes(label));
  async function until(get) {
    for (let i = 0; i < 200; i++) {
      const result = get();
      if (result) return result;
      await delay(50);
    }
    assert.fail(w.document.body.textContent.slice(0, 1500));
  }

  await until(() => w.document.querySelector('#celebration-request form'));
  await until(() => find('h1', 'A little space for your big moments.'));
  assert.ok(find('span', 'Afternoon'));
  assert.ok(w.document.querySelector('#celebration-request [name=email]'));
  assert.ok(w.document.querySelector('#celebration-request [name=eventType] option[value=party]'));
  function fill(name, value) {
    const input = w.document.querySelector(`[name="${name}"]`);
    const prototype = input.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, value);
    input.dispatchEvent(new w.Event('input', { bubbles: true }));
  }
  function navigate(path) {
    w.history.pushState({}, '', path);
    w.dispatchEvent(new w.PopStateEvent('popstate'));
  }
  navigate('/contact');
  await until(() => w.document.querySelector('[name=message]'));
  fill('name', 'UI Contact Guest');
  fill('email', 'ui-contact@example.invalid');
  fill('message', 'A local form submission test.');
  await delay(50);
  w.document.querySelector('button[type=submit]').click();
  await until(() => find('[role=status]', 'Your note made its way'));
  assert.equal((await db.collection('contactMessages').where('email', '==', 'ui-contact@example.invalid').get()).size, 1);
  navigate('/reviews/write');
  await until(() => w.document.querySelector('[name=feedback]'));
  fill('name', 'UI Rating Guest');
  fill('email', 'ui-rating@example.invalid');
  w.document.querySelector('[aria-label="4 stars"]').click();
  await delay(50);
  w.document.querySelector('button[type=submit]').click();
  await until(() => w.location.pathname === '/reviews/success');
  const ratings = await db.collection('reviews').where('email', '==', 'ui-rating@example.invalid').get();
  assert.equal(ratings.size, 1);
  assert.equal(ratings.docs[0].get('rating'), 4);
});
