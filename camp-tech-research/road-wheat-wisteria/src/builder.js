// 裏の処理（Worker）で、街道と白石中庭の形を作って小分けに返す。使えない環境では同じ関数を画面側で呼ぶ
import * as T from 'three';
import { init, patches } from './ground.js'; import { buildLand, hAt, HGrid } from 'road:land'; import { U as RU } from 'road:mats'; import { Kit as RK } from 'road:kit'; import { Stones } from 'road:stone'; import { Flora as RF } from 'road:flora'; import { fence } from 'road:mill'; import { signs } from 'road:world';
import { buildCourt } from 'court:court'; import { HAND, dressRoad, dressTown, courtShell } from './dress.js';
const stub = new Proxy({}, { get: (_, k) => ({ stub: k }) });
function pack(meshes, lod) { // 網の目を、材質の名前つきの配列へ
  const geos = [], gid = new Map(), G = (g) => { if (gid.has(g)) return gid.get(g); const o = { attrs: {}, index: g.index ? g.index.array : null }; for (const [k, a] of Object.entries(g.attributes)) o.attrs[k] = [a.array, a.itemSize]; geos.push(o); gid.set(g, geos.length - 1); return geos.length - 1; };
  const list = meshes.map((m) => { if (!m.boundingSphere && m.isInstancedMesh) m.computeBoundingSphere(); if (!m.isInstancedMesh) m.geometry.computeBoundingSphere(); const s = m.isInstancedMesh ? m.boundingSphere : m.geometry.boundingSphere, L = lod(m); return { mat: m.material.stub, geo: G(m.geometry), lo: L ? G(L) : -1, name: m.name, inst: m.isInstancedMesh ? { n: m.count, m: m.instanceMatrix.array, c: m.instanceColor?.array } : null, cast: m.castShadow, recv: m.receiveShadow, sph: [s.center.x, s.center.y, s.center.z, s.radius] }; });
  return { geos, list };
}
export function buildRoad(lite) {
  const t0 = performance.now(), G = init(lite), land = buildLand(lite), tiles = patches(lite, hAt), t1 = performance.now(), scene = new T.Scene(), kit = new RK(), st = new Stones(lite), f = new RF(lite);
  dressRoad({ T, kit, st, f, land, hAt, lite, fence, ...signs(kit, st.solids) }); st.build(stub, scene, kit); kit.build(stub, scene, { cell: 32 }); f.build(stub, scene);
  const names = new Map(Object.entries(f.geo).map(([k, g]) => [g, k])); scene.children.forEach(m => { m.name ||= names.get(m.geometry) || 'stone'; });
  return { ...pack(scene.children, (m) => m.name === 'clump' ? f.geo.clumpM : null), tiles, quads: G.quads, grid: [G.nx, G.nz], H: HGrid, splat: RU.uSplat.value.image.data, uH: RU.uH.value.image.data, solids: st.solids, hand: HAND.splice(0), ms: [t1 - t0, performance.now() - t1] };
}
export function buildTown(lite) {
  const t0 = performance.now(), w = buildCourt(lite, (k, f, r, circ, T, at) => { courtShell(k, at); dressTown({ k, f, r, circ, T, at, lite, solids: k.solids }); }), scene = new T.Scene(); w.k.build(stub, scene, { glass: false, flag: false }); w.f.build(stub, scene); const lo = new Map(w.f.lod.map(([m, , l]) => [m, l]));
  const c = w.mask.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width * 4, flip = new Uint8Array(d.length); for (let j = 0; j < c.height; j++) flip.set(d.subarray(j * W, (j + 1) * W), (c.height - 1 - j) * W);
  return { ...pack(scene.children, (m) => lo.get(m)), mask: [flip, c.width, c.height], solids: w.solids, fountain: w.fountain.toArray(), hand: HAND.splice(0), ms: [performance.now() - t0] };
}
export const buffers = (o, s = new Set()) => { const go = (v) => { if (ArrayBuffer.isView(v)) s.add(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(o); return [...s]; };
