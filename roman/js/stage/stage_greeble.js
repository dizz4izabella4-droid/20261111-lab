// [2026-12-17] G47 greeble：船体の平らな面に、重ならない小さな箱（点検口・配電箱・換気口のふた）を並べる（G46 D2・I2・A2・M2）。
// 並びは Gemini の js/stage/g47/greeble_layout.js（決まった種から毎回同じ並び）。1 つの面の組＝InstancedMesh 1 つ（描画 1 回）。
// 面は { o:[x,y,z] 中心, u:[..] 横向き, n:[..] 外向き, w, h, seed, density, minSize, maxSize, depthMin, depthK }。v＝n×u。箱は面から外へ depthMin＋sz×depthK だけ出る。
import { greebleLayout } from './g47/greeble_layout.js';

export const GREEBLE_TIER = Object.freeze({
  pc: Object.freeze({ densityK: 1.0 }),
  phone: Object.freeze({ densityK: 0.45 }),
});

/** 面の並びを全部まとめて返す（試験用にも使う）。[{ pos:[x,y,z], quat:[x,y,z,w], size:[sx,sy,depth] }] */
export function layoutPanels(THREE, panels, opts = {}) {
  const k = (opts.phone ? GREEBLE_TIER.phone : GREEBLE_TIER.pc).densityK;
  const out = [];
  const U = new THREE.Vector3(), N = new THREE.Vector3(), V = new THREE.Vector3(), O = new THREE.Vector3();
  const basis = new THREE.Matrix4(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (const p of panels) {
    U.fromArray(p.u).normalize(); N.fromArray(p.n).normalize(); V.crossVectors(N, U).normalize(); O.fromArray(p.o);
    basis.makeBasis(U, V, N); qb.setFromRotationMatrix(basis);
    const parts = greebleLayout({ w: p.w, h: p.h, seed: p.seed | 0, density: (p.density ?? 0.3) * k, minSize: p.minSize ?? 2.5, maxSize: p.maxSize ?? 7 });
    const dk = p.depthK ?? 0.3;
    for (const g of parts) {
      const d = (p.depthMin ?? 0) + g.sz * dk;
      qr.setFromAxisAngle(N.set(0, 0, 1), g.rot); q.multiplyQuaternions(qb, qr);
      N.fromArray(p.n).normalize();
      const pos = O.clone().addScaledVector(U, g.x).addScaledVector(V, g.y).addScaledVector(N, d * 0.5);
      out.push({ pos: pos.toArray(), quat: q.toArray(), size: [g.sx, g.sy, d] });
    }
  }
  return out;
}

/** 面の組から InstancedMesh を 1 つ作る。並びが空なら null */
export function buildGreebles(THREE, panels, material, opts = {}) {
  const list = layoutPanels(THREE, panels, opts);
  if (!list.length) return null;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  mesh.name = opts.name || 'g47_greebles';
  mesh.castShadow = !opts.phone; mesh.receiveShadow = true;
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    mesh.setMatrixAt(i, m4.compose(p.fromArray(g.pos), q.fromArray(g.quat), s.fromArray(g.size)));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.userData.greebleGeo = geo;   // 呼んだ側で捨てる
  return mesh;
}
