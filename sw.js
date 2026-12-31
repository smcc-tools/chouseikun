// 環境判定：テスト = /test/ 配下のSW
const IS_TEST = self.location.pathname.includes('/test/');
const CACHE_NAME = 'chouseikun-v7' + (IS_TEST ? '-test' : '');

// ── FCM（プッシュ通知）バックグラウンド受信 ──
importScripts('https://www.gstatic.com/firebasejs/11.8.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.8.1/firebase-messaging-compat.js');

// 共通プロジェクト chouseikun-tabel（Tabelと統合）
const FB_PROD = {
  apiKey: "AIzaSyB10T96ACZP9OZOZDOdoX0-jzNFhRmyQCs",
  authDomain: "chouseikun-tabel.firebaseapp.com",
  projectId: "chouseikun-tabel",
  storageBucket: "chouseikun-tabel.firebasestorage.app",
  messagingSenderId: "192636321656",
  appId: "1:192636321656:web:2c0c86a5bfa2fd39f1928d"
};
// test も同一の共通プロジェクトを使用
const FB_TEST = {
  apiKey: "AIzaSyB10T96ACZP9OZOZDOdoX0-jzNFhRmyQCs",
  authDomain: "chouseikun-tabel.firebaseapp.com",
  projectId: "chouseikun-tabel",
  storageBucket: "chouseikun-tabel.firebasestorage.app",
  messagingSenderId: "192636321656",
  appId: "1:192636321656:web:2c0c86a5bfa2fd39f1928d"
};
firebase.initializeApp((IS_TEST && FB_TEST.projectId !== 'REPLACE_ME') ? FB_TEST : FB_PROD);

try {
  const messaging = firebase.messaging();
  // data-only メッセージを受け取り、自前で通知を表示
  messaging.onBackgroundMessage(payload => {
    const d = payload.data || {};
    const title = d.title || '調整くん';
    self.registration.showNotification(title, {
      body: d.body || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { url: d.url || './' },
      tag: d.tag || 'chouseikun-notify'
    });
  });
} catch (e) { /* messaging非対応環境 */ }

// 通知クリックで該当URLを開く
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.openWindow(url));
});

self.addEventListener('install', e => {
  // 次に開くときの控えを先に取っておく（取れなくても導入は進める）
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.add(new Request('./', { cache: 'no-cache' }))).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ページ本体：前に受け取った控えですぐ開き、裏で新しい版を確かめて控えを差し替える。
// 新しい版が見つかったらページへ知らせる（触る前なら、その場で入れ替わる）。
const SHELL = new URL('./', self.location).pathname;

// このSWが受け持つページ本体か。本番のSWの範囲には /test/ も入るので、必ず場所が一致するものだけにする
function isShell(url) {
  return url.origin === self.location.origin && (url.pathname === SHELL || url.pathname === SHELL + 'index.html');
}

async function refreshShell(cache, saved, clientId) {
  // no-cache = 変わっていなければ中身は送られてこない（サーバに確かめるだけ）
  const res = await fetch(SHELL, { cache: 'no-cache' });
  if (!res.ok) return res;
  const [now, before] = await Promise.all([res.clone().text(), saved ? saved.text() : null]);
  if (now === before) return res;
  await cache.put(SHELL, res.clone());
  const client = before !== null && clientId ? await self.clients.get(clientId) : null;
  if (client) client.postMessage({ type: 'new-version' });
  return res;
}

async function openShell(e) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(SHELL);
  const fresh = refreshShell(cache, saved && saved.clone(), e.resultingClientId);
  if (!saved) return fresh;
  e.waitUntil(fresh.catch(() => {})); // 圏外なら控えのまま
  return saved;
}

// 画像など同じ場所のファイル：控えがあれば先に出し、裏で確かめて次から新しくする
async function openAsset(e) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match(e.request);
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await cache.put(e.request, res.clone());
    return res;
  });
  if (!saved) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return saved;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (e.request.mode === 'navigate') {
    if (isShell(url)) e.respondWith(openShell(e));
    return;
  }
  // Firebase などよそのサーバへの通信には関わらない
  if (url.origin === self.location.origin && /\.(png|jpg|jpeg|webp|svg|json)$/.test(url.pathname)) e.respondWith(openAsset(e));
});
