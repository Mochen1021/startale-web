/* StarTale PWA Service Worker v11.7.1 (Build 214) */
const CACHE_NAME = 'startale-pwa-v11.7.1-214';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function fetchWithTimeout(req, ms) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(req, { signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 带版本号的合并 JS 包 & 图标：本地缓存优先（第二次打开 0ms 秒开）
  if (/bundle-(?:core|extra)-\d+\.js$|\.(?:png|webmanifest)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      const fresh = await fetch(req);
      if (fresh && fresh.ok) {
        const c = await caches.open(CACHE_NAME);
        c.put(req, fresh.clone()).catch(() => {});
      }
      return fresh;
    })());
    return;
  }

  // HTML / CSS：2.5 秒网络优先，慢网或离线秒退缓存
  event.respondWith((async () => {
    const cached = await caches.match(req);
    try {
      const fresh = await fetchWithTimeout(req, cached ? 2500 : 15000);
      if (fresh && fresh.ok) {
        const c = await caches.open(CACHE_NAME);
        c.put(req, fresh.clone()).catch(() => {});
      }
      return fresh;
    } catch (err) {
      if (cached) return cached;
      if (req.mode === 'navigate') {
        const fb = await caches.match('./index.html');
        if (fb) return fb;
      }
      throw err;
    }
  })());
});
