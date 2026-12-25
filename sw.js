// Uygulama dosyalarını saklar ki bağlantı zayıfken de açılsın. Müşteri verisi burada tutulmaz.
const DEPO = 'takip-3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((a) => a.startsWith('takip-') && a !== DEPO).map((a) => caches.delete(a)))).then(() => clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const depo = await caches.open(DEPO);
    try {
      const y = await fetch(e.request, { cache: 'no-cache' });
      if (y.ok) await depo.put(e.request, y.clone());
      return y;
    } catch (h) {
      const eski = await depo.match(e.request, { ignoreSearch: true });
      if (eski) return eski;
      throw h;
    }
  })());
});
