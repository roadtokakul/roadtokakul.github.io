/* The old address's offline worker, replaced: it drops Road to MBBS's own offline copies (their names hold "-mbbs-";
   Road to Kakul shares this address and keeps its own), stops itself and reloads open pages, which then move on. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('-mbbs-') > -1).map(k => caches.delete(k))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(cs => cs.forEach(c => c.navigate(c.url).catch(() => { })))));
