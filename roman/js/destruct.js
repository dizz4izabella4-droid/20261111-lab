// [Claude追記 2026-12-09] 構造物を壊す仕組み。
// 当たり判定の箱（{ b:[x0,y0,z0,x1,y1,z1] }）と見た目の部品（Mesh・InstancedMeshの1個）は、どこにもつながっていない。
// そこで読み込み時に、部品のワールドでの外形（軸平行の箱）が、どの当たり判定の箱の中に収まるかで対応を作る。
// 壊すときは、箱を当たり判定の配列から外し、対応する部品を隠す。元に戻すこともできる。
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _bb = new THREE.Box3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * owner（boxes 配列と group を持つ物：StructureCourse・Range）に、壊すための対応表を作る。
 * 1) 部品が1つの箱の中に収まる → その箱に付ける（収まる箱が複数なら、いちばん小さい箱）。
 * 2) 部品が複数の箱にまたがる（岩・リングの一片・残骸など。箱 BIG 個以下）→ 部品と箱をひとまとまりにし、どれか1つ壊れたら全部壊す。
 * 3) もっと大きい部品（コロニーの円筒など）は隠さない。その箱を壊したときは、黒い穴（溶けた縁つき）を置いて見せる。
 */
const BIG = 40;
export function indexVisuals(owner) {
  const boxes = owner.boxes, group = owner.group;
  group.updateMatrixWorld(true);
  const vis = new Map(), grp = new Map();
  const vol = (b) => (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);
  const fit = (bb) => {
    let best = null, bv = Infinity;
    for (const bx of boxes) {
      const b = bx.b, tol = 0.6 + 0.02 * Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
      if (bb.min.x < b[0] - tol || bb.min.y < b[1] - tol || bb.min.z < b[2] - tol || bb.max.x > b[3] + tol || bb.max.y > b[4] + tol || bb.max.z > b[5] + tol) continue;
      const v = vol(b); if (v < bv) { bv = v; best = bx; }
    }
    return best;
  };
  const overl = (bb) => boxes.filter(({ b }) => bb.min.x < b[3] - 0.1 && bb.max.x > b[0] + 0.1 && bb.min.y < b[4] - 0.1 && bb.max.y > b[1] + 0.1 && bb.min.z < b[5] - 0.1 && bb.max.z > b[2] + 0.1);
  const push = (bx, rec) => { let a = vis.get(bx); if (!a) vis.set(bx, a = []); a.push(rec); };
  let parts = 0, matched = 0, grouped = 0, big = 0;
  const place = (bb, rec) => {
    parts++;
    const bx = fit(bb); if (bx) { matched++; push(bx, rec); return; }
    const ov = overl(bb);
    if (!ov.length || ov.length > BIG) { big++; return; }
    grouped++;
    // 既存のまとまりと合流させる
    let g = { boxes: new Set(), recs: [] };
    const seen = new Set();
    for (const o of ov) { const h = grp.get(o); if (h && !seen.has(h)) { seen.add(h); for (const x of h.boxes) g.boxes.add(x); for (const r of h.recs) g.recs.push(r); } }
    for (const x of ov) g.boxes.add(x);
    g.recs.push(rec);
    for (const x of g.boxes) grp.set(x, g);
  };
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, _mi); if (_mi.elements[0] === 0 && _mi.elements[5] === 0 && _mi.elements[10] === 0) continue; // 既に隠れている
        _bb.copy(g.boundingBox).applyMatrix4(_m.multiplyMatrices(o.matrixWorld, _mi));
        place(_bb, { o, i, m: _mi.clone() });
      }
    } else {
      _bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      place(_bb, { o, i: -1 });
    }
  });
  owner.vis = vis; owner.grp = grp; owner.destroyed = []; owner.breaches = [];
  let noVis = 0; for (const bx of boxes) if (!vis.has(bx) && !grp.has(bx)) noVis++;
  owner.visStat = { boxes: boxes.length, parts, matched, grouped, bigParts: big, boxesShownAsHole: noVis };
  return owner.visStat;
}

/** [2026-12-10] 部品を隠す直前に呼ぶ（collapse.js の破片用）。onBreak(recs) */
export const breakHooks = { onBreak: null };
const broke = (recs) => { if (breakHooks.onBreak && recs && recs.length) breakHooks.onBreak(recs); };

const holeMat = new THREE.MeshBasicMaterial({ color: 0x020203 });
const rimMat = new THREE.LineBasicMaterial({ color: new THREE.Color(3.2, 1.1, 0.3) });
const unitBox = new THREE.BoxGeometry(1, 1, 1), unitEdges = new THREE.EdgesGeometry(unitBox);
function hide(recs, on) {
  for (const r of recs) {
    if (r.i < 0) r.o.visible = !on;
    else { r.o.setMatrixAt(r.i, on ? ZERO : r.m); r.o.instanceMatrix.needsUpdate = true; }
  }
}
function remove(owner, bx) {
  const k = owner.boxes.indexOf(bx); if (k < 0) return false;
  owner.boxes.splice(k, 1); owner.destroyed.push(bx); return true;
}

/** 箱を1つ壊す（当たり判定から外し、見た目を隠す）。まとまりなら全部。壊した箱の配列を返す */
export function destroyBox(owner, bx) {
  const g = owner.grp && owner.grp.get(bx);
  if (g) {
    const out = []; for (const x of g.boxes) if (remove(owner, x)) out.push(x);
    if (out.length) { broke(g.recs); hide(g.recs, true); }
    const own = owner.vis && owner.vis.get(bx); if (own) { broke(own); hide(own, true); }
    return out;
  }
  if (!remove(owner, bx)) return [];
  const recs = owner.vis && owner.vis.get(bx);
  if (recs) { broke(recs); hide(recs, true); }
  else { // 見た目が大きな1枚（円筒など）：黒い穴と赤熱した縁で、壊れた所を見せる
    const b = bx.b, m = new THREE.Mesh(unitBox, holeMat), e = new THREE.LineSegments(unitEdges, rimMat);
    for (const o of [m, e]) { o.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); o.scale.set(b[3] - b[0] + 0.4, b[4] - b[1] + 0.4, b[5] - b[2] + 0.4); owner.group.add(o); owner.breaches.push(o); }
  }
  return [bx];
}

/** 壊した箱を全部元に戻す */
export function restoreAll(owner) {
  owner._casc = false;   // [2026-12-10] 連鎖崩壊（collapse.js）を止め、丸ごと隠した部品を戻す
  if (owner._cHidden) { for (const o of owner._cHidden) o.visible = true; owner._cHidden.length = 0; }
  if (owner.breaches) { for (const o of owner.breaches) owner.group.remove(o); owner.breaches.length = 0; }
  if (!owner.destroyed || !owner.destroyed.length) return;
  for (const bx of owner.destroyed) {
    owner.boxes.push(bx);
    const recs = owner.vis && owner.vis.get(bx); if (recs) hide(recs, false);
    const g = owner.grp && owner.grp.get(bx); if (g) hide(g.recs, false);
  }
  owner.destroyed.length = 0;
}

/** 線分（P から単位方向 D、区間 [s0,s1]）と、半径 R だけ太らせた箱が交わるか。交われば入口の距離、外れれば Infinity */
export function beamHitsBox(P, D, s0, s1, R, b) {
  let t0 = s0, t1 = s1;
  for (let a = 0; a < 3; a++) {
    const o = a === 0 ? P.x : a === 1 ? P.y : P.z, d = a === 0 ? D.x : a === 1 ? D.y : D.z;
    const lo = b[a] - R, hi = b[a + 3] + R;
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return Infinity; continue; }
    let u = (lo - o) / d, v = (hi - o) / d; if (u > v) { const t = u; u = v; v = t; }
    if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return Infinity;
  }
  return t0;
}
