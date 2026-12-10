// Minimal service worker: makes the site installable and shows a friendly page when offline.
// It never serves stale app code: pages and scripts always come from the network first.
const OFFLINE = 'maishaa-offline-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(OFFLINE).then((c) => c.put('/offline.html', new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MAISHAA</title><body style="font-family:sans-serif;background:#0b1329;color:#e2e8f0;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center"><div><h1>MAISHAA WORKSPACE</h1><p>ইন্টারনেট সংযোগ নেই। সংযোগ ফিরলে আবার চেষ্টা করুন।<br>You are offline. Reconnect and try again.</p></div>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
});
