// [2026-12-17] 同じ画像を何度も読み込まないための小さな入れ物。
// 同じ URL は 1 回だけ読み、呼んだ側には clone を渡す（clone は元の画像を共有するので、デコードも GPU への転送も 1 回で済む。
// repeat・offset・colorSpace などは clone ごとに自由に変えてよい）
import * as THREE from 'three';
const cache = new Map();
export function loadShared(url, onLoad) {
  let e = cache.get(url);
  if (!e) {
    e = { tx: null, cb: [] }; cache.set(url, e);
    new THREE.TextureLoader().load(url, (tx) => { e.tx = tx; const cb = e.cb.splice(0); for (const f of cb) f(tx.clone()); });
  }
  if (e.tx) onLoad(e.tx.clone()); else e.cb.push(onLoad);
}
