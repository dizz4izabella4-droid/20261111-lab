// オフライン保存（ページ側）。サービスワーカーは player/ の中だけを受け持つ。
// 「この場所を保存」を押したときだけ、その景色のファイルを全部そろえて保存する。
// 目録（manifest.json）の version と sha256 が全部一致したときだけ「保存済み」の印を付ける。
export const CACHE_PREFIX = 'ctp-';              // この実証のキャッシュだけを触る（同じサイトの他作品のキャッシュは消さない）
export const stageCacheName = (id, version) => `${CACHE_PREFIX}stage-${id}-v${version}`;
export const COMPLETE_KEY = '__ctp_complete__';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function stageStatus(env, manifest, id) {
  const info = manifest.stages[id];
  if (!info || !env.caches) return { state: 'none' };
  const names = (await env.caches.keys()).filter((n) => n.startsWith(`${CACHE_PREFIX}stage-${id}-v`));
  const want = stageCacheName(id, info.version);
  for (const n of names) {
    const c = await env.caches.open(n);
    const mark = await c.match(env.resolveUrl(COMPLETE_KEY + '/' + id));
    if (!mark) continue;
    const m = await mark.json();
    if (n === want && m.version === info.version) return { state: 'saved', bytes: m.bytes, savedAt: m.savedAt };
    return { state: 'old', bytes: m.bytes, version: m.version };
  }
  return { state: 'none' };
}

export async function saveStage(env, manifest, id, onProgress = () => {}) {
  const info = manifest.stages[id];
  if (!info) throw new Error('目録にない場所です');
  const name = stageCacheName(id, info.version);
  const cache = await env.caches.open(name);
  let bytes = 0;
  try {
    for (const [i, f] of info.files.entries()) {
      onProgress(i, info.files.length, f.url);
      const url = env.resolveUrl(f.url);
      const res = await env.fetch(url, { cache: 'reload' });
      if (!res.ok) throw new Error(`${f.url} を取得できませんでした（${res.status}）`);
      const body = await res.clone().arrayBuffer();
      if (body.byteLength !== f.bytes) throw new Error(`${f.url} の大きさが目録と違います`);
      const sum = hex(await env.crypto.subtle.digest('SHA-256', body));
      if (sum !== f.sha256) throw new Error(`${f.url} の中身が目録と違います（版ずれ）`);
      await cache.put(url, res);
      bytes += body.byteLength;
    }
    // 全部そろってから印を付ける（途中までの状態を「保存済み」にしない）
    await cache.put(env.resolveUrl(COMPLETE_KEY + '/' + id), new env.Response(JSON.stringify({ id, version: info.version, bytes, savedAt: new Date().toISOString() }), { headers: { 'content-type': 'application/json' } }));
  } catch (e) {
    await env.caches.delete(name); // 半端な保存は残さない
    throw e;
  }
  // 新しい版がそろってから、同じ場所の古い版を消す
  for (const n of await env.caches.keys()) {
    if (n.startsWith(`${CACHE_PREFIX}stage-${id}-v`) && n !== name) await env.caches.delete(n);
  }
  onProgress(info.files.length, info.files.length, '');
  return { bytes };
}

export async function deleteStage(env, id) {
  for (const n of await env.caches.keys()) if (n.startsWith(`${CACHE_PREFIX}stage-${id}-v`)) await env.caches.delete(n);
}
