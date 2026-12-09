const CACHE_NAME = 'studysprint-shell-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/main.css',
  './css/components.css',
  './css/responsive.css',
  './js/app.js',
  './js/config.js',
  './js/core/date-utils.js',
  './js/core/id.js',
  './js/core/storage.js',
  './js/core/validation.js',
  './js/modules/analytics.js',
  './js/modules/filters.js',
  './js/modules/goal-manager.js',
  './js/modules/insights.js',
  './js/modules/study-manager.js',
  './js/ui/components.js',
  './js/ui/dashboard.js',
  './js/ui/forms.js',
  './js/ui/history.js',
  './js/ui/navigation.js',
  './js/ui/settings.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
];

function absolute(path) {
  return new URL(path, self.location).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map(absolute)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME && key.startsWith('studysprint-')).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(absolute('./index.html'), copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(absolute('./index.html'))) || (await caches.match(absolute('./'))) || Response.error()),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    })),
  );
});
