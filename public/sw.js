/* 離線快取（報告第 3 項）：只快取同源 GET。
 * - 頁面、version.json、manifest：網路優先，離線才用上次的備份（確保有網路時永遠拿到最新版）
 * - 其餘（建置後檔名帶雜湊的 assets、字型、圖示）：快取優先，檔名換了就是新檔
 * 資料（學生名單等）完全不經過這裡：它們存在使用者選的資料夾，不走網路。 */
const CACHE = 'eah-runtime-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const networkFirst = async (req) => {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(req)) || (req.mode === 'navigate' ? await cache.match(self.registration.scope) : undefined);
    if (hit) return hit;
    throw err;
  }
};

const cacheFirst = async (req) => {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const shell = req.mode === 'navigate' || /\/(version\.json|manifest\.webmanifest)$/.test(url.pathname);
  e.respondWith(shell ? networkFirst(req) : cacheFirst(req));
});
