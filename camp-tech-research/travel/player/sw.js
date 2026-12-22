/* 旅プレイヤー実証のサービスワーカー。
 * 受け持ちは登録時の scope（= このファイルのある player/ フォルダ）だけ。
 * - scope の外の URL には respondWith しない（他の作品・本編のページや素材には一切手を出さない）
 * - 消すキャッシュは 'ctp-shell-' で始まる古い本体だけ。保存した景色（ctp-stage-）は自動では消さない
 * - 景色のファイルは「保存」したときだけキャッシュに入る（見ただけでは入れない）
 */
const SHELL_VERSION = '2026-12-22.public1';
const SHELL = 'ctp-shell-' + SHELL_VERSION;
const SHELL_FILES = [
  './', 'index.html', 'app.js', 'travel-core.js', 'offline.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/controls-v1.js',
  'stages/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // 1つでも取れなければ install 失敗 → 古い本体のまま動く
    await cache.addAll(SHELL_FILES.map((f) => new Request(new URL(f, self.registration.scope), { cache: 'reload' })));
    // 初回だけはすぐ有効にする。更新時は待機して、次に開いたときに切り替える（遊んでいる途中で本体を差し替えない）
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('ctp-shell-') && name !== SHELL) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function completeStageCaches() {
  const out = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith('ctp-stage-')) continue;
    const c = await caches.open(name);
    const id = name.replace(/^ctp-stage-/, '').replace(/-v[^-]+$/, '');
    if (await c.match(new URL('__ctp_complete__/' + id, self.registration.scope).href)) out.push(c);
  }
  return out;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const scope = self.registration.scope;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return; // 受け持ち外は素通し
  const url = new URL(req.url);
  const rel = url.href.slice(scope.length).split(/[?#]/)[0];

  // 目録：新しいものを優先、通信できなければ保存済み
  if (rel === 'stages/manifest.json') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) { const c = await caches.open(SHELL); await c.put(new URL('stages/manifest.json', scope).href, res.clone()); }
        return res;
      } catch {
        return (await caches.open(SHELL).then((c) => c.match(new URL('stages/manifest.json', scope).href))) || new Response('{"error":"offline"}', { status: 503, headers: { 'content-type': 'application/json' } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const shell = await caches.open(SHELL);
    // 本体ページは ?stage=…#… が付いていても同じ1枚
    const isPage = req.mode === 'navigate' || rel === '' || rel === 'index.html';
    const hit = isPage ? await shell.match(new URL('index.html', scope).href) : await shell.match(req.url);
    if (hit) return hit;
    for (const c of await completeStageCaches()) {
      const r = await c.match(req.url, { ignoreSearch: true });
      if (r) return r;
    }
    try {
      return await fetch(req);
    } catch {
      return new Response('offline: not saved', { status: 504, statusText: 'Offline (not saved)', headers: { 'x-ctp-offline': '1' } });
    }
  })());
});
