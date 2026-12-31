importScripts('./versao.js');
const CACHE = `pc-${self.VERSAO}`;
const ARQUIVOS = ['./', 'index.html', 'versao.js', 'styles.css', 'manifest.webmanifest', 'data/initial-state.json', 'data/heroes.json',
  'js/app.js', 'js/logic.js', 'js/store.js', 'js/github.js', 'js/ui.js', 'icons/icon-180.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('pc-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin) return; // API do GitHub passa direto
  e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request)));
});
