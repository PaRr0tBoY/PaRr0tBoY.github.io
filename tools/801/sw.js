/* 801 刷题 · 离线缓存：只缓存静态资源与已审核内容包，不触碰 IndexedDB */
const CACHE = '801-study-tool-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
    )).then(() => self.clients.claim()),
  );
});

function cachePut(req, res) {
  if (res && res.status === 200 && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then((cache) => cache.put(req, copy));
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 内容包与入口页必须拿到最新版本：网络优先，离线时回退缓存。
  // 带哈希的构建产物保持缓存优先，避免每次刷新都重新下载。
  const fresh = req.mode === 'navigate' || url.pathname.includes('/content/');
  event.respondWith(
    fresh
      ? fetch(req, { cache: 'no-store' }).then((res) => cachePut(req, res)).catch(() => caches.match(req).then((c) => c || Response.error()))
      : caches.match(req).then((cached) => cached || fetch(req).then((res) => cachePut(req, res))),
  );
});

/* 更新时只替换静态缓存；IndexedDB 中的作答、笔记、收藏与会话由应用自己迁移，不在此清理 */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
