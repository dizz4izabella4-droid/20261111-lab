// 小分け先読み：裏の処理で作った形を、1コマに少しずつ画面側へ移す。遠くなった組は描画側の記憶だけを放す
import * as T from 'three';
export async function pack(name) { // 画像などの荷物。1枚版では埋め込み、分割版では packs/ から読む
  const el = document.getElementById('pack-' + name); if (el) { const v = JSON.parse(el.textContent); return v; }
  window.RW_PACK ??= {}; if (!RW_PACK[name]) await new Promise((ok, ng) => { const s = document.createElement('script'); s.src = `packs/${name}.js`; s.onload = ok; s.onerror = () => ng(new Error(name + ' を読み込めませんでした')); document.head.append(s); }); const v = RW_PACK[name]; delete RW_PACK[name]; return v;
}
let W = null, seq = 0; const wait = new Map();
export async function build(what, lite) {
  if (W === null) try { const src = await pack('worker'); W = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); W.onmessage = (e) => { const p = wait.get(e.data.id); wait.delete(e.data.id); e.data.err ? p[1](new Error(e.data.err)) : p[0](e.data.r); }; W.onerror = (e) => { for (const p of wait.values()) p[1](new Error('裏の処理：' + e.message)); wait.clear(); W = false; }; } catch (e) { W = false; console.warn(e); }
  const local = async () => { const m = await import('./builder.js'); return (what === 'road' ? m.buildRoad : m.buildTown)(lite); }; if (!W) return local();
  const id = ++seq; try { return await new Promise((ok, ng) => { wait.set(id, [ok, ng]); W.postMessage({ id, what, lite }); }); } catch (e) { console.warn('裏の処理が使えないので、画面側で作ります', e); return local(); }
}
export function revive(p, mats) { // 配列→メッシュ
  const geo = p.geos.map((g) => { const o = new T.BufferGeometry(); for (const [k, [a, n]] of Object.entries(g.attrs)) o.setAttribute(k, new T.BufferAttribute(a, n)); if (g.index) o.setIndex(new T.BufferAttribute(g.index, 1)); return o; });
  return p.list.map((e) => { const S = new T.Sphere(new T.Vector3(...e.sph), e.sph[3]); let m; if (e.inst) { m = new T.InstancedMesh(geo[e.geo], mats[e.mat], 0); m.count = e.inst.n; m.instanceMatrix = new T.InstancedBufferAttribute(e.inst.m, 16); if (e.inst.c) m.instanceColor = new T.InstancedBufferAttribute(e.inst.c, 3); m.boundingSphere = S; } else { m = new T.Mesh(geo[e.geo], mats[e.mat]); geo[e.geo].boundingSphere = S; } m.name = e.name; m.castShadow = e.cast; m.receiveShadow = e.recv; m.matrixAutoUpdate = false; m.userData = { hi: geo[e.geo], lo: e.lo >= 0 ? geo[e.lo] : null, c: S.center, r: S.radius }; return m; });
}
// 1組＝いっしょに出し入れするメッシュ。q は「まだ描画側へ送っていない」もの
export class Group {
  constructor(name, scene, cam, meshes) { Object.assign(this, { name, scene, cam, meshes, q: [], live: new Set(), on: false }); for (const m of meshes) { m.visible = false; if (!m.parent) scene.add(m); } }
  want(on, x, z) { if (on === this.on) return; this.on = on; if (on) this.q = this.meshes.filter(m => !this.live.has(m)).sort((a, b) => dist(b, x, z) - dist(a, x, z)); else { this.q = []; const g = new Set(); for (const m of this.live) { m.visible = false; m.userData.live = false; g.add(m.userData.hi || m.geometry); if (m.userData.lo) g.add(m.userData.lo); if (m.isInstancedMesh) m.dispose(); } g.forEach(q => q.dispose()); this.live.clear(); } }
  step(R) { const m = this.q.pop(); if (!m) return false; m.visible = true; warm(R, this.scene, this.cam, m); m.userData.live = true; this.live.add(m); return true; }
  get done() { return this.on && !this.q.length; }
}
const dist = (m, x, z) => { const c = m.userData.c || m.position; return Math.hypot(c.x - x, c.z - z); };
export function warm(R, scene, cam, m) { // 見える前に、画面の隅の1画素へ描いて送っておく（本番の描画がすぐ上書きする）
  const all = scene.children, fc = m.frustumCulled, su = R.shadowMap.needsUpdate; scene.children = all.filter(c => c.isLight || c === m || c.isObject3D && c.type === 'Object3D'); m.frustumCulled = false; R.shadowMap.needsUpdate = false; R.setScissor(0, 0, 1, 1); R.setScissorTest(true); R.render(scene, cam); if (m.userData.lo) { m.geometry = m.userData.lo; R.render(scene, cam); m.geometry = m.userData.hi; } R.setScissorTest(false); scene.children = all; m.frustumCulled = fc; R.shadowMap.needsUpdate = su;
}
