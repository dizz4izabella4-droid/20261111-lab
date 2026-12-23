// 海辺の松。針葉の房をつけた小枝の塊（パッド）を1単位にして、距離で3段に作り分ける
import * as T from 'three';
import { rngOf, at } from './kit.js';
import { hAt, sAt, vn, pathNear, TREES, headH } from './land.js';
import { WATER } from './mats.js';
import { Tri } from './flora.js';
const V = (x, y, z) => new T.Vector3(x, y, z), C = (c) => new T.Color(c), W1 = C('#fff');
const N0 = [C('#3a6224'), C('#48722a'), C('#325720')], N1 = [C('#8fb544'), C('#a8c44e'), C('#769f3c'), C('#c4d25e')];
function pad(seed, lv, lite) { // 小枝の束：中心から外上へ反る小枝に、針葉を先向きのブラシ状につける。中心が原点、半径およそ0.36。奥は濃い緑の葉で埋めて透けを防ぐ
  const t = new Tri(), r = rngOf(seed), ns = [15, 10, 7][lv], nn = [lite ? 14 : 17, 12, 7][lv], nc = [30, 18, 11][lv], w = [.0050, .0074, .0165][lv], bark = C('#7a5a42'), dk = [C('#2e5220'), C('#3f6a28')];
  for (let i = 0; i < nc; i++) { const a = i * 2.4 + r(), q = Math.sqrt((i + .3) / nc) * .20, y = (r() - .5) * .10 - q * .10, L = .10 + r() * .05, b = a + (r() - .5) * 1.4, W = [.0034, .0058, .017][lv], o = V(Math.cos(a) * q, y, Math.sin(a) * q), e = V(o.x + Math.cos(b) * L, y + (r() - .25) * .09, o.z + Math.sin(b) * L); t.t(V(o.x - Math.sin(b) * W, y, o.z + Math.cos(b) * W), V(o.x + Math.sin(b) * W, y + .012, o.z - Math.cos(b) * W), e, dk[0], dk[0], dk[1]); }
  for (let i = 0; i < ns; i++) { const a = i * 2.4 + r() * .7, q = Math.sqrt((i + .4) / ns), low = i % 4 === 3, dx = Math.cos(a), dz = Math.sin(a), o = V(dx * q * .10, (low ? -.07 : .0) + (r() - .5) * .05, dz * q * .10), LS = .13 + .08 * q + r() * .05, rise = low ? .05 : .62 - .42 * q + r() * .25, ax = V(dx * (.25 + q), rise, dz * (.25 + q)).normalize(), P = (u) => V(o.x + ax.x * LS * u, o.y + ax.y * LS * u + .035 * u * u, o.z + ax.z * LS * u), tp = P(1); if (lv === 0) t.t(V(o.x - dz * .0035, o.y, o.z + dx * .0035), V(o.x + dz * .0035, o.y, o.z - dx * .0035), tp, bark);
    const s = V(0, 1, 0).cross(ax).normalize(), u = ax.clone().cross(s), sh = (low ? .72 : 1) * (.86 + r() * .26);
    for (let k = 0; k < nn; k++) { const v = (k + .5) / nn, b = k * 2.4 + r() * .8, sp = .98 - .62 * v + (r() - .5) * .22, d = ax.clone().multiplyScalar(Math.cos(sp)).addScaledVector(s, Math.sin(sp) * Math.cos(b)).addScaledVector(u, Math.sin(sp) * Math.sin(b)), L = (.086 + r() * .040) * [1, 1.08, 1.24][lv], m = P(.22 + .80 * v), e = m.clone().addScaledVector(d, L), n = V(d.z + .3, .2, -d.x).normalize().multiplyScalar(w), c0 = N0[(r() * 3) | 0], c1 = N1[(r() * 4) | 0].clone().multiplyScalar(sh * (.62 + .30 * v + .30 * Math.max(0, d.y)));
      t.t(m.clone().add(n), m.clone().sub(n), e, c0, c0, c1); } }
  return t.geo((p, o) => { o.set(p.x * 1.5, .32 + p.y, p.z * 1.5).normalize(); return .72; });
}
function farPine(seed, n) { // 遠くの松（高さ1）
  const t = new Tri(), r = rngOf(seed), tr = C('#8d6b56'); t.t(V(-.014, 0, 0), V(.014, 0, 0), V(.03, .8, 0), tr); t.t(V(0, 0, -.014), V(0, 0, .014), V(.03, .8, 0), tr);
  for (let i = 0; i < n; i++) { const a = i * 2.4, u = i / n, y = .46 + .50 * u, q = (.27 - .20 * u * u) * Math.sqrt(r() * .9 + .1), x = .03 + Math.cos(a) * q, z = Math.sin(a) * q, s = .11 + r() * .05, m = at(x, y, z, r() * 6.3, (r() - .5) * .7, (r() - .5) * .7), lo = C('#3f6a2a'), hi = C(r() < .5 ? '#7fa03c' : '#94b045'), v = [V(-s, -.02, -s * .5), V(s * .3, -.03, -s), V(s, -.02, s * .4), V(-s * .3, -.03, s), V(0, .055, 0)].map(q => q.applyMatrix4(m)); for (let k = 0; k < 4; k++) t.t(v[k], v[(k + 1) % 4], v[4], lo, lo, hi); }
  return t.geo((p, o) => { o.set(p.x * 3, (p.y - .5) * 1.8, p.z * 3).normalize(); return .7; });
}
function ball(seed, N) { // 岬の丸い木（高さ1）
  const t = new Tri(), r = rngOf(seed); for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, a = i * 2.4, q = Math.sqrt(1 - y * y), s = .24, m = at(Math.cos(a) * q * .36, .5 + y * .40, Math.sin(a) * q * .36, r() * 6, r() * 3, r() * 3), c = C(['#4d7634', '#608a3c', '#426b30'][(r() * 3) | 0]).multiplyScalar(.75 + .4 * (y * .5 + .5)), v = [V(-s, -s * .4, 0), V(s * .3, -s, 0), V(s, s * .4, 0), V(-s * .3, s, 0)].map(q => q.applyMatrix4(m)); t.t(v[0], v[1], v[2], c); t.t(v[0], v[2], v[3], c); } return t.geo((p, o) => { o.set(p.x * 3, (p.y - .45) * 2, p.z * 3).normalize(); return .9; }); }
export class Grove {
  constructor(kit, scene, mats, land, lite) {
    this.g = [0, 1, 2].map(lv => [0, 1].map(s => pad(3 + s * 8, lv, lite))); this.cells = new Map(); this.solids = []; const r = this.r = rngOf(905); this.lite = lite; this.kit = kit;
    TREES.forEach((t, i) => this.pine(t, i));
    this.limbs();
    this.swaps = []; for (const [, c] of this.cells) for (const s of [0, 1]) { const l = c[s]; if (!l.length) continue; const me = new T.InstancedMesh(this.g[0][s], mats.canopy, l.length); l.forEach(([m, q], i) => { me.setMatrixAt(i, m); me.setColorAt(i, q); }); me.computeBoundingSphere(); scene.add(me); this.swaps.push([me, s]); }
    const inst = (mat, g, L, CELL, cast) => { const cells = new Map(); for (const e of L) { const k = Math.floor(e[0] / CELL) + ',' + Math.floor(e[1] / CELL); (cells.get(k) || cells.set(k, []).get(k)).push(e); } for (const l of cells.values()) { const me = new T.InstancedMesh(g, mat, l.length); l.forEach(([x, y, z, w, h, q], i) => { me.setMatrixAt(i, at(x, y, z, r() * 6.28, 0, 0, [w, h, w])); me.setColorAt(i, C('#fff').multiplyScalar(q)); }); me.castShadow = !!cast; me.computeBoundingSphere(); scene.add(me); } };
    // 内陸の松林
    const A = [], N = lite ? 900 : 2400; for (let i = 0; i < 40000 && A.length < N; i++) { const a = r() * 6.283, q = 40 + Math.pow(r(), .8) * 430, x = Math.sin(a) * q, z = -Math.cos(a) * q - 20, s = sAt(x, z); if (s < 44 || z < -470 || pathNear(x, z)[0] < 32 || vn(x / 46 + 9, z / 46) < .40 + (z < -60 ? .06 : 0)) continue; if (z < -60 && s < 62) continue; const h = 8 + r() * 6; A.push([x, hAt(x, z) - .2, z, h * (.95 + r() * .35), h, .8 + r() * .35]); }
    inst(mats.leafy, farPine(5, lite ? 20 : 34), A, 130);
    // 岬の林
    const B = [], Y = []; for (let i = 0; i < 60000 && B.length < (lite ? 900 : 2200); i++) { const x = -520 + r() * 830, z = -1240 + r() * 760, y = headH(x, z); if (y < WATER + 6 || vn(x / 34, z / 34 + 4) < .54) continue; const e = 6, sl = Math.hypot(headH(x + e, z) - y, headH(x, z + e) - y) / e; if (sl > .42 || Math.hypot(x - 206, z + 806) < 44 || Math.hypot(x - 100, z + 745) < 30) continue; const h = 7 + r() * 8; if (r() < .10) Y.push([x, y - .5, z, 3, 13 + r() * 6, .9]); else B.push([x, y - 1.2, z, h * 1.25, h, .85 + r() * .3]); }
    inst(mats.leafy, ball(7, lite ? 10 : 16), B, 260); const cy = new T.ConeGeometry(.5, 1, 6, 1).translate(0, .5, 0).toNonIndexed(), cc = new Float32Array(cy.attributes.position.count * 3); for (let i = 0; i < cc.length; i += 3) { const c = C('#3c6238'); cc.set([c.r, c.g, c.b], i); } cy.setAttribute('color', new T.BufferAttribute(cc, 3)); inst(mats.leafy, cy, Y, 400);
  }
  tube(f, ra, k, n, o = {}) { const r = this.r, p = [], nr = [], uv = [], ix = [], rep = o.rep || 1, L = f(0).distanceTo(f(1)), v0 = r() * 5, ph = r() * 6; for (let i = 0; i <= n; i++) { const u = i / n, c = f(u), e = f(Math.min(1, u + .02)).sub(f(Math.max(0, u - .02))).normalize(), s = Math.abs(e.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), a1 = s.clone().addScaledVector(e, -s.dot(e)).normalize(), a2 = e.clone().cross(a1), q = ra(u); for (let j = 0; j <= k; j++) { const a = j / k * 6.283, fl = o.flare ? 1 + .75 * Math.exp(-u * o.flare * 2.6) * (1 + .55 * Math.sin(a * 3 + ph)) + .05 * Math.sin(a * 5 + u * 14 + ph) : 1 + .08 * Math.sin(a * 2 + u * 9 + ph), d = a1.clone().multiplyScalar(Math.cos(a)).addScaledVector(a2, -Math.sin(a)); p.push(c.x + d.x * q * fl, c.y + d.y * q * fl, c.z + d.z * q * fl); nr.push(d.x, d.y, d.z); uv.push(j / k * rep, v0 + u * L); if (i < n && j < k) { const e = i * (k + 1) + j, g = e + k + 1; ix.push(e, e + 1, g, e + 1, g + 1, g); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); this.kit.add('pine', g, { uv: 'keep', color: o.c || '#ffffff', shade: o.shade || null }); }
  pine([x, z, h, R, la, ll, r0, near], id) {
    const r = this.r, y0 = hAt(x, z) - .12, close = near < 13, w = r() * 6, lx = Math.cos(la) * ll, lz = Math.sin(la) * ll, tp = (u) => V(x + lx * Math.pow(u, 1.15) + Math.sin(u * 5 + w) * .16 * u, y0 + h * .94 * u, z + lz * Math.pow(u, 1.15) + Math.cos(u * 4 + w) * .16 * u);
    (this.trunk ??= [])[id] = (Y) => tp(Math.max(0, (Y - y0) / (h * .94)));
    this.tube(tp, (u) => r0 * (1 - .80 * Math.pow(u, 1.1)) + .01, close ? (this.lite ? 9 : 14) : 6, close ? 18 : 8, { flare: h, rep: Math.max(1, Math.round(r0 * 6.3)), shade: (X, Y) => .55 + .45 * Math.min(1, (Y - y0) / .7) }); this.solids.push([x, z, x + .01, z, r0 * 1.15]);
    const key = Math.floor(x / 9) + ',' + Math.floor(z / 9), cell = this.cells.get(key) || this.cells.set(key, [[], []]).get(key), nb = close ? 15 : 9, tot = (close ? 150 : 62) * (this.lite ? .6 : 1) * (R / 2.8), sc = (close ? 1.45 : 2.35) * (this.lite ? 1.25 : 1), a0 = r() * 6;
    for (let i = 0; i < nb; i++) { const u = (id < 5 ? .50 : .42) + (id < 5 ? .48 : .56) * (i + r() * .4) / nb, a = a0 + i * 2.4 + (r() - .5) * .5, L = R * (1.12 - .80 * Math.pow((u - .4) / .6, 1.7)) * (.75 + r() * .45), s = tp(u), up = L * (.10 + r() * .28), k1 = (r() - .5) * .5, f = (t) => V(s.x + Math.cos(a + k1 * t) * L * t, s.y + up * t + L * .10 * Math.sin(t * 5.2), s.z + Math.sin(a + k1 * t) * L * t);
      if (close || i % 2) this.tube(f, (t) => r0 * .34 * (1 - u * .5) * (1 - .85 * t) + .006, close ? 6 : 3, close ? 8 : 4, { c: '#cfb9ae' });
      const m = Math.max(3, Math.round(tot / nb * (L / R) * 1.35)); for (let j = 0; j < m; j++) { const t = .30 + .76 * Math.pow((j + r()) / m, .7), p = f(t), q = (r() - .5) * L * .72 * (.35 + .65 * Math.sin(Math.min(1, t) * 2.6)); p.x += -Math.sin(a) * q; p.z += Math.cos(a) * q; p.y += -.06 + r() * .46 - Math.abs(q) * .10; this.put(cell, p, sc * (.75 + r() * .5), (p.y - y0) / h, Math.min(1, Math.hypot(p.x - s.x, p.z - s.z) / R)); } }
    for (let i = 0; i < tot * .10; i++) { const p = tp(.92 + r() * .10); p.x += (r() - .5) * .9; p.z += (r() - .5) * .9; p.y += r() * .3; this.put(cell, p, sc * (.7 + r() * .4), 1, .5); }
  }
  put(cell, p, s, v, out) { const r = this.r, q = C('#fff').multiplyScalar((.34 + .34 * out + .40 * v) * (.88 + r() * .24)); if (r() < .14) q.multiply(C('#ffeea0')); cell[r() < .5 ? 0 : 1].push([at(p.x, p.y, p.z, r() * 6.28, (r() - .5) * .55, (r() - .5) * .55, [s, s * 1.10, s]), q]); }
  limbs() { // 主景を縁取る横枝：点列に沿って枝を出し、先に針葉の塊をつける
    const r = this.r, Y = (x, z, h) => V(x, h, z), sc = this.lite ? 1.22 : 1, cell = this.cells.set('limb', [[], []]).get('limb');
    const L = [ // [点列, 太さ, 塊の始まり, 小枝の数, 小枝の長さ, 上下の振れ]
      [[[-3.22, -5.95, 2.86], [-2.6, -5.72, 3.36], [-1.7, -5.45, 3.32], [-.8, -5.3, 3.30], [.2, -5.4, 3.16], [1.0, -5.6, 3.02], [1.5, -5.8, 2.98]], .085, .30, 15, .62],
      [[[-2.3, -5.6, 3.38], [-1.5, -6.0, 3.02], [-.7, -6.5, 2.72], [0, -7.0, 2.44]], .050, .25, 10, .52],
      [[[-1.2, -5.35, 3.26], [-.4, -4.9, 3.55], [.6, -4.7, 3.62], [1.7, -4.9, 3.34]], .046, .25, 10, .55],
      [[[-3.4, -5.6, 3.5], [-2.7, -4.9, 3.75], [-1.7, -4.4, 3.8], [-.8, -4.2, 3.72]], .05, .3, 9, .55],
      [[[4.25, -6.25, 3.05], [3.9, -5.9, 3.45], [3.35, -5.6, 3.62], [2.7, -5.4, 3.55], [2.15, -5.3, 3.48]], .070, .35, 9, .50],
      [[[3.9, -5.9, 3.42], [3.4, -5.7, 3.22], [2.9, -5.5, 3.02]], .034, .4, 5, .36],
      [[[-5.1, -12.6, 5.0], [-4.0, -12.8, 5.1], [-2.9, -13.1, 4.7], [-2.2, -13.4, 4.45]], .06, .3, 9, .8],
      [[[-4.9, -14.6, 4.5], [-3.6, -14.9, 4.3], [-2.4, -15.4, 3.75], [-1.6, -15.8, 3.5]], .055, .25, 9, .85],
      [[[-4.7, -17.4, 3.4], [-3.6, -17.7, 3.35], [-2.8, -18.0, 2.95], [-2.2, -18.2, 2.7]], .045, .25, 8, .75]];
    [0, , , 0, 9, , 1, 2, 3].forEach((id, i) => { const q = L[i][0][0], p = this.trunk[id](q[1 + 1]); q[0] = p.x; q[1] = p.z; }); // 付け根は幹の芯から
    for (const [pts, rad, t0, n, len] of L) { const c = new T.CatmullRomCurve3(pts.map(p => Y(p[0], p[1], p[2]))), f = (t) => c.getPoint(Math.min(1, t)), big = pts[0][1] < -10 ? 1.35 : 1; this.tube(f, (t) => rad * (1 - .82 * t) + .006, 8, 20, { c: '#c6aea2' });
      for (let i = 0; i <= n; i++) { const t = t0 + (1 - t0) * i / n, s = f(t), d = f(Math.min(1, t + .03)).sub(f(t - .03)).normalize(), side = i === n ? 0 : i % 2 ? 1 : -1, l = len * (.6 + r() * .6) * (1 - .3 * t), a = Math.atan2(d.z, d.x) + side * (.55 + r() * .6), dy = (r() - .45) * .5, g = (u) => V(s.x + Math.cos(a) * l * u, s.y + l * dy * u - l * .16 * u * u, s.z + Math.sin(a) * l * u); this.tube(g, (u) => rad * .30 * (1 - .75 * u) + .003, 5, 5, { c: '#b79f92' });
        const m = Math.round((this.lite ? 4 : 6) * (l / .5)); for (let j = 0; j < m; j++) { const u = .35 + .7 * (j + r() * .5) / m, p = g(u), q = (r() - .5) * l * .55; p.x += -Math.sin(a) * q; p.z += Math.cos(a) * q; p.y += .02 + (r() - .4) * .07; this.put(cell, p, (.62 + r() * .30) * sc * big, .75, .85); } } }
  }
  update(cam) { const k = this.lite ? .8 : 1; for (const [me, s] of this.swaps) { const d = me.boundingSphere.center.distanceTo(cam) - me.boundingSphere.radius * .75, g = this.g[d < (this.lite ? 2.5 : 8) ? 0 : d < 19 * k ? 1 : 2][s]; if (me.geometry !== g) me.geometry = g; } }
}
