/* Service worker של פורטל כדורסל בכיסאות גלגלים.
 * מטרות: הפעלה מהירה גם ברשת איטית, ופתיחה (עם הנתון האחרון) גם בלי חיבור.
 *  - הדף הראשי ("/"): רשת קודם (כדי שעדכון באתר יופיע מיד), ואם הרשת איטית או נפלה – העותק האחרון.
 *  - ספריות מה-CDN וגופנים: מהמטמון, ומתעדכנות ברקע.
 *  - העיצוב והסקריפט של הדף (/css, /js עם ?v=<hash>), לוגואים (/_next/image), אייקונים ורקעים: מהמטמון, ומתעדכנים ברקע.
 *  - GET של /api/leagues ו-/api/portal-data: רשת קודם, ובלי חיבור – הנתון האחרון.
 *  - כל השאר (כולל POST, כניסת מנהל, סנכרון, פענוח טפסים): לא נוגעים.
 * כשמשנים את הקוד כאן – להעלות את VERSION. */
const VERSION = 'v7';
const SHELL_CACHE = 'wbp-shell-' + VERSION;
const RUNTIME_CACHE = 'wbp-runtime-' + VERSION;
const DATA_CACHE = 'wbp-data-' + VERSION;
const KEEP = [SHELL_CACHE, RUNTIME_CACHE, DATA_CACHE];
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/apple-touch-icon.png'];
const CDN_HOSTS = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const DATA_PATHS = ['/api/leagues', '/api/portal-data'];
const NAV_TIMEOUT_MS = 3500;
const DATA_TIMEOUT_MS = 4000;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // כל קובץ בנפרד: כשל באחד (למשל אייקון חסר) לא מבטל את ההתקנה
    await Promise.all(SHELL_URLS.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (r.ok) return cache.put(u, r); }).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('wbp-') && !KEEP.includes(n)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

function isOk(res) { return res && (res.ok || res.type === 'opaque'); }

// רשת קודם; אם יש עותק והרשת איטית/נפלה – מחזירים אותו (והרשת ממשיכה לעדכן את המטמון ברקע)
async function networkFirst(event, request, cacheKey, cacheName, timeoutMs) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(cacheKey);
  const net = fetch(request).then(res => {
    if (isOk(res)) cache.put(cacheKey, res.clone());
    return res;
  });
  if (!cached) return net;
  event.waitUntil(net.catch(() => {}));
  return Promise.race([
    net.catch(() => cached),
    new Promise(resolve => setTimeout(() => resolve(cached), timeoutMs))
  ]);
}

// מהמטמון מיד, ובמקביל מתעדכן ברקע
async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const net = fetch(request).then(res => {
    if (isOk(res)) cache.put(request, res.clone());
    return res;
  });
  if (cached) { event.waitUntil(net.catch(() => {})); return cached; }
  return net;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // הדף הראשי
  if (req.mode === 'navigate' && url.origin === self.location.origin && (url.pathname === '/' || url.pathname === '/portal.html')) {
    event.respondWith(networkFirst(event, req, '/', SHELL_CACHE, NAV_TIMEOUT_MS));
    return;
  }
  // נתוני הליגות והנתונים המרכזיים (בלי רענון "טרי" של מנהל)
  if (url.origin === self.location.origin && DATA_PATHS.includes(url.pathname) && !url.searchParams.has('fresh')) {
    event.respondWith(networkFirst(event, req, url.pathname, DATA_CACHE, DATA_TIMEOUT_MS));
    return;
  }
  // ספריות וגופנים חיצוניים
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(event, req));
    return;
  }
  // קבצים סטטיים של האתר
  if (url.origin === self.location.origin && (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/backgrounds/') || url.pathname.startsWith('/css/') || url.pathname.startsWith('/js/') || url.pathname === '/_next/image' || url.pathname === '/manifest.webmanifest' || url.pathname === '/apple-touch-icon.png' || url.pathname === '/og-1200x630.jpg')) {
    event.respondWith(staleWhileRevalidate(event, req));
  }
});

// ---- התראות (Web Push): תוצאה חדשה של "הקבוצה שלי". לחיצה פותחת את מרכז המשחק באתר ----
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  const title = d.title || 'כדורסל בכיסאות גלגלים';
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: '/icons/icon-192.png?v=3',
    badge: '/icons/icon-192.png?v=3',
    tag: d.tag || undefined,
    data: { url: d.url || '/' },
    dir: 'rtl',
    lang: 'he'
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of wins) {
      if (c.url.startsWith(self.location.origin)) {
        await c.focus();
        if ('navigate' in c) await c.navigate(url);
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
