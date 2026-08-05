/*
  ClearVoice service worker.
  Its only job is to make the app installable and let the app "shell"
  (the HTML/CSS/JS/icons) open even when offline. Live results still need
  the internet because they call Google's API.

  If you ever change the files, bump the CACHE_NAME (e.g. v2) so phones
  fetch the new versions.
*/

const CACHE_NAME = 'clearvoice-v1';

// The files that make up the app shell. Paths are relative so this works
// whether the app is at the root of a site or in a GitHub Pages subfolder.
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

// On install: pre-cache the app shell.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

// On activate: delete any old caches from previous versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
        )
      )
      .then(() => self.clients.claim())
  );
});

// On every request:
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Never cache calls to Google's API — those must always hit the network.
  if (url.hostname.includes('generativelanguage.googleapis.com')) {
    return; // let the browser handle it normally
  }

  // For everything else, serve from cache first (fast + offline), then network.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return (
        cached ||
        fetch(event.request).catch(() => caches.match('./index.html'))
      );
    })
  );
});
