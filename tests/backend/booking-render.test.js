import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

test('Celebrations renders its enquiry form before seller booking settings exist', async () => {
  const server = await createServer({ root: 'customer-panel', server: { middlewareMode: true }, logLevel: 'error' });
  try {
    const [{ default: BookingPage }, { CafeProvider }, { DraftProvider }, { ToastProvider }] = await Promise.all([
      server.ssrLoadModule('/src/pages/BookingPage.jsx'),
      server.ssrLoadModule('/src/context/CafeContext.jsx'),
      server.ssrLoadModule('/src/context/DraftContext.jsx'),
      server.ssrLoadModule('/src/context/ToastContext.jsx'),
    ]);
    const content = [MemoryRouter, CafeProvider, DraftProvider, ToastProvider].reduceRight(
      (children, component) => React.createElement(component, null, children), React.createElement(BookingPage),
    );
    const html = renderToStaticMarkup(content);
    assert.match(html, /<form\b/);
    for (const field of ['date', 'guests', 'eventType', 'name', 'phone', 'email']) assert.ok(html.includes(`name="${field}"`));
    assert.match(html, /Send celebration enquiry/);
  } finally {
    await server.close();
  }
});
