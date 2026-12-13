import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

test('BOOTSTRAP: unavailable persistent storage shows an honest session-only banner', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/studysprint/', pretendToBeVisual: true });
  const { window } = dom;

  Object.defineProperty(globalThis, 'window', { value: window, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: window.document, configurable: true });
  Object.defineProperty(globalThis, 'Node', { value: window.Node, configurable: true });
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
  Object.defineProperty(globalThis, 'location', { value: window.location, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage disabled for test'); } });

  await import('../js/app.js');
  if (window.document.readyState === 'loading') window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  await new Promise((resolve) => setImmediate(resolve));

  const banner = window.document.getElementById('storage-banner');
  assert.ok(banner);
  assert.equal(banner.hidden, false);
  assert.match(banner.textContent, /Browser storage is unavailable/);
  assert.match(banner.textContent, /lost when this page closes/);
  assert.ok(window.document.querySelector('.dashboard-screen')); // App still renders.
  window.close();
});
