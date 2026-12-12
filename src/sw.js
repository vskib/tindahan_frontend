// Opens the app without internet. vite.config.js fills in the version and the file list at build time.
// Only the app itself is kept. Sales, customers and everything else from the API never pass through here.
const CACHE = 'tindaflow-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith('tindaflow-') && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

// The newest page when the internet answers within 4 seconds, the saved page otherwise.
async function openPage(request) {
  const saved = await caches.match('/', { cacheName: CACHE });
  const fresh = fetch(request);
  if (!saved) return fresh;
  fresh.catch(() => {});
  try {
    const answer = await Promise.race([fresh, new Promise((_, reject) => { setTimeout(reject, 4000); })]);
    return answer.ok ? answer : saved;
  } catch { return saved; }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') event.respondWith(openPage(event.request));
  else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName: CACHE }).then((saved) => saved ?? fetch(event.request)));
  }
});
