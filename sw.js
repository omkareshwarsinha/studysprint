const CACHE_NAME = 'studysprint-shell-v5';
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
  './js/modules/demo-data.js',
  './js/modules/filters.js',
  './js/modules/goal-manager.js',
  './js/modules/insights.js',
  './js/modules/review-scheduler.js',
  './js/modules/study-manager.js',
  './js/modules/topic-manager.js',
  './js/ui/components.js',
  './js/ui/dashboard.js',
  './js/ui/forms.js',
  './js/ui/history.js',
  './js/ui/more.js',
  './js/ui/navigation.js',
  './js/ui/plan.js',
  './js/ui/review.js',
  './js/ui/settings.js',
  './js/ui/topics.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/favicon-32.png',
  './assets/icons/apple-touch-icon.png',
];

function absolute(path) {
  return new URL(path, self.location).href;
}

async function putCache(request, response, cacheKey = request) {
  if (!response?.ok) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(cacheKey, response.clone());
  } catch {
    // Cache quota/security errors must not break an otherwise valid response.
  }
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
      fetch(request, { cache: 'no-cache' })
        .then(async (response) => {
          await putCache(request, response, absolute('./index.html'));
          return response;
        })
        .catch(async () => (await caches.match(absolute('./index.html'))) || (await caches.match(absolute('./'))) || Response.error()),
    );
    return;
  }

  // Online requests check the network first; cache is the offline/failure
  // fallback. This prevents an old cache-first response from persisting forever.
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        await putCache(request, response);
        return response;
      } catch {
        return (await caches.match(request)) || Response.error();
      }
    })(),
  );
});
