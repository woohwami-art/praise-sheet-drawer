/* 물댐 찬양 v6.9 — Service Worker (오프라인 앱 셸 · 지연 업데이트) */
const CACHE_NAME = 'praise-sheet-pwa-v6.9-1';

/* 프리캐시 목록: 앱 셸(index/manifest/privacy) 4 + 아이콘 5 + 파비콘 1 = 10개 · 내장 악보 이미지 0장 */
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './privacy.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png',
  './favicon.ico'
];

/* install: 앱 셸만 캐시한다. self.skipWaiting()을 부르지 않는다 → 새 버전은 '대기(waiting)' 상태로 머물다가
   사용자가 앱의 '새 버전 준비됨 · 업데이트' 알림을 누를 때만 SKIP_WAITING 메시지를 받아 활성화한다. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS.map((u) => new Request(u, { cache: 'reload' }))))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* activate: 이전 캐시(v5.1~v6.8 · 악보 이미지 포함)를 모두 삭제하고 열린 페이지를 바로 제어 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* fetch: 동일 오리진 GET은 cache-first (오프라인에서도 앱 셸이 열림) */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* v6.0~v6.9: 예전 내장 악보 경로(/sheets/…)는 공개 배포물에서 제거됐다 — 브라우저 HTTP 캐시에 남은 사본도 내보내지 않는다 */
  if (/\/sheets\//.test(url.pathname)) {
    event.respondWith(new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match(request, { ignoreSearch: true })
        .then((hit) => hit || caches.match('./index.html'))
        .then((hit) => hit || fetch(request))
    );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
