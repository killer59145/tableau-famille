/* Service worker — Tableau familial : application installable et hors-ligne.
   Stratégie « réseau d'abord, cache en secours » pour toujours servir la version la plus récente. */

const SW_VERSION = 'v53';
const SHELL_CACHE = 'tableau-famille-shell-' + SW_VERSION;
const RUNTIME_CACHE = 'tableau-famille-runtime-' + SW_VERSION;
const APP_SHELL = [
  'index.html',
  'style.css',
  'script.js',
  'assets/home-reference.png',
  'assets/home-background.png',
  'assets/home-bg-nuit.jpg',
  'assets/home-bg-leve.jpg',
  'assets/home-bg-jour.jpg',
  'assets/home-bg-coucher.jpg',
  'assets/home-mascot.png',
  'assets/mobilite-bg.jpg',
  'assets/mobilite-mascot.png',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];
const API_HOSTS = ['data.education.gouv.fr', 'world.openfoodfacts.org'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('tableau-famille-') && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, url) {
  const sameOrigin = url.origin === self.location.origin;
  const isApi = API_HOSTS.includes(url.hostname);
  try {
    const response = await fetch(request);
    if (response.ok && (sameOrigin || isApi)) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const runtime = await caches.open(RUNTIME_CACHE);
    const cached = await runtime.match(request);
    if (cached) return cached;
    const shell = await caches.open(SHELL_CACHE);
    const shellCached = await shell.match(request);
    if (shellCached) return shellCached;
    if (request.mode === 'navigate') {
      const shellIndex = await shell.match('index.html');
      if (shellIndex) return shellIndex;
    }
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  event.respondWith(networkFirst(request, url));
});
