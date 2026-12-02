/* The old address's offline worker, replaced: it drops Road to Sarkari Naukri's own offline copies (named "srk-…";
   Road to Kakul shares this address and keeps its own "rtk-…" ones), stops itself and reloads open pages, which then
   move on to the new address. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('srk-') === 0).map(k => caches.delete(k))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(cs => cs.forEach(c => c.navigate(c.url).catch(() => { })))));
