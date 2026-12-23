// 野石積みの石垣と岩。石は1つずつ、切り面のある丸い塊
import * as T from 'three';
import { rngOf, at } from './kit.js';
import { hAt, vn } from './land.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
export function stoneGeo(seed, seg, box = true, flat = 1) { // 面で切った凸の塊（面と面の境は丸い）
  const r = rngOf(seed), P = []; const add = (x, y, z, d) => P.push([V(x, y, z).normalize(), d]);
  if (box) { for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) add(x + (r() - .5) * .30, y + (r() - .5) * .26, z + (r() - .5) * .26, .47 + r() * .05); for (let i = 0; i < 9; i++) add((r() < .5 ? -1 : 1) * (.5 + r()), (r() < .5 ? -1 : 1) * (.5 + r()), (r() < .5 ? -1 : 1) * (.3 + r() * .6), .54 + r() * .13); }
  else for (let i = 0; i < 13; i++) { const y = 1 - 2 * (i + .5) / 13, a = i * 2.4 + r(), q = Math.sqrt(1 - y * y); add(Math.cos(a) * q, y + (r() - .5) * .3, Math.sin(a) * q, .43 + r() * .13); }
  const g = new T.BoxGeometry(1, 1, 1, seg, seg, seg); g.deleteAttribute('uv'); g.deleteAttribute('normal'); // 角を溶接して滑らかな法線にする
  const p = g.attributes.position, key = new Map(), map = [], pos = [], v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 1e4)).join(); if (!key.has(k)) { key.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } map.push(key.get(k)); }
  const c = []; for (let i = 0; i < pos.length; i += 3) { v.set(pos[i], pos[i + 1], pos[i + 2]); v.set(Math.tan(v.x * 1.45), Math.tan(v.y * 1.45), Math.tan(v.z * 1.45)).normalize(); let s = 0; for (const [n, d] of P) { const k = v.dot(n) / d; if (k > 0) s += Math.pow(k, box ? 17 : 24); } const R = Math.pow(s, box ? -1 / 17 : -1 / 24); pos[i] = v.x * R; pos[i + 1] = v.y * R * flat; pos[i + 2] = v.z * R; const e = Math.max(Math.abs(pos[i]) / .5, Math.abs(pos[i + 1]) / .5 / flat); const a = 1 - .55 * Math.max(0, Math.min(1, (e - .74) / .26)); c.push(a, a * .985, a * .97); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new T.Float32BufferAttribute(c, 3)); o.setIndex(Array.from(g.index.array, i => map[i])); o.computeVertexNormals(); return o;
}
function rough(g, k) { // 大岩：縦の割れ目と段を刻む
  const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = vn(x * 7 + k * 9 + 40, z * 7 + y * 1.6 + 40), b = Math.abs(vn((x + z) * 4.2 + k * 5 + 60, y * 2.6 + (x - z) * 2 + 60) - .5) * 2, q = Math.max(0, 1 - b * 5), s = 1 + (a - .5) * .10 - q * .055; p.setXYZ(i, x * s, y * s, z * s); const m = 1 - q * .30; c.setXYZ(i, c.getX(i) * m, c.getY(i) * m, c.getZ(i) * m); }
  g.computeVertexNormals(); return g;
}
export class Stones {
  constructor(lite) { this.lite = lite; this.r = rngOf(404); this.list = {}; this.solids = []; this.geo = {}; for (let i = 0; i < 7; i++) { this.geo['a' + i] = stoneGeo(20 + i, lite ? 4 : 7); this.geo['b' + i] = stoneGeo(20 + i, lite ? 2 : 3); this.geo['c' + i] = stoneGeo(20 + i, lite ? 3 : 5); } for (let i = 0; i < 4; i++) { this.geo['r' + i] = stoneGeo(60 + i, lite ? 5 : 8, false); this.geo['s' + i] = stoneGeo(80 + i, 3, false); this.geo['m' + i] = rough(stoneGeo(130 + i, lite ? 12 : 22, false), i); this.geo['f' + i] = stoneGeo(90 + i, lite ? 4 : 7, false, .42); this.geo['g' + i] = stoneGeo(110 + i, lite ? 3 : 4, true, .8); } }
  put(k, m, c = '#ffffff') { (this.list[k] ??= []).push([m, new T.Color(c).multiplyScalar(.90 + this.r() * .18)]); }
  rock(x, z, w, h, d, ry, o = {}) { const y = o.y ?? hAt(x, z); this.put((o.far ? 's' : w > 1.6 ? 'm' : 'r') + ((o.v ?? this.r() * 4) | 0), at(x, y + h * (o.sink ?? .28), z, ry, (this.r() - .5) * .2, (this.r() - .5) * .2, [w, h, d]), o.c || '#e2d8cc'); if (!o.free && w > .45) this.solids.push([x, z, x + .01, z, w * .42]); }
  // 石垣：pts=[[x,z],…]、段ごとに幅の違う石を並べ、上は不ぞろい
  wall(pts, H, o = {}) {
    const r = this.r, far = o.far, k = far ? 'b' : 'a', th = o.th || .46; const seg = [], L = [0]; for (let i = 1; i < pts.length; i++) { seg.push([pts[i - 1], pts[i]]); L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.solids.push([...pts[i - 1], ...pts[i], th * .5]); }
    const len = L[L.length - 1], pos = (s) => { s = Math.max(0, Math.min(len - 1e-4, s)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]), [a, b] = seg[i - 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(-(b[1] - a[1]), b[0] - a[0])]; };
    const hs = (s) => typeof H === 'function' ? H(s / len) : H, unit = o.unit || .29, rows = Math.max(2, Math.round(hs(len / 2) / unit));
    const held = []; for (let c = 0; c < rows; c++) { let s = -r() * .25; const big = c === 0 ? 1.18 : c === rows - 1 ? .96 : 1; while (s < len) { const w = (o.w || .42) * (.62 + r() * .86) * (far ? 1.15 : 1), m = s + w / 2; s += w; if (m < 0 || m > len + .1) continue; const hh = hs(m) / rows, [x, z, a] = pos(m), top = c === rows - 1, y = hAt(x, z) - .05 + hh * c; if (held.some(([a, b, q]) => q === c && m > a - .04 && m < b + .04)) continue; const tall = !far && !top && c < rows - 1 && r() < .24; if (tall) held.push([s - w, s, c + 1]); const h = (tall ? 1.85 : 1) * hh * big * (top ? .92 + r() * .62 : 1.0 + r() * .12); if (top && r() < (o.miss ?? .06)) continue;
      const warm = r(), col = warm < .2 ? '#fff2e2' : warm < .4 ? '#e9e1de' : '#f8eee2'; this.put(k + ((r() * 7) | 0), at(x + (r() - .5) * .03, y + h / 2 - (c ? .012 : .04), z + (r() - .5) * .03, a + (r() < .5 ? Math.PI : 0) + (r() - .5) * .07, (r() - .5) * .06, (r() - .5) * (top ? .16 : .06), [w * .985, h * .985, th * (c === 0 ? 1.12 : .94 + r() * .12)]), col); } }
    if (!far) for (let i = 1; i < pts.length; i++) { const [a, b] = seg[i - 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = L[i] - L[i - 1]; (this.core ??= []).push([x, z, l, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), hs((L[i] + L[i - 1]) / 2) * .50, th * .4]); }
    // 根元にこぼれた石
    if (!o.clean) for (let i = 0; i < len * (o.fall ?? .5); i++) { const [x, z, a] = pos(r() * len), s = r() < .5 ? 1 : -1, d = th * .5 + .1 + r() * .3; this.rock(x + Math.sin(a) * d * s, z + Math.cos(a) * d * s, .12 + r() * .2, .10 + r() * .12, .12 + r() * .16, r() * 6, { far: 1, free: 1, c: '#e0d6ca' }); }
  }
  slab(x, z, w, d, ry) { this.put('f' + ((this.r() * 4) | 0), at(x, hAt(x, z) + .002, z, ry, 0, 0, [w, .13, d]), '#f3e6da'); }
  build(mats, scene, kit) {
    for (const [x, z, l, a, h, t] of this.core || []) kit.box('plain', l, h + .3, t, x, hAt(x, z) - .3, z, { ry: a, c: 0, color: '#7d6f5e' });
    const CELL = 16, p = V(); for (const [k, l] of Object.entries(this.list)) { const cells = new Map(); for (const e of l) { p.setFromMatrixPosition(e[0]); const c = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); (cells.get(c) || cells.set(c, []).get(c)).push(e); } for (const q of cells.values()) { const me = new T.InstancedMesh(this.geo[k], k[0] === 'f' || k[0] === 'g' ? mats.trim : mats.rock, q.length); q.forEach(([m, c], i) => { me.setMatrixAt(i, m); me.setColorAt(i, c); }); me.castShadow = me.receiveShadow = true; me.computeBoundingSphere(); scene.add(me); } }
  }
}
