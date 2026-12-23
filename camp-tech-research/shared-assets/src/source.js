// バイト列の入手口：端末に保存した控え（Cache API）→ 通信。どちらも SHA-256 を照合し、合わない物は渡さない。
export const CACHE = 'sharedAssets.blob'; // 4サイトが同じ保存領域なので作品名を頭に付ける
const hex = (b) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
export const canVerify = () => !!globalThis.crypto?.subtle;
const sum = async (b) => (canVerify() ? hex(await crypto.subtle.digest('SHA-256', b)) : null); // 使えない環境では照合なし（stat.unverified に数える）
const nap = (ms, sig) => new Promise((a, b) => { const t = setTimeout(a, ms); sig?.addEventListener('abort', () => { clearTimeout(t); b(new DOMException('取り消し', 'AbortError')); }, { once: true }); });

export function createSource({ base = 'assets/', persist = true, tries = 3, wait = 250, fetcher = (u, o) => fetch(u, o), log = () => {} } = {}) {
  const stat = { net: 0, netBytes: 0, cache: 0, cacheBytes: 0, corrupt: 0, retries: 0, unverified: 0, putFail: 0 }; let box = null, gone = null;
  const open = async () => { if (!persist || !globalThis.caches) return null; try { return (box ??= await caches.open(CACHE)); } catch { persist = false; return null; } };
  const url = (a) => new URL(base + a.file, globalThis.location?.href || 'http://x/').href;
  async function ok(b, a) { const h = await sum(b); if (h === null) { stat.unverified++; return b.byteLength === a.bytes; } return h === a.sha256; }
  async function get(a, sig) {
    const c = await open(), u = url(a);
    if (c) try { const r = await c.match(u); if (r) { const b = await r.arrayBuffer(); if (await ok(b, a)) { stat.cache++; stat.cacheBytes += b.byteLength; return b; } stat.corrupt++; log('corrupt', { from: 'cache', file: a.file }); await c.delete(u); } } catch (e) { log('cache-error', { msg: String(e) }); }
    let err; for (let k = 0; k < tries; k++) {
      if (k) { stat.retries++; await nap(wait * 2 ** (k - 1), sig); }
      try {
        const r = await fetcher(u, { signal: sig, cache: !persist ? 'no-store' : k ? 'reload' : 'default' }); // 2回目からはブラウザの控えも疑う
        if (r.status === 404 || r.status === 410) { gone?.(a); throw Object.assign(new Error('配信から消えています ' + a.file), { gone: true }); }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = await r.arrayBuffer(); stat.net++; stat.netBytes += b.byteLength;
        if (!(await ok(b, a))) { stat.corrupt++; log('corrupt', { from: 'net', file: a.file }); throw new Error('中身がハッシュと合いません ' + a.file); }
        if (c) c.put(u, new Response(b.slice(0), { headers: { 'content-type': 'application/octet-stream' } })).catch(() => { stat.putFail++; }); // 満杯などで保存できなくても続ける
        return b;
      } catch (e) { if (e.name === 'AbortError') throw e; err = e; if (e.gone) break; }
    } throw err;
  }
  // 目録に載っていない控えを捨てる。1つ前の版が使う分は残す（古い画面を開いたままの人と、戻す時のため）
  async function sweep(m) { const c = await open(); if (!c) return 0; const keep = new Set([...Object.values(m.assets), ...Object.values(m.sections).map((s) => s.pack), ...Object.values(m.resident)].map((a) => a.sha256.slice(0, 16)).concat((m.previous?.keep || []).map((h) => h.slice(0, 16)))); let n = 0; for (const r of await c.keys()) { const h = r.url.match(/\.([0-9a-f]{16})\.\w+$/)?.[1]; if (h && !keep.has(h)) { await c.delete(r); n++; } } return n; }
  return { get, sweep, stat, onGone: (f) => (gone = f), clear: () => { box = null; return globalThis.caches?.delete(CACHE); } };
}
export const SCHEMA = 'camp-shared-assets/1';
export function checkManifest(m) { // 壊れた目録で走り出さない
  if (m?.schema !== SCHEMA) throw new Error('目録の形式が違います: ' + m?.schema); for (const [k, s] of Object.entries(m.sections)) for (const id of s.need) if (!/^[0-9a-f]{64}$/.test(m.assets[id]?.sha256 || '')) throw new Error(`区画${k}の部品 ${id} が目録にありません`); return m;
}
// 目録だけは名前が変わらないので毎回サーバーへ確かめる。つながらなければ最後に成功した目録で続ける
export async function loadManifest(u, { persist = true } = {}) {
  const key = new URL('manifest.last', location.href).href; let c = null; try { c = persist && globalThis.caches ? await caches.open(CACHE) : null; } catch {}
  try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); const t = await r.text(), m = checkManifest(JSON.parse(t)); c?.put(key, new Response(t)).catch(() => {}); return { m, from: 'net' }; }
  catch (e) { const r = await c?.match(key); if (!r) throw e; return { m: checkManifest(await r.json()), from: 'last' }; }
}
