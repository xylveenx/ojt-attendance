// Network first, with the saved copy used when the connection is slow or gone. Supabase data is never cached.
const CACHE = 'ojt-v49';
const FILES = ['about.html', 'compliance.html', 'admin.html', 'book.html', 'index.html', 'instructor.html', 'login.html', 'map.html', 'profile.html', 'progress.html', 'records.html', 'register.html', 'reset.html', 'resume.html', 'schedule.html', 'student.html', 'supervisor.html', 'manifest.webmanifest', 'css/style.css', 'css/auth.css', 'css/app.css', 'css/dtr.css', 'js/dtr.js', 'js/theme.js', 'css/vibrant.css', 'images/ctu-logo.webp', 'images/doodle-badge.png', 'js/admin.js', 'js/admin-look.js', 'js/approval.js', 'js/auth.js', 'js/avatars.js', 'js/bell.js', 'js/bg-scene.js', 'js/cache.js', 'js/biometrics.js', 'js/book.js', 'js/doodles.js', 'js/extra.js', 'js/flip.js', 'js/getapp.js', 'js/highlights.js', 'js/instructor.js', 'js/late.js', 'js/lock.js', 'js/nosignal.js', 'js/offline.js', 'js/photos.js', 'js/presence.js', 'js/preview.js', 'js/profile.js', 'js/ratings.js', 'js/records.js', 'js/reminders.js', 'js/resume.js', 'js/schedule.js', 'js/security.js', 'js/shell.js', 'js/signoff.js', 'js/supabase-client.js', 'js/table.js', 'js/workplace.js', 'js/weekphotos.js', 'js/wave.js'];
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
