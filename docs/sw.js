// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
const V = 'centro-37', FILES = ['./', 'index.html', 'app.css', 'tema.js', 'app.js', 'store.js', 'demo.js', 'excel.js', 'config.js', 'manifest.webmanifest', 'fredoka.woff2', 'nunito.woff2', 'virtus-48.png', 'virtus-180.png', 'virtus-192.png', 'virtus-512.png', 'virtus-maschera-192.png', 'virtus-maschera-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('centro-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('message', e => e.data === 'aggiorna' && skipWaiting());
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // i dati dei bambini non finiscono mai in questa cache
  e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
