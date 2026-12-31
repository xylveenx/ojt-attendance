// Network first, with the saved copy used when the connection is slow or gone. Supabase data is never cached.
const CACHE = 'ojt-v19';
const FILES = ['index.html', 'login.html', 'student.html', 'instructor.html', 'records.html', 'book.html', 'admin.html', 'register.html',
  'css/style.css', 'css/app.css', 'images/ctu-logo.webp', 'images/doodle-badge.png',
  ...['supabase-client', 'doodles', 'auth', 'shell', 'offline', 'records', 'extra', 'security', 'biometrics', 'instructor', 'doodles', 'nosignal', 'bg-scene', 'resume', 'signoff', 'workplace', 'presence', 'profile', 'schedule', 'reminders', 'getapp', 'table'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(FILES.map(f => c.add(f))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const wanted = url.origin === location.origin || /(^|\.)(jsdelivr\.net|googleapis\.com|gstatic\.com)$/.test(url.hostname);
  if (e.request.method !== 'GET' || !wanted) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fresh = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    e.waitUntil(fresh.catch(() => {}));
    const saved = await cache.match(e.request, { ignoreSearch: url.origin === location.origin });
    if (!saved) return fresh;
    const slow = new Promise(done => setTimeout(() => done(saved), 4000));
    return Promise.race([fresh.catch(() => saved), slow]);
  })());
});

// Tapping a notification opens the schedule
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data || 'index.html'));
});
