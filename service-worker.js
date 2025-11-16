// =====================================================
// CHAI POS - SERVICE WORKER (SIMPLIFIED & FIXED)
// Enables PWA (Progressive Web App) functionality
// =====================================================

const CACHE_NAME = 'chai-pos-v1';
const urlsToCache = [
  '/',
  '/pos.html',
  '/pricing.html',
  '/admin-dashboard.html',
  '/manifest.json'
];

// Install event - cache required files
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('✓ Chai POS: Cache opened');
        // Add files to cache
        return cache.addAll(urlsToCache).catch((error) => {
          console.log('Cache addAll error (non-critical):', error);
          // Don't fail installation if some files can't be cached
          return Promise.resolve();
        });
      })
      .catch((error) => {
        console.log('Cache open error:', error);
      })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version if available
        if (response) {
          return response;
        }

        return fetch(event.request)
          .then((response) => {
            // Don't cache non-successful responses
            if (!response || response.status !== 200 || response.type === 'error') {
              return response;
            }

            // Clone the response
            const responseToCache = response.clone();

            // Cache successful responses
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // Return offline page or cached response
            return caches.match('/pos.html');
          });
      })
  );
});

console.log('✓ Chai POS Service Worker loaded successfully');
