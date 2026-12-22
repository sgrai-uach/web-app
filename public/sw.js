const CACHE_NAME = 'sgrai-pwa-v7';

const STATIC_ASSETS = [
  '/terreno/site.webmanifest',
  '/terreno/favicon.ico',
  '/terreno/favicon-16x16.png',
  '/terreno/favicon-32x32.png',
  '/terreno/apple-touch-icon.png',
  '/terreno/android-chrome-192x192.png',
  '/terreno/android-chrome-512x512.png',
  '/terreno/icons/maskable-512x512.png',
  '/terreno/branding/logo-valdivia-blanco.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Error al cachear recursos estáticos:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_AUTH_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Nunca cachear endpoints de API, WebSockets, uploads protegidos ni navegación HTML/RSC autenticada
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/uploads/') ||
    request.mode === 'navigate' ||
    request.headers.get('accept')?.includes('text/html') ||
    url.searchParams.has('_rsc')
  ) {
    return;
  }

  // Solo cachear activos estáticos públicos (iconos, CSS, JS de _next/static)
  const esAssetEstatico =
    url.pathname.startsWith('/terreno/_next/static/') ||
    STATIC_ASSETS.includes(url.pathname) ||
    /\.(?:png|jpg|jpeg|svg|ico|webp|woff2?|css|js)$/i.test(url.pathname);

  if (!esAssetEstatico) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse || Response.error());

      return cachedResponse || fetchPromise;
    })
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-outbox') {
    event.waitUntil(
      self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'TRIGGER_OUTBOX_SYNC' });
        });
      })
    );
  }
});
