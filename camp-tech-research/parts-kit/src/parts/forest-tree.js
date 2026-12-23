// 「王道の森」v2 の木2種（幹の形2段・葉の付く位置）。葉の板の曲げ方は元の頂点シェーダー sprayV を同じ式でCPUへ移した
import * as T from 'three';
import { rngOf } from '../vendor/wheat/kit.js';
const V = (x, y, z) => new T.Vector3(x, y, z), fract = (x) => x - Math.floor(x);
export function decode(buf, meta) {
  const A = (C, [o, n]) => new C(buf, o, n), out = {};
  for (const [k, e] of Object.entries(meta)) out[k] = { name: k, h: e.h, r: e.r, ps: e.ps, ss: e.ss, ns: e.ns, p: A(Int16Array, e.p), n: A(Int8Array, e.n), uv: A(Int16Array, e.uv), i: [A(Uint16Array, e.i0), A(Uint16Array, e.i1)], sp: A(Int16Array, e.sp), sq: A(Int8Array, e.sq), sa: A(Uint8Array, e.sa) };
  return out;
}
export function woodGeo(d, lod, s = 1) {
  const n = d.p.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 3), W = new Float32Array(n), C = new Float32Array(n * 3).fill(1); for (let i = 0; i < n * 3; i++) { P[i] = d.p[i] * d.ps * s; U[i] = d.uv[i] / 1500; } for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) N[i * 3 + k] = Math.max(-1, d.n[i * 4 + k] / 127); W[i] = Math.max(-1, d.n[i * 4 + 3] / 127); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv3', new T.BufferAttribute(U, 3)); g.setAttribute('bw', new T.BufferAttribute(W, 1)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(d.i[lod], 1)); return g;
}
const CELL = [0, 4, 8, 13]; // 葉の絵のマス：ナラ／広葉／針葉／若木
// 葉：keep=残す割合。減らした分だけ1枚を大きくする（元作品と同じ指数）
export function sprays(d, keep, s, seed) {
  const r = rngOf(seed), id = Array.from({ length: d.ns }, (_, i) => i); for (let i = d.ns - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[id[i], id[j]] = [id[j], id[i]]; }
  const hue = r() * .7, grow = Math.pow(keep, -.42) * (keep < .5 ? 1.03 : 1), // 3%は切替時の痩せを埋める今回の調整
     cy = d.h * s * .55, L = []; for (const i of id.slice(0, Math.max(8, d.ns * keep | 0))) { const p = V(d.sp[i * 4], d.sp[i * 4 + 1], d.sp[i * 4 + 2]).multiplyScalar(d.ss * s), o = V(p.x, (p.y - cy) * 1.15, p.z); o.divideScalar(Math.max(.2, o.length())); const kd = d.sa[i * 4 + 1]; L.push({ p, q: new T.Quaternion(d.sq[i * 4] / 127, d.sq[i * 4 + 1] / 127, d.sq[i * 4 + 2] / 127, d.sq[i * 4 + 3] / 127).normalize(), size: d.sa[i * 4] / 200 * s * grow, cell: CELL[kd], ao: d.sa[i * 4 + 2] / 255, r: d.sa[i * 4 + 3] / 255, hue: Math.min(1, hue + r() * .45), o }); }
  return L;
}
export function sprayGeo(L, seg, cards = 2) {
  const P = [], N = [], U = [], C = [], I = [], q = V(), n = V(), t = V();
  for (const a of L) for (let c2 = 0; c2 < cards; c2++) for (let j = 0, b = P.length / 3; j <= seg; j++) { for (const px of [-.5, .5]) { const py = j / seg, r = a.r, sg = r > .5 ? 1 : -1, cr = .16 + .20 * fract(r * 7); q.set(px, py, -cr * py * py + .05 * sg * Math.sin(py * 5) - px * px * .7); n.set(1.4 * px, 2 * cr * py, 1).normalize();
      if (c2) { const an = 1.15 + .5 * r, co = Math.cos(an), si = Math.sin(an); q.set(q.x * co + q.z * si, q.y * .92, -q.x * si + q.z * co); n.set(n.x * co + n.z * si, n.y, -n.x * si + n.z * co); }
      q.multiplyScalar(a.size).applyQuaternion(a.q).add(a.p); n.applyQuaternion(a.q); if (n.dot(a.o) < 0) n.negate(); n.lerp(a.o, .72).normalize(); P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z);
      let cell = a.cell; if (cell < 8) cell = Math.floor(cell / 4) * 4 + (cell + c2 * 2 + Math.floor(r * 3.99)) % 4; const fx = fract(r * 3 + c2 * .5) > .5 ? 1 : -1, ux = px * fx + .5; U.push((cell % 4 + ux * .985 + .0075) * .25, 1 - (Math.floor(cell / 4) + (1 - py) * .985 + .0075) * .5);
      const ao = .62 + .5 * a.ao, h = a.hue; C.push(ao * (.94 + .38 * h), ao * (.92 + .16 * h), ao * (.80 + .10 * h)); }
    if (j < seg) { const i = b + j * 2; I.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export const LOD = [{ wood: 0, keep: 1, seg: 3 }, { wood: 1, keep: .45, seg: 1 }, { wood: 1, keep: .16, seg: 1 }]; // 近・中・遠（元作品の減らし方を3段に区切った）
