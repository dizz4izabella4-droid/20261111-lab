// 植物：藤の房・羽状の葉・つる・花。すべて形で作る（透過の板を使わない）
import * as T from 'three';
import { rngOf, at, M } from './kit.js';
const V = (x, y, z) => new T.Vector3(x, y, z), C = (c) => new T.Color(c);
class Tri { // 色つき三角形の束
  constructor() { this.p = []; this.c = []; this.n = null; }
  t(a, b, c, ca, cb = ca, cc = ca) { this.p.push(...a.toArray(), ...b.toArray(), ...c.toArray()); for (const q of [ca, cb, cc]) this.c.push(q.r, q.g, q.b); }
  add(o, m, k) { const v = V(); for (let i = 0; i < o.p.length; i += 3) { v.set(o.p[i], o.p[i + 1], o.p[i + 2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(o.c[i] * k.r, o.c[i + 1] * k.g, o.c[i + 2] * k.b); } }
  geo(soft) { // soft(p)→外向きの法線を混ぜて、塊としての陰影を出す
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    if (soft) { const n = g.attributes.normal, p = g.attributes.position, a = V(), b = V(), o = V(); for (let i = 0; i < n.count; i++) { a.fromBufferAttribute(n, i); b.fromBufferAttribute(p, i); const k = soft(b, o); if (a.dot(o) < 0) a.negate(); a.lerp(o, k).normalize(); n.setXYZ(i, a.x, a.y, a.z); } }
    return g;
  }
}
// 葉1枚：付け根が原点、+Yへ伸びる。中央脈で折れる
function leaf(L, w, fold, droop, c, hi, lo = false) {
  const t = new Tri(), row = lo ? [[0, 0], [.45, 1], [1, 0]] : [[0, 0], [.22, .72], [.5, 1], [.78, .62], [1, 0]];
  const P = row.map(([y, k]) => { const Y = y * L, z = -droop * y * y; return [V(-k * w / 2, Y, z + fold * k), V(0, Y, z), V(k * w / 2, Y, z + fold * k)]; });
  const cm = C(hi), ce = C(c), tip = ce.clone().multiplyScalar(.93);
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], e = i > 1 ? tip : ce;
    if (i > 0) { t.t(a[0], a[1], b[1], e, cm, cm); t.t(a[1], a[2], b[1], cm, e, cm); }
    if (i < P.length - 2) { t.t(a[0], b[1], b[0], e, cm, e); t.t(a[2], b[2], b[1], e, e, cm); } }
  return t;
}
function floret(lo) { // 蝶形花：旗弁＋翼弁＋竜骨弁。+Zが外向き
  const t = new Tri(), pale = C('#fbf4ff'), mid = C('#ead6fd'), rim = C('#dabcfa'), keel = C('#b58aec'), deep = C('#9a68dd');
  const pts = lo ? [[-.8, 0], [-.85, .6], [0, 1.08], [.85, .6], [.8, 0]] : [[-.62, -.1], [-1, .42], [-.55, 1.0], [0, 1.08], [.55, 1.0], [1, .42], [.62, -.1]];
  const o = V(0, 0, .06), P = pts.map(([x, y]) => V(x * .5, y * .5, .10 - .22 * Math.abs(x) * .6 + (y > .9 ? -.08 : .04)));
  for (let i = 0; i < P.length - 1; i++) t.t(o, P[i + 1], P[i], pale, i % 2 ? mid : rim, i % 2 ? rim : mid);
  const a = V(0, .02, .12), b = V(0, -.46, .34);
  if (lo) { t.t(a, V(-.2, -.2, .3), b, keel, keel, deep); t.t(a, b, V(.2, -.2, .3), keel, deep, keel); }
  else { for (const s of [-1, 1]) { t.t(a, V(s * .27, -.10, .30), b, mid, keel, deep); t.t(a, V(s * .13, -.30, .16), b, keel, deep, deep); } }
  return t;
}
function raceme(seed, n, lo) { // 房：長さ1で-Yへ。上は開いた淡い花、先は濃いつぼみ
  const r = rngOf(seed), t = new Tri(), f = [floret(lo)], w = C('#ffffff');
  const top = C('#fff6ff'), mid = C('#ecd6ff'), tip = C('#b68cf2'), k = C();
  const bend = (r() - .5) * .10, bz = (r() - .5) * .10;
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, y = -Math.pow(u, .92) * .97 - .02, a = i * 2.39996 + r() * .5;
    const R = (.125 * Math.pow(1 - u, .55) + .012) * (u < .08 ? .75 : 1) * (.85 + r() * .3), s = (.112 * (1 - u) + .040) * (.86 + r() * .28) * (lo ? 1.2 : 1);
    if (u < .5) k.lerpColors(top, mid, u / .5); else k.lerpColors(mid, tip, (u - .5) / .5);
    k.multiplyScalar(.88 + r() * .2);
    t.add(f[0], at(Math.cos(a) * R + bend * y * y, y + (r() - .5) * .02, Math.sin(a) * R + bz * y * y, Math.PI / 2 - a + (r() - .5) * .5, .25 + (r() - .5) * .5 + u * .35, (r() - .5) * .6, s), k);
  }
  if (!lo) { const g = C('#8f9a4a'); t.t(V(-.004, .02, 0), V(.004, .02, 0), V(bend, -.95, bz), g); }
  return t.geo((p, o) => { o.set(p.x - bend * p.y * p.y, .10, p.z - bz * p.y * p.y).normalize(); return .55; });
}
function sprig(seed, lo) { // 藤の羽状複葉を数本束ねた枝先
  const r = rngOf(seed), t = new Tri(), w = C('#fff');
  const cols = ['#d6e060', '#bed256', '#ebea76', '#a8c44e'];
  for (let q = 0; q < (lo ? 3 : 4); q++) {
    const yaw = q / 4 * 6.283 + r() * 1.2, up = .15 + r() * .7, L = .34 + r() * .16, m0 = at(0, 0, 0, yaw, 0, 0), n = lo ? 3 : 4;
    for (let i = 0; i <= n; i++) { const u = (i + .6) / (n + .6), y = Math.sin(up) * u * L - u * u * .14, z = Math.cos(up) * u * L;
      for (const s of i === n ? [0] : [-1, 1]) {
        const lf = leaf((.17 - .03 * Math.abs(u - .5)) * (.85 + r() * .3), .068, .012, .035, cols[(r() * 4) | 0], '#f3f5a8', lo);
        const m = m0.clone().multiply(at(0, y, z, s * 1.05 + (r() - .5) * .3, 1.25 + r() * .5, 0)); t.add(lf, m, w); } }
  }
  return t.geo((p, o) => { o.set(p.x, .22 + p.y * .6, p.z).normalize(); return .45; });
}
function cluster(seed, n, size, R, cols, hi, lo) { // 外(+Z)を向いた葉のまとまり
  const r = rngOf(seed), t = new Tri(), w = C('#fff');
  for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), q = Math.sqrt((i + .3) / n) * R, L = size * (.75 + r() * .5);
    const lf = leaf(L, L * .62, L * .09, L * .22, cols[(r() * cols.length) | 0], hi, lo);
    t.add(lf, at(Math.cos(a) * q, Math.sin(a) * q, .03 + r() * .06 + (R - q) * .35, 0, 0, 0).multiply(at(0, 0, 0, (r() - .5) * .9, .35 + r() * .55, a - Math.PI / 2 + (r() - .5))), w); }
  return t.geo((p, o) => { o.set(p.x * 1.5, p.y * 1.5 + .04, .22).normalize(); return .5; });
}
function clump(seed, n, lo) { // 樹冠の葉塊（球状）
  const r = rngOf(seed), t = new Tri(), w = C('#fff'), cols = ['#ffffff', '#e6efc8', '#fdf7c9', '#cfdcae'];
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.4 + r() * .6, q = Math.sqrt(1 - y * y), R = .62 + r() * .42;
    t.add(leaf(.36, .23, .05, .10, cols[(r() * 4) | 0], '#ffffff', true), at(Math.cos(a) * q * R, y * R, Math.sin(a) * q * R, r() * 6.28, r() * 3, r() * 3), w); }
  return t.geo((p, o) => { o.copy(p).normalize(); return .72; });
}
function flower(n, L, w, c, e, heart, cup = .35) {
  const t = new Tri(), k = C('#fff');
  for (let i = 0; i < n; i++) { const p = leaf(L, w, .06 * L, -.18 * L, c, e, false); t.add(p, at(0, 0, 0, 0, 0, i / n * 6.283).multiply(at(0, 0, .0, 0, cup, 0)), k); }
  const h = C(heart), s = L * .16; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = (i + 1) / 5 * 6.283; t.t(V(Math.cos(a) * s, Math.sin(a) * s, L * .12), V(Math.cos(b) * s, Math.sin(b) * s, L * .12), V(0, 0, L * .26), h); }
  return t.geo((p, o) => { o.set(p.x, p.y, L * .9).normalize(); return .5; });
}
function rose(c, d) { const t = new Tri(), k = C('#fff'); for (let l = 0; l < 3; l++) for (let i = 0; i < 5; i++) { const p = leaf(.062 - l * .014, .062 - l * .012, .006, -.02, c, d, true); t.add(p, at(0, 0, l * .008, 0, 0, i / 5 * 6.283 + l * .6).multiply(at(0, 0, 0, 0, .35 + l * .45, 0)), k); } return t.geo((p, o) => { o.set(p.x, p.y, .05).normalize(); return .5; }); }
function mophead(n) { // あじさいの毬
  const t = new Tri(), r = rngOf(5), cs = ['#dcd8ff', '#cdc4fb', '#e6e0ff', '#c2b8f6', '#d9c8fb'].map(C);
  for (let i = 0; i < n; i++) { const y = 1 - 1.55 * (i + .5) / n, a = i * 2.4, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q);
    const m = M().lookAt(d, V(0, 0, 0), V(0, 1, .01)).setPosition(d.clone().multiplyScalar(.125 + r() * .012)), z = r() * 3, c = cs[(r() * 5) | 0], e = c.clone().multiplyScalar(.8), s = .042;
    const f = new Tri(); for (let j = 0; j < 4; j++) { const b = j * 1.5708 + z, x = Math.cos(b), yy = Math.sin(b); f.t(V(0, 0, 0), V((x + yy * .62) * s, (yy - x * .62) * s, .006), V(x * s * 1.25, yy * s * 1.25, .002), e, c, c); f.t(V(0, 0, 0), V(x * s * 1.25, yy * s * 1.25, .002), V((x - yy * .62) * s, (yy + x * .62) * s, .006), e, c, c); }
    t.add(f, m, C('#fff')); }
  return t.geo((p, o) => { o.copy(p).normalize(); return .7; });
}
function lavender(seed, lo) { // 茎1本＋穂
  const r = rngOf(seed), t = new Tri(), g = C('#7f9a5a'), cs = ['#7a58c9', '#9270dc', '#6445b4', '#a98be6'].map(C);
  t.t(V(-.006, 0, 0), V(.006, 0, 0), V(0, .62, 0), g); t.t(V(0, 0, -.006), V(0, 0, .006), V(0, .62, 0), g);
  const n = lo ? 9 : 20; for (let i = 0; i < n; i++) { const u = i / n, y = .54 + u * .28, a = i * 2.4, R = .026 * (1 - u * .6), s = .026 * (1 - u * .45) * (lo ? 1.5 : 1), c = cs[(r() * 4) | 0], x = Math.cos(a) * R, z = Math.sin(a) * R; t.t(V(x - z * .7, y, z + x * .7), V(x + z * .7, y, z - x * .7), V(x * 1.7, y + s * 1.5, z * 1.7), c, c, c.clone().multiplyScalar(1.25)); t.t(V(x * 1.6, y - s * .3, z * 1.6), V(x - z * .5, y + s, z), V(x + z * .5, y + s, z), c); }
  for (let i = 0; i < 3; i++) { const a = r() * 6.28, L = .22 + r() * .16, x = Math.cos(a), z = Math.sin(a); t.t(V(-z * .008, 0, x * .008), V(z * .008, 0, -x * .008), V(x * L * .5, L, z * L * .5), C('#8ea572')); }
  return t.geo((p, o) => { o.set(p.x * 4, .4, p.z * 4).normalize(); return .5; });
}
function petalGeo() { const t = new Tri(), c = C('#fff'); t.t(V(-.5, 0, 0), V(0, .12, -.5), V(.5, 0, 0), c); t.t(V(-.5, 0, 0), V(.5, 0, 0), V(0, .12, .6), c); return t.geo(); }

export class Flora {
  constructor(lite) {
    this.lite = lite; this.r = rngOf(2026); this.list = {}; this.geo = Flora.shapes(lite); this.geoLo = lite ? this.geo : Flora.shapes(true); this.lod = [];
  }
  static shapes(lo) {
    const G = ['#86ad4d', '#709a45', '#9dbf57', '#608840'];
    const g = { sprig0: sprig(3, lo), sprig1: sprig(8, lo), ivy0: cluster(4, lo ? 7 : 11, .135, .2, G, '#b4d070', lo), ivy1: cluster(9, lo ? 6 : 9, .15, .18, G, '#b4d070', lo), bush: cluster(12, lo ? 7 : 12, .115, .17, ['#76a850', '#92bd5a', '#66984a', '#a9cb66'], '#bedb7c', lo),
      clump: clump(6, lo ? 34 : 80), white: flower(6, .098, .062, '#fffdf6', '#fff6da', '#f0c23c'), white2: flower(5, .064, .058, '#ffffff', '#f3f3ff', '#f0d060'), violet: flower(5, .05, .05, '#9a86ee', '#c0b2ff', '#f3df7a'), rose: rose('#f090a8', '#fbc4cc'), hydr: mophead(lo ? 26 : 52), lav: lavender(2, lo), petal: petalGeo() };
    for (let i = 0; i < 5; i++) g['rac' + i] = raceme(20 + i, lo ? 44 : 62 + i * 3, lo);
    return g;
  }
  put(kind, m, color = '#ffffff', j = .06) { const c = C(color); if (j) { const k = 1 + (this.r() - .5) * 2 * j; c.multiplyScalar(k); c.r *= 1 + (this.r() - .5) * j; } (this.list[kind] ??= []).push([m, c]); }
  raceme(x, y, z, L, w = 1) { this.put('rac' + ((this.r() * 5) | 0), at(x, y, z, this.r() * 6.28, (this.r() - .5) * .12, (this.r() - .5) * .12, [L * .92 * w, L, L * .92 * w]), '#ffffff', .07); }
  sprig(x, y, z, s = 1, c = '#ffffff', tilt = .5) { this.put('sprig' + ((this.r() * 2) | 0), at(x, y, z, this.r() * 6.28, (this.r() - .5) * tilt, (this.r() - .5) * tilt, s), c, .12); }
  face(kind, p, n, s, c, j = .1) { const q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize()); const roll = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), this.r() * 6.28); this.put(kind, M().compose(p, q.multiply(roll), V(s, s, s)), c, j); }
  // 丸い茂み：中心・半径
  bush(x, y, z, rx, ry, rz, o = {}) {
    const n = Math.round((o.n || 46) * (rx * ry + rz * ry + rx * rz) / .25 * (this.lite ? .62 : 1));
    for (let i = 0; i < n; i++) { const v = 1 - 1.55 * this.r(), a = this.r() * 6.283, q = Math.sqrt(1 - v * v), d = V(Math.cos(a) * q, v, Math.sin(a) * q), k = (.74 + this.r() * .30) * (1 + .13 * Math.sin(a * 3 + x * 5) * q + .10 * Math.sin(v * 6 + z * 3)), p = V(x + d.x * rx * k, y + d.y * ry * k, z + d.z * rz * k); if (p.y < .03) continue; const nn = V(d.x / rx, d.y / ry + .5, d.z / rz).normalize(); this.face('bush', p, nn, .9 * (o.s || 1), T.MathUtils.lerp(.55, 1, (k - .74) / .30) > .7 ? (o.leaf || '#ffffff') : '#8aa07a'); }
    for (const [kind, m, s] of o.fl || []) for (let i = 0; i < m; i++) { const v = 1 - 1.35 * this.r(), a = this.r() * 6.283, q = Math.sqrt(1 - v * v), d = V(Math.cos(a) * q, v, Math.sin(a) * q), p = V(x + d.x * rx * 1.16, y + d.y * ry * 1.16 + .02, z + d.z * rz * 1.16); if (p.y < .05) continue; if (kind === 'hydr') this.put('hydr', at(p.x, p.y, p.z, this.r() * 6.28, d.z * .6, -d.x * .6, s * (.85 + this.r() * .35)), '#ffffff', .08); else this.face(kind, p, d.add(V(0, .45, 0)), s * (.8 + this.r() * .5), '#ffffff', .05); }
  }
  // 壁を這うつる。f=壁の座標系（正面+z）
  vine(kit, f, x, w, h, o = {}) {
    const r = this.r, stems = o.stems || 3, dens = (o.dens || 1) * (this.lite ? .6 : 1), y0 = o.y0 || 0, tr = f.clone();
    const N = V(0, 0, 1).transformDirection(tr);
    for (let i = 0; i < stems; i++) {
      let px = x + (i - (stems - 1) / 2) * .10, py = y0, a = (i - (stems - 1) / 2) / stems * (o.fan ?? 1.1) + (r() - .5) * .2; const pts = [[px, py, .05]], H = h * (.72 + r() * .3);
      while (py < y0 + H) { a += (r() - .5) * .75; a *= .86; const st = .26; px += Math.sin(a) * st + ((o.fan ?? 1.1) < .6 ? (x - px) * .22 : 0) + (i - (stems - 1) / 2) * w / stems / (H / st) * .8; py += Math.cos(a) * st; pts.push([px, py, .045 + r() * .03]); }
      const wp = pts.map(p => V(...p).applyMatrix4(tr)); if (wp.length > 2) kit.tube('wood', wp, .020 * (o.thick || 1), { taper: .35, k: 5, color: '#8a6a4c' });
      for (let k = 1; k < pts.length; k++) {
        const u = k / pts.length, spread = w * .30 * (o.fan === 0 ? .7 : (1.15 - Math.abs(u - .55) * .9)), m = Math.max(1, Math.round(dens * (2.2 + r() * 3.2)));
        for (let q = 0; q < m; q++) { const g = (r() + r() - 1) * spread, gy = (r() - .5) * .34; if (r() < (o.gap ?? .16)) continue; const p = V(pts[k][0] + g, Math.max(.06, pts[k][1] + gy), .075 + r() * .07).applyMatrix4(tr); const nn = N.clone().add(V((r() - .5) * .8, r() * .7, (r() - .5) * .5)); this.face(r() < .5 ? 'ivy0' : 'ivy1', p, nn, (.62 + r() * .5) * (o.size || 1), o.leaf || (r() < .3 ? '#fff6c0' : '#ffffff'), .16);
          if (o.fl && r() < o.fr) this.face(o.fl, p.clone().addScaledVector(N, .09), nn, o.fs || 1, '#ffffff', .08); }
      }
    }
  }
  lavender(x, y, z, R, n, s = 1) { const m = this.lite ? n * .6 : n; for (let i = 0; i < m; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / m), t = q * .62; this.put('lav', at(x + Math.cos(a) * q * R * .5, y, z + Math.sin(a) * q * R * .5, 0, Math.sin(a) * t, -Math.cos(a) * t, s * (.8 + this.r() * .4)), '#ffffff', .1); } }
  tree(kit, x, z, h, R, o = {}) {
    const r = this.r, c = o.c || '#a9c948', y = h - R * (o.tall || .8); kit.tube('wood', [[x, 0, z], [x + .1 * R, h * .3, z], [x - .08 * R, h * .6, z + .05], [x, h * .9, z]], o.tr || .05 * h, { taper: .3, color: '#8c6b4d', k: 7 });
    const n = Math.round((o.n || 46) * (this.lite ? .7 : 1)), s = o.s || R * .30; for (let i = 0; i < n; i++) { const v = 1 - 1.75 * (i + .5) / n, a = i * 2.4 + r() * .5, q = Math.sqrt(Math.max(0, 1 - v * v)), k = .62 + r() * .40, lit = .74 + .30 * (v * .5 + .5) + (r() - .5) * .1; const col = C(c).multiplyScalar(lit); this.put('clump', at(x + Math.cos(a) * q * R * k, y + v * R * (o.tall || .8) * k, z + Math.sin(a) * q * R * k, r() * 6, r() * 6, 0, s * (.8 + r() * .5)), col, .08); }
  }
  cypress(x, z, h) { for (let i = 0; i < 26; i++) { const u = i / 26, R = Math.sin(Math.pow(u, .7) * 3.0) * h * .10 + .06; for (let k = 0; k < 2; k++) { const a = i * 2.4 + k * 3; this.put('clump', at(x + Math.cos(a) * R * .5, u * h * .94 + .3, z + Math.sin(a) * R * .5, a, 0, 0, [R * .9, h * .055, R * .9]), '#5f8a45', .1); } } }
  // 種類×8m四方ごとに分け、画面外は描かず、遠い区画は軽い形へ差し替える
  build(mats, scene) {
    const CELL = 8, p = V();
    for (const [k, l] of Object.entries(this.list)) {
      const mat = k.startsWith('rac') ? mats.raceme : k === 'petal' ? mats.petal : mats.foliage, cells = new Map();
      for (const e of l) { p.setFromMatrixPosition(e[0]); const c = k === 'petal' ? 0 : Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(e); }
      for (const q of cells.values()) {
        const me = new T.InstancedMesh(this.geo[k], mat, q.length); q.forEach(([m, c], i) => { me.setMatrixAt(i, m); me.setColorAt(i, c); });
        me.castShadow = !['petal', 'white', 'white2', 'violet', 'rose'].includes(k); me.receiveShadow = true; me.name = k; me.computeBoundingSphere(); scene.add(me); this.lod.push([me, this.geo[k], this.geoLo[k]]);
      }
    }
  }
  update(cam) { for (const [me, hi, lo] of this.lod) { const s = me.boundingSphere, d = s.center.distanceTo(cam) - Math.min(4, s.radius); const far = me.geometry === lo ? d > 9.2 : d > 10.2; me.geometry = far ? lo : hi; } }
}
