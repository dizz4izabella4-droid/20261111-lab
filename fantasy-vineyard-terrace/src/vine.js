// 葡萄：切れ込みのある葉、房、ねじれた幹。1mぶんの生け垣を1単位にして、列に沿って並べる
import * as T from 'three';
import { rngOf, at, M } from './kit.js';
import { hAt } from './land.js';
import { vn } from './land.js';
import { Tri } from './flora.js';
const V = (x, y, z) => new T.Vector3(x, y, z), C = (c) => new T.Color(c);
// 葉の輪郭（中央の裂片からの角度°, 長さ）。細・中・粗の3段
const OUT = [[[0, .90], [6, .74], [12, .76], [19, .62], [26, .54], [34, .62], [42, .68], [54, .80], [62, .67], [71, .67], [82, .53], [93, .57], [108, .62], [122, .52], [146, .46], [170, .20]], [[0, .90], [13, .72], [27, .54], [54, .79], [83, .53], [110, .60], [160, .32]], [[0, .9], [58, .76], [125, .55]]];
// 付け根が原点、+Yへ伸びる。mid＝葉脈まわりの色、edge＝縁の色
export function lobed(lv, mid, edge, seed = 1, curl = .20) {
  const t = new Tri(), r = rngOf(seed), O = V(0, .14, .02), cm = C(mid), ce = C(edge), cv = cm.clone().lerp(C('#f6f0a0'), .22), P = [];
  const H = OUT[lv], full = [...H.slice(1).reverse().map(([a, l]) => [-a, l]), ...H];
  for (const [a, l] of full) { const q = a * Math.PI / 180, L = l * (1 + (r() - .5) * .10), rib = Math.min(Math.abs(a), Math.abs(Math.abs(a) - 55), Math.abs(Math.abs(a) - 112)); P.push([V(Math.sin(q) * L, .14 + Math.cos(q) * L, .02 + (rib > 9 ? .055 : -.02) * l - curl * L * L), rib < 9]); }
  for (let i = 0; i < P.length - 1; i++) { const [a, ra] = P[i], [b, rb] = P[i + 1]; if (lv === 0) { const m1 = O.clone().lerp(a, .5), m2 = O.clone().lerp(b, .5); m1.z += ra ? -.004 : .028; m2.z += rb ? -.004 : .028; const mm = cm.clone().multiplyScalar(.93), c1 = ra ? cv : mm, c2 = rb ? cv : mm; t.t(O, m2, m1, cv, c2, c1); t.t(m1, m2, b, c1, c2, rb ? cm : ce); t.t(m1, b, a, c1, rb ? cm : ce, ra ? cm : ce); } else t.t(O, b, a, cv, rb ? cm : ce, ra ? cm : ce); }
  if (lv === 0) t.t(V(-.012, 0, 0), V(.012, 0, 0), O, C('#b0703a'), C('#b0703a'), cv); return t;
}
// 秋の葉色［葉脈まわり, 縁, 出やすさ］
export const HUE = [['#b3c02c', '#cfc93a', 5], ['#8fae2c', '#bcc53c', 4], ['#dccb34', '#efc93a', 4], ['#e9c02e', '#e8952c', 2], ['#78992a', '#a5b636', 3], ['#d97e28', '#c4482a', .8], ['#b8472c', '#8f2c26', .35]];
const pick = (r, H = HUE) => { let s = r() * H.reduce((a, h) => a + h[2], 0); for (const h of H) if ((s -= h[2]) < 0) return h; return H[0]; };
const place = (p, n, spin, s) => { const m = M().lookAt(n, V(0, 0, 0), Math.abs(n.y) > .95 ? V(0, 0, 1) : V(0, 1, 0)); m.multiply(M().makeRotationZ(Math.PI + spin)); m.scale(V(s, s, s)); m.setPosition(p); return m; };
// 1mの生け垣。X＝列の向き、Y＝上。葉先は下、面は外と上を向く
function hedge(lv, seed, lite) {
  const t = new Tri(), r = rngOf(seed), w = C('#fff'), n = [[64, 38, 16], [34, 22, 12]][lite ? 1 : 0][lv], S = [[.225, .285, .46], [.28, .38, .52]][lite ? 1 : 0][lv], Q = HUE.map((h, i) => [lobed(lv, h[0], h[1], i + 1), lobed(lv, h[0], h[1], i + 21, .34)]);
  for (let i = 0; i < n; i++) { const x = (i + r()) / n * 1.12 - .56, u = r(), y = .54 + .92 * Math.pow(u, .85) + (r() < .22 ? r() * .30 : 0) - (r() < .12 ? .14 : 0), sd = i % 2 ? 1 : -1, k = Math.sin(Math.min(1, u * 1.05) * Math.PI) * .5 + .5, z = sd * (.05 + .20 * k * Math.sqrt(r())), h = HUE.indexOf(pick(r)), nn = V((r() - .5) * .9, .25 + u * .9 * r() + (u > .8 ? .6 : 0), sd * (.55 + r() * .5)).normalize(); t.add(Q[h][r() < .5 ? 0 : 1], place(V(x, y, z), nn, (r() - .5) * 1.5, S * (.68 + r() * .55)), w.clone().multiplyScalar((.70 + .34 * u) * (.92 + r() * .16))); }
  const d = C('#6f7a24'), e = C('#8f8c2c'); for (let i = 0; i < [16, 7, 4][lv]; i++) { const x = r() * 1.1 - .55, y = .62 + r() * .68, s = [.16, .24, .34][lv], a = r() * .8 - .4; t.t(V(x - s, y - s * .6, a * .1), V(x + s, y - s * .7, -a * .1), V(x + a * .2, y + s, 0), d, d, e); }
  if (lv === 2) { for (const q of [-.2, .28]) t.t(V(q - .04, 0, 0), V(q + .04, 0, 0), V(q, .75, 0), C('#5d4432')); }
  return t.geo((p, o) => { o.set(p.x * .15, (p.y - .95) * .9 + .28, p.z * 3.2).normalize(); return .52; });
}
// 房：粒を円錐に詰める。上の粒ほど明るく、粉をふいた青み
export function bunch(seed, lv) {
  const r = rngOf(seed), t = new Tri(), n = [48, 26, 1][lv]; const g = lv === 2 ? new T.IcosahedronGeometry(1, 1) : new T.IcosahedronGeometry(1, 1), p = g.attributes.position, a = V(), b = V(), c = V(), lo = C('#2f1c4c'), hi = C('#8b76c0'), wr = C('#5c2a58');
  const shade = (v, k) => lo.clone().lerp(wr, k).lerp(hi, Math.pow(Math.max(0, v.y * .55 + .45 + v.x * -.15), 1.6) * .85);
  const ball = (o, R, k, sy = 1) => { for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const s = (v) => V(o.x + v.x * R, o.y + v.y * R * sy, o.z + v.z * R); t.t(s(a), s(b), s(c), shade(a, k), shade(b, k), shade(c, k)); N.push(a.clone(), b.clone(), c.clone()); } }, N = [];
  if (lv === 2) ball(V(0, -.11, 0), .058, .2, 1.9); else for (let i = 0; i < n; i++) { const u = (i + .5) / n, y = -.018 - .20 * Math.pow(u, .85), R = .060 * Math.pow(1 - u * .88, .75) * (.45 + .55 * Math.min(1, u * 6)), q = i * 2.4; ball(V(Math.cos(q) * R, y + (r() - .5) * .01, Math.sin(q) * R), .0205 * (lv ? 1.32 : 1) * (.88 + r() * .24), r() * .7); }
  const o = t.geo(), nn = o.attributes.normal; N.forEach((v, i) => nn.setXYZ(i, v.x, v.y, v.z)); return o;
}
function trunk(seed, k, n) { // 古木の幹：根もとが太く、ねじれて針金へ
  const r = rngOf(seed), s = r() < .5 ? -1 : 1, c = new T.CatmullRomCurve3([V(-.12 * s, -.12, 0), V(-.10 * s, .10, .02), V(.02 * s, .27, -.03), V(-.02 * s, .43, .03), V(.13 * s, .57, .02), V(.32 * s, .66, 0), V(.52 * s, .70, 0)]), g = new T.TubeGeometry(c, n, 1, k), p = g.attributes.position, q = V(), v = V(), u = g.attributes.uv, col = [];
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const t = i / n, R = .052 * (1 - t * .72) + .035 * Math.exp(-t * 9); for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j, th = j / k * 6.283, b = 1 + .20 * Math.sin(th * 3 + t * 9) + .10 * Math.sin(th * 5 - t * 14); v.fromBufferAttribute(p, a).sub(q).multiplyScalar(R * b).add(q); p.setXYZ(a, v.x, v.y, v.z); u.setXY(a, j / k, t * .8); const e = .62 + .38 * Math.sin(th * 3 + t * 9) * .5 + .1; col.push(e, e * .84, e * .70); } }
  g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
export class Vines {
  constructor(lite) { this.lite = lite; this.near = lite ? 3 : 6.5; this.mid = lite ? 22 : 36; this.H = [0, 1, 2].map(lv => [0, 1, 2].map(s => hedge(lv, 40 + s + lv * 7, lite))); this.B = [bunch(5, lite ? 1 : 0), bunch(5, 1), bunch(5, 2)]; this.K = [trunk(3, lite ? 5 : 8, lite ? 9 : 18), trunk(4, 5, 8)]; this.cells = new Map(); this.seg = []; }
  // 列を並べる。支柱・針金・当たり判定もここで作る
  build(rows, kit, mats, scene, solids) {
    const r = rngOf(91), CELL = 7;
    for (const R of rows) { let run = null; for (const m of R.mods) {
      const s = .5 * m.l, y0 = hAt(m.x - m.dx * s, m.z - m.dz * s), y1 = hAt(m.x + m.dx * s, m.z + m.dz * s), y = (y0 + y1) / 2, sl = (y1 - y0) / m.l, hero = R.hero, h = (hero ? .98 : R.z === 'r' ? .84 + r() * .08 : R.z === 'm' ? .74 : typeof R.z === 'number' ? .80 + r() * .08 : .92 + r() * .10), fx = r() < .5 ? -1 : 1, fz = r() < .5 ? -1 : 1;
      const mt = M().set(m.dx * m.l * fx, 0, -m.dz * fz, m.x, sl * m.l * fx, h, 0, y - .03, m.dz * m.l * fx, 0, m.dx * fz, m.z, 0, 0, 0, 1);
      const a = vn(m.x * .16 + 3, m.z * .16), b = vn(m.x * .5 + 30, m.z * .5), tint = C('#ffffff').lerp(C(a > .5 ? '#ffd9a0' : '#d6e8b0'), Math.abs(a - .5) * 1.5).multiplyScalar(.90 + b * .20);
      const key = Math.floor(m.x / CELL) + ',' + Math.floor(m.z / CELL), c = this.cells.get(key) || this.cells.set(key, { h: [], g: [], t: [] }).get(key); c.h.push([mt, tint]);
      c.t.push([at(m.x - m.dx * .1, y - .02, m.z - m.dz * .1, Math.atan2(-m.dz, m.dx) + (r() < .5 ? Math.PI : 0) + (r() - .5) * .3, 0, 0, [1, .96 + r() * .1, 1]), C('#ffffff').multiplyScalar(.85 + r() * .3)]);
      const nb = hero ? 2 : r() < .75 ? 1 + (r() < .35) : 0; for (let i = 0; i < nb; i++) { const o = (i + .25 + r() * .5) / nb - .5, sd = hero ? (r() < .82 ? 1 : -1) : r() < .5 ? -1 : 1; c.g.push([at(m.x + m.dx * o + m.dz * sd * .17, y + sl * o + .60 + r() * .14, m.z + m.dz * o - m.dx * sd * .17, r() * 6, (r() - .5) * .2, 0, hero ? 1.12 + r() * .25 : .9 + r() * .25), C('#ffffff').multiplyScalar(.9 + r() * .3)]); }
      const post = m.i % 3 === (hero ? 1 : 0), px = m.x - m.dx * s, pz = m.z - m.dz * s; if (post) { const w = R.z === 'r' || R.z === 'm' || (R.z === 0) ? .055 : .042, q = hero ? .068 : w; kit.tube('wood', [[px, y0 - .2, pz], [px + (r() - .5) * .08, y0 + (1.42 + r() * .16) * h, pz + (r() - .5) * .08]], q, { k: hero ? 10 : 6, n: 1, taper: .9, color: '#9c8064', tone: .12 }); if (hero || R.z === 0) for (const h of [.72, 1.12]) for (let e = 0; e < (this.lite ? 1 : 3); e++) kit.lathe('plain', [[q + .010, -.008], [q + .017, 0], [q + .010, .008]], px, y0 + h + e * .017, pz, { seg: 9, color: '#8b6a45', uv: 'keep' }); }
      if (R.z === 'r' || R.z === 'm' || R.z === 0) for (const h of [.70, 1.10]) kit.tube('plain', [[px, y0 + h, pz], [m.x + m.dx * s, y1 + h, m.z + m.dz * s]], .0045, { k: 3, n: 1, color: '#6d5a45' });
      if (run && run.i === m.i - 1) solids.push([run.x, run.z, m.x, m.z, .16]); run = m; } }
    let id = 0; for (const c of this.cells.values()) { const v = id++ % 3; const mk = (L, geo, mat, sh) => { if (!L.length) return null; const me = new T.InstancedMesh(geo, mat, L.length); L.forEach(([m, k], i) => { me.setMatrixAt(i, m); me.setColorAt(i, k); }); me.castShadow = sh; me.receiveShadow = true; me.computeBoundingSphere(); scene.add(me); return me; };
      c.v = v; c.lv = 2; c.mh = mk(c.h, this.H[2][v], mats.vine, true); c.mt = mk(c.t, this.K[1], mats.bark, false); c.mg = mk(c.g, this.B[2], mats.grape, false); c.s = c.mh.boundingSphere; }
  }
  update(cam) { for (const c of this.cells.values()) { const d = Math.max(0, c.s.center.distanceTo(cam) - 4.2), f = c.lv; const lv = d < this.near + (f === 0 ? 1 : 0) ? 0 : d < this.mid + (f < 2 ? 1.5 : 0) ? 1 : 2; if (lv !== f) { c.lv = lv; c.mh.geometry = this.H[lv][c.v]; } c.mt.visible = lv < 2; c.mt.geometry = this.K[lv ? 1 : 0]; if (c.mg) { c.mg.visible = d < this.mid * .7; c.mg.geometry = this.B[d < 5 ? 0 : d < 14 ? 1 : 2]; } } }
}
