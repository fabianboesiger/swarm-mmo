const CACHE_NAME = 'swarm-mmo-v4';
// The app shell is /play, not '/': "/" is the server-rendered landing page, which is
// no use as an offline fallback for the game.
const PRECACHE_URLS = [
  '/play',
  '/favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Skip non-GET and cross-origin requests
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) {
    return;
  }

  // Network-first for navigation, with the app shell as the offline page.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/play'))
    );
    return;
  }

  // API calls go to the network untouched. Answering a failed one with the app shell would
  // turn "offline" into a 200 the caller takes for success.
  if (new URL(request.url).pathname.startsWith('/api/')) return;

  // Cache-first for static assets
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
      }
      return response;
    }))
  );
});

// --- Push Notifications ---
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: 'SWARM', body: event.data.text() };
  }

  const options = {
    body: data.body || '',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: data.tag || 'swarm-notification',
    // A repeat merged into an earlier log row reuses its tag and arrives with both false:
    // the notification on screen gets the new total without buzzing again.
    renotify: data.renotify ?? true,
    silent: data.silent ?? false,
    data: { url: '/play' },
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'SWARM', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing window if available
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      // Otherwise open a new window
      return self.clients.openWindow('/play');
    })
  );
});
