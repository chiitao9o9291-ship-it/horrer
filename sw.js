/* ==========================================================================
 * 毎日かんたん性格診断 - Service Worker (完全オフライン対応 / 共存安全設計)
 * --------------------------------------------------------------------------
 * ・同一ドメイン配下の他ゲームのキャッシュを絶対に消さないよう、
 *   固有プレフィックス「daily-check-」のキャッシュのみを管理します。
 * ・GitHub Pagesのサブディレクトリ環境向けに相対パス(./)で定義しています。
 * ========================================================================== */

/** このゲーム専用のキャッシュ名プレフィックス（他ゲームと衝突させない） */
const CACHE_PREFIX = 'daily-check-';

/** 現在のキャッシュバージョン（更新時はここを v2, v3... に変更） */
const CACHE_VERSION = 'v1';

/** 使用するキャッシュ名 */
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

/** オフライン動作用に事前キャッシュする全アセット（相対パス） */
const PRECACHE_URLS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icon.svg',
];

/**
 * インストール時処理：
 * 必要ファイルをすべてキャッシュし、待機せず即座に有効化(skipWaiting)する。
 */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

/**
 * アクティベート時処理：
 * 「daily-check-」で始まる古いキャッシュのみを削除し、他ゲームのキャッシュは保持する。
 * その後 clients.claim() で開いているタブへ即座に反映する。
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

/**
 * フェッチ時処理（キャッシュ優先・オフラインフォールバック付き）：
 * 同一オリジンかつこのService Workerのスコープ内のGETリクエストのみ処理する。
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // GET以外のリクエストは対象外
  if (request.method !== 'GET') {
    return;
  }

  // スコープ外（同一ドメイン配下の別ゲームなど）は一切干渉しない
  const scopeUrl = self.registration.scope;
  if (!request.url.startsWith(scopeUrl)) {
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request)
        .then((networkResponse) => {
          // 正常な同一オリジンレスポンスのみこのゲームのキャッシュに保存
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // オフライン時のページ遷移はキャッシュ済みの index.html へフォールバック
          if (request.mode === 'navigate') {
            return caches.match('./index.html').then((fallback) => fallback || caches.match('./'));
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        });
    })
  );
});
