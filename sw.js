/* Network first, so updates arrive at once; the saved copy is only for being offline. */
const C = 'freefunpicks-22', FILES = ['./', 'index.html', 'app.css', 'js/engine.js', 'js/data.js', 'js/teams.js', 'js/players.js', 'js/lineup.js', 'js/lineup-ui.js', 'js/field.js', 'js/board.js', 'js/scores.js', 'js/flags.js', 'js/cards.js', 'js/cards-ui.js', 'js/art.js', 'js/sample.js', 'js/app.js', 'manifest.json', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('freefunpicks-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
