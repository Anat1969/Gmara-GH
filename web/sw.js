/* קודם הרשת, והמטמון רק כשאין קשר. היומן (api) אף פעם לא נכנס למטמון */
const C = 'daf-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method != 'GET' || u.origin != location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(C).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
