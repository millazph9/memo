// Garde l'appli en mémoire pour qu'elle s'ouvre même sans réseau.
// La page est d'abord demandée au réseau : une nouvelle version s'affiche dès qu'il y a internet.
const CACHE = 'memo-v2';
const FILES = ['./', './index.html', './manifest.json', './firebase.js', './data.js', './firebase-config.js', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const page = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('.js');
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (page) {
      try {
        const r = await fetch(e.request, { cache: 'no-cache' });
        if (r.ok) cache.put(e.request, r.clone());
        return r;
      } catch (err) {
        return (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match('./index.html'));
      }
    }
    const hit = await cache.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
