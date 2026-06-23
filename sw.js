/* ═══════════════════════════════════════════════════════
   JARVIS SERVICE WORKER v5 — Full offline + background sync
═══════════════════════════════════════════════════════ */
const CACHE = 'jarvis-v5';
const OFFLINE_URLS = ['./', './index.html', './manifest.json'];

// ── INSTALL ─────────────────────────────────────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(OFFLINE_URLS))
      .then(() => self.skipWaiting())
  );
});

// ── ACTIVATE ────────────────────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ── FETCH ───────────────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = e.request.url;
  // Pass-through for APIs
  if (url.includes('api.anthropic.com') || url.includes('elevenlabs.io') ||
      url.includes('fonts.googleapis') || url.includes('api.openweathermap') ||
      url.includes('wttr.in')) {
    e.respondWith(fetch(e.request).catch(() => new Response(JSON.stringify({error:'offline'}),{status:503,headers:{'Content-Type':'application/json'}})));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const clone = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, clone));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});

// ── PUSH NOTIFICATIONS ──────────────────────────────────
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : { title: 'JARVIS', body: 'System Alert', icon: './icons/icon-192.png' };
  e.waitUntil(self.registration.showNotification(data.title || 'JARVIS', {
    body: data.body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    vibrate: [100, 50, 200, 50, 100],
    tag: 'jarvis-alert',
    renotify: true,
    requireInteraction: data.requireInteraction || false,
    actions: data.actions || [
      { action: 'open', title: 'Open JARVIS' },
      { action: 'dismiss', title: 'Dismiss' }
    ],
    data: data
  }));
});

// ── NOTIFICATION CLICK ──────────────────────────────────
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'dismiss') return;
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      const c = cs.find(w => w.url.includes('index.html') || w.url.endsWith('/'));
      if (c) return c.focus();
      return clients.openWindow('./');
    })
  );
});

// ── BACKGROUND SYNC ─────────────────────────────────────
self.addEventListener('sync', e => {
  if (e.tag === 'jarvis-sync') {
    e.waitUntil(
      self.clients.matchAll().then(cs => {
        cs.forEach(c => c.postMessage({ type: 'sync', status: 'online' }));
      })
    );
  }
});

// ── MESSAGE ─────────────────────────────────────────────
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'GET_VERSION') {
    e.source.postMessage({ type: 'VERSION', version: CACHE });
  }
});
