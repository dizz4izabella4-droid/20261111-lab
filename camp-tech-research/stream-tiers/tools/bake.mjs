// 仮景の素材を作る：node tools/bake.mjs → 形（.bin、gzip済み）と placement.json
import fs from 'node:fs'; import zlib from 'node:zlib';
import { L, N, LEN, HALF, cx, height, noise, rng } from '../world.js';
const out = new URL('../assets/', import.meta.url).pathname;
// 正二十面体を細かくした球
const icoCache = {};
function ico(sub) {
  if (icoCache[sub]) return icoCache[sub];
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map((p) => { const l = Math.hypot(...p); return p.map((c) => c / l); });
  let f = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for (let k = 0; k < sub; k++) {
    const m = new Map(), mid = (a, b) => { const key = a < b ? a + '_' + b : b + '_' + a; if (!m.has(key)) { const p = v[a].map((c, i) => c + v[b][i]), l = Math.hypot(...p); v.push(p.map((c) => c / l)); m.set(key, v.length - 1); } return m.get(key); };
    f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  }
  return (icoCache[sub] = { v, f });
}
class Mesh {
  constructor(i) { this.i = i; this.p = []; this.c = []; this.f = []; }
  add(vs, fs, col) { const b = this.p.length; vs.forEach((v, k) => { this.p.push(v); this.c.push(typeof col === 'function' ? col(v, k) : col); }); for (const [x, y, z] of fs) this.f.push([b + x, b + y, b + z]); }
  // 座標は (x, y, s) で組み、s は奥向き
  blob(x, y, s, rx, ry, sub, col, seed, rough = 0.35) {
    const { v, f } = ico(sub);
    const d = v.map(([a, b, c]) => 1 + (noise(a * 2.3 + seed, b * 2.3 + c * 3.1 + seed) - 0.5) * 2 * rough);
    this.add(v.map(([a, b, c], k) => [x + a * rx * d[k], y + b * ry * d[k], s + c * rx * d[k]]), f.map(([a, b, c]) => [a, c, b]), (_, k) => { const t = 0.62 + 0.38 * (v[k][1] * 0.5 + 0.5) + (d[k] - 1) * 0.6; return col.map((q) => q * t); });
  }
  cyl(x, y, s, r0, r1, h, seg, col, lx = 0, ls = 0) {
    const vs = [], fs = [];
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; vs.push([x + Math.cos(a) * r0, y, s + Math.sin(a) * r0], [x + lx + Math.cos(a) * r1, y + h, s + ls + Math.sin(a) * r1]); }
    for (let k = 0; k < seg; k++) { const a = k * 2; fs.push([a, a + 2, a + 1], [a + 1, a + 2, a + 3]); }
    this.add(vs, fs, (v) => { const t = 0.8 + 0.35 * noise(v[0] * 9, v[1] * 3); return col.map((q) => q * t); });
  }
  box(x, y, s, w, h, d, rot, col, top = 1) {
    const C = Math.cos(rot), S = Math.sin(rot), P = (a, b, c) => { const t = b > 0 ? top : 1; const u = a * w / 2 * t, q = c * d / 2; return [x + u * C - q * S, y + (b > 0 ? h : 0), s + u * S + q * C]; };
    for (const q of [[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]])
      this.add(q.map((p) => P(...p)), [[0, 2, 1], [0, 3, 2]], (v) => col.map((c) => c * (0.88 + 0.24 * noise(v[0] * 5, v[1] * 5 + v[2]))));
  }
  save(name, grass) {
    const nv = this.p.length, nor = Array.from({ length: nv }, () => [0, 0, 0]);
    for (const [a, b, c] of this.f) { const A = this.p[a], B = this.p[b], C = this.p[c]; const u = [B[0]-A[0], B[1]-A[1], -(B[2]-A[2])], w = [C[0]-A[0], C[1]-A[1], -(C[2]-A[2])]; const n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]]; for (const k of [a, b, c]) n.forEach((q, i) => (nor[k][i] += q)); }
    const big = nv > 65535 ? 1 : 0, g = grass || [];
    const head = Buffer.from(JSON.stringify({ i: this.i, verts: nv, index: this.f.length * 3, big, grass: g.length }));
    const parts = [], u32 = Buffer.alloc(4); u32.writeUInt32LE(head.length); parts.push(u32, head);
    let o = 4 + head.length; const pad = () => { const k = (4 - (o % 4)) % 4; if (k) parts.push(Buffer.alloc(k)); o += k; }; pad();
    const put = (a) => { const b = Buffer.from(a.buffer); parts.push(b); o += b.length; pad(); };
    put(Int16Array.from(this.p.flatMap(([x, y, s]) => [x * 512, y * 512, (s - this.i * L) * 512, 0].map(Math.round))));
    put(Int8Array.from(nor.flatMap((n) => { const l = 127 / (Math.hypot(...n) || 1); return [...n.map((q) => Math.round(q * l)), 0]; })));
    put(Uint8Array.from(this.c.flatMap((c) => [...c.map((q) => Math.max(0, Math.min(255, Math.round(q * 255)))), 255])));
    put((big ? Uint32Array : Uint16Array).from(this.f.flat())); put(Float32Array.from(g.flat()));
    const raw = Buffer.concat(parts), gz = zlib.gzipSync(raw, { level: 9 }); fs.writeFileSync(out + name, gz);
    return { name, verts: nv, tris: this.f.length, grass: g.length, gz: gz.length };
  }
}
const s1 = (q) => q;
const mix = (a, b, t) => a.map((q, k) => q * (1 - t) + b[k] * t);
const report = [], place = { trees: [], rocks: [], boxes: [] };
for (let i = 0; i < N; i++) {
  const R = rng(1000 + i), near = new Mesh(i), mid = new Mesh(i), far = new Mesh(i), used = [];
  const s0 = i * L, houses = [];
  if (i === 0) houses.push([-9, 15, 5.4, 4.2, 6, 0.12, [0.62, 0.55, 0.43], [0.32, 0.2, 0.13], 'mill']);
  if (i === 11) houses.push([-9.5, 366, 6, 5.2, 6, -0.1, [0.72, 0.6, 0.46], [0.42, 0.16, 0.1], ''], [9.5, 372, 5, 6, 7, 0.1, [0.66, 0.56, 0.5], [0.36, 0.14, 0.12], '']);
  if (i === 5) houses.push([8.5, 176, 3.4, 2.6, 3.6, -0.2, [0.56, 0.52, 0.45], [0.25, 0.27, 0.2], '']);
  for (const [dx, s, w, h, d, rot, wall, roof, kind] of houses) {
    const x = cx(s) + dx, y = height(x, s) - 0.5; used.push([x, s, 6]); place.boxes.push([x, s, Math.max(w, d) * 0.75]);
    for (const m of [near, mid, far]) { m.box(x, y, s, w, h + 0.5, d, rot, wall); m.box(x, y + h + 0.5, s, w * 1.22, w * 0.55, d * 1.14, rot, roof, 0.06); }
    const C = Math.cos(rot), S = Math.sin(rot), side = -Math.sign(dx);
    for (const m of [near, mid]) for (const k of [-1, 1]) { const u = side * (w / 2 + 0.03), q = k * d * 0.24; m.box(x + u * C - q * S, y + 1.7, s + u * S + q * C, 0.12, 1.1, 0.9, rot, [0.09, 0.07, 0.05]); }
    for (let k = 0; k < 9; k++) { const q = (k / 8 - 0.5) * d, u = side * (w / 2 + 0.05); near.box(x + u * C - q * S, y + 0.4, s + u * S + q * C, 0.14, h - 0.1, 0.12, rot, [0.24, 0.16, 0.1]); }
    if (kind === 'mill') for (const [m, seg] of [[near, 16], [mid, 8]]) for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2, r = 1.9; m.box(x + w / 2 + 0.75, y + 2.1 + Math.sin(a) * r, s + Math.cos(a) * r, 0.8, 0.2, 0.3 * 16 / seg, 0, [0.3, 0.2, 0.12]); }
    if (kind === 'mill') for (const [m, seg] of [[near, 32], [mid, 12]]) for (const e of [-0.36, 0.36]) { // 水車の輪と輻
      const vs = [], fs = []; const X = x + w / 2 + 0.75 + e; for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; for (const r of [1.72, 2.12]) vs.push([X, y + 2.2 + Math.sin(a) * r, s + Math.cos(a) * r]); } for (let k = 0; k < seg; k++) { const p = k * 2; fs.push([p, p + 1, p + 2], [p + 1, p + 3, p + 2]); }
      m.add([...vs], fs, [0.26, 0.17, 0.1]); m.add([...vs], fs.map(([a, b, c]) => [a, c, b]), [0.26, 0.17, 0.1]); for (const [h, d] of [[4, 0.14], [0.14, 4]]) m.box(X, y + 2.2 - h / 2, s, 0.08, h, d, 0, [0.28, 0.19, 0.11]); m.box(X, y + 2.05, s, 0.8, 0.3, 0.3, 0, [0.2, 0.13, 0.08]); }
  }
  if (i === 6 || i === 10) { // 石の門
    const s = s0 + 16, X = cx(s); for (const m of [near, mid, far]) { for (const k of [-1, 1]) m.box(X + k * 3.4, height(X + k * 3.4, s) - 0.4, s, 1.3, 5, 1.3, 0, [0.5, 0.48, 0.43]); m.box(X, height(X, s) + 4.4, s, 8.4, 1, 1.5, 0, [0.46, 0.44, 0.4]); }
    for (let k = 0; k < 70; k++) { const e = k % 2 ? 1 : -1, y = R() * 4.4; near.box(X + e * (3.4 + (R() - 0.5) * 0.9), height(X + e * 3.4, s) + y, s + (R() < 0.5 ? -1 : 1) * 0.66, 0.3 + R() * 0.35, 0.22 + R() * 0.2, 0.08, 0, [0.42 + R() * 0.2, 0.42 + R() * 0.16, 0.36 + R() * 0.14]); }
    used.push([X - 3.4, s, 2], [X + 3.4, s, 2]);
  }
  if (i >= 10) for (let k = 0; k < 4; k++) { // 仮の布干し
    const s = s0 + 4 + k * 7.4, X = cx(s), c = [[0.62, 0.12, 0.1], [0.12, 0.26, 0.5], [0.75, 0.5, 0.12], [0.5, 0.2, 0.42]][(k + i) % 4], e = k % 2 ? 1 : -1, bx = X + e * 5;
    if (i === 10 && k === 1) continue;
    for (const m of [near, mid]) { m.cyl(bx, height(bx, s) - 0.2, s, 0.07, 0.06, 3.2, m === near ? 8 : 4, [0.3, 0.2, 0.12]); m.cyl(bx, height(bx, s + 4) - 0.2, s + 4, 0.07, 0.06, 3.2, m === near ? 8 : 4, [0.3, 0.2, 0.12]); }
    for (const [m, n] of [[near, 28], [mid, 6]]) { const vs = [], fs = []; for (let a = 0; a <= n; a++) for (const b of [0, 1]) { const q = a / n; vs.push([bx + Math.sin(q * 15) * 0.12 * b, height(bx, s) + 2.9 - Math.sin(q * Math.PI) * 0.18 - b * 1.9, s + q * 4]); } for (let a = 0; a < n; a++) { const p = a * 2; fs.push([p, p + 1, p + 2], [p + 1, p + 3, p + 2], [p, p + 2, p + 1], [p + 1, p + 2, p + 3]); } m.add([...vs], fs.filter((_, z) => z % 4 < 2), c); m.add([...vs], fs.filter((_, z) => z % 4 > 1), c); }
    used.push([bx, s + 2, 3]);
  }
  for (let s = s0 + 1; s < s0 + L; s += 2.6) for (const e of i % 3 === 1 ? [-1, 1] : [1]) { // 柵
    const x = cx(s) + e * 2.5, y = height(x, s); near.cyl(x, y - 0.1, s, 0.07, 0.055, 0.95, 7, [0.34, 0.25, 0.16]); mid.box(x, y - 0.1, s, 0.12, 0.95, 0.12, 0, [0.3, 0.22, 0.14]);
    const t = s + 2.6, x2 = cx(t) + e * 2.5; for (const hh of [0.45, 0.78]) { const a = Math.atan2(t - s, x2 - x); near.box((x + x2) / 2, (y + height(x2, t)) / 2 + hh - 0.1, (s + t) / 2, Math.hypot(t - s, x2 - x), 0.09, 0.06, a, [0.38, 0.28, 0.18]); }
  }
  const au = Math.min(1, Math.max(0, (s0 - 110) / 170));
  let nT = 0;
  for (let k = 0; k < 400 && nT < 15; k++) {
    const s = s0 + 0.8 + R() * (L - 1.6), e = R() < 0.5 ? -1 : 1, x = cx(s) + e * (5 + R() * 15);
    if (Math.abs(x) > HALF - 1.5 || used.some(([a, b, r]) => Math.hypot(a - x, b - s) < r + 1.2)) continue; used.push([x, s, 1.7]); nT++;
    const y = height(x, s) - 0.15, H = 3.4 + R() * 2.6, w = 1.5 + R() * 0.8, sd = R() * 99, lx = (R() - 0.5) * 0.7;
    const hue = R(), green = mix([0.12, 0.26, 0.06], [0.26, 0.38, 0.1], hue), fall = mix([0.62, 0.2, 0.05], [0.78, 0.48, 0.1], hue), col = mix(green, fall, Math.min(1, Math.max(0, au * 1.5 - R() * 0.4)));
    place.trees.push([x, s, w * 1.35]);
    near.cyl(x, y, s, 0.24, 0.13, H, 10, [0.23, 0.16, 0.11], lx);
    for (let b = 0; b < 3; b++) { const a = R() * 6.28; near.cyl(x + lx * 0.6, y + H * (0.55 + b * 0.12), s, 0.08, 0.035, 1.1, 6, [0.23, 0.16, 0.11], Math.cos(a) * 1.1, Math.sin(a) * 1.1); }
    const B = [[0, 0.3, 0, 1]]; for (let b = 0; b < 6; b++) { const a = (b / 6) * 6.28 + R(); B.push([Math.cos(a) * w * 0.72, (R() - 0.35) * 1.3, Math.sin(a) * w * 0.72, 0.55 + R() * 0.25]); }
    B.forEach(([a, b, c, r], q) => { near.blob(x + lx + a, y + H + b, s + c, w * r, w * r * 0.85, 2, col, sd + q, 0.42); if (q < 5) mid.blob(x + lx + a, y + H + b, s + c, w * r * 1.04, w * r * 0.88, 1, col, sd + q, 0.42); });
    mid.cyl(x, y, s, 0.24, 0.13, H, 4, [0.23, 0.16, 0.11], lx); far.cyl(x, y, s, 0.22, 0.16, H, 3, [0.23, 0.16, 0.11], lx);
    far.blob(x + lx, y + H + 0.3, s, w * 1.32, w * 1.05, 1, col, sd, 0.3);
  }
  for (let k = 0; k < 22; k++) {
    const s = s0 + 0.6 + R() * (L - 1.2), e = R() < 0.5 ? -1 : 1, x = cx(s) + e * (2.9 + R() * R() * 14), r = 0.18 + R() * R() * 0.8, y = height(x, s); if (Math.abs(x) > HALF - 1 || used.some(([a, b, q]) => Math.hypot(a - x, b - s) < q * 0.8)) continue;
    const c = mix([0.34, 0.34, 0.31], [0.44, 0.4, 0.33], R()); place.rocks.push([x, s, r * 1.2]); near.blob(x, y + r * 0.15, s, r, r * 0.7, 2, c, k * 3 + i, 0.5); mid.blob(x, y + r * 0.15, s, r, r * 0.7, 1, c, k * 3 + i, 0.5);
  }
  // 遠：地面も頂点色で一緒に入れる
  { const vs = [], fs = [], nx = 8, ns = 4; for (let b = 0; b <= ns; b++) for (let a = 0; a <= nx; a++) { const x = -HALF + (2 * HALF * a) / nx, s = s0 + (L * b) / ns; vs.push([x, height(x, s) - 0.12, s]); } for (let b = 0; b < ns; b++) for (let a = 0; a < nx; a++) { const p = b * (nx + 1) + a, r = p + nx + 1; fs.push([p, p + 1, r], [p + 1, r + 1, r]); } far.add(vs, fs, (v) => { const t = Math.min(1, Math.max(0, (v[2] - 130) / 170)), d = Math.abs(v[0] - cx(v[2])); return d < 2.6 ? [0.4, 0.33, 0.23] : mix([0.16, 0.25, 0.08], [0.4, 0.25, 0.09], t); }); }
  const grass = []; for (let k = 0; grass.length < 4200 && k < 60000; k++) { const s = s0 + R() * L, e = R() < 0.5 ? -1 : 1, d = 1.75 + Math.pow(R(), 1.6) * 15, x = cx(s) + e * d; if (Math.abs(x) > HALF || noise(x * 0.6, s * 0.6) < 0.3 || place.boxes.some(([a, b, r]) => Math.hypot(a - x, b - s) < r)) continue; grass.push([x, s, R() * 6.28, 0.65 + R() * 0.8, R()]); }
  report.push(near.save(`near-${i}.bin`, grass), mid.save(`mid-${i}.bin`), far.save(`far-${i}.bin`));
}
// 両側の山並み（常に置いておく一番遠い景色）
{ const m = new Mesh(0); for (const e of [-1, 1]) { const vs = [], fs = [], nx = 7, ns = 60; for (let b = 0; b <= ns; b++) for (let a = 0; a <= nx; a++) { const s = -140 + (LEN + 280) * b / ns, d = HALF - 1.5 + Math.pow(a / nx, 1.6) * 38; const x = e * d, k = Math.max(0, d - HALF); vs.push([x, height(e * Math.min(d, HALF), Math.max(0, Math.min(LEN, s))) + k * 0.62 * (0.4 + noise(s * 0.028 + e, k * 0.05)) + (noise(s * 0.11, k * 0.3) - 0.5) * Math.min(4, k * 0.4) - (a === 0 ? 1.8 : a === 1 ? 0.5 : 0), s]); } for (let b = 0; b < ns; b++) for (let a = 0; a < nx; a++) { const p = b * (nx + 1) + a, r = p + nx + 1; const q = [[p, p + 1, r], [p + 1, r + 1, r]]; fs.push(...(e > 0 ? q : q.map(([x, y, z]) => [x, z, y]))); } m.add(vs, fs, (v) => { const t = Math.min(1, Math.max(0, (v[2] - 110) / 180)), n = noise(v[0] * 0.2, v[2] * 0.2); return mix([0.12 + n * 0.07, 0.21 + n * 0.08, 0.08], [0.44 + n * 0.14, 0.22 + n * 0.1, 0.07], t); }); }
  for (const [a, b] of [[-140, 0.5], [LEN - 0.5, LEN + 140]]) { // 両端の先：道の続きを谷ごと持ち上げて閉じる
    const vs = [], fs = [], nx = 14, ns = 14; for (let j = 0; j <= ns; j++) for (let k = 0; k <= nx; k++) { const x = -HALF - 1 + (2 * HALF + 2) * k / nx, q = s1(a + (b - a) * j / ns), o = Math.max(0, -q, q - LEN); vs.push([x, height(Math.max(-HALF, Math.min(HALF, x)), Math.max(0, Math.min(LEN, q))) + Math.pow(o, 1.25) * 0.07 + (noise(x * 0.1, q * 0.06) - 0.5) * Math.min(6, o * 0.2) - 0.05, q]); }
    for (let j = 0; j < ns; j++) for (let k = 0; k < nx; k++) { const p = j * (nx + 1) + k, r = p + nx + 1; fs.push([p, p + 1, r], [p + 1, r + 1, r]); } const col = a < 0 ? [0.15, 0.24, 0.08] : [0.48, 0.27, 0.09]; m.add(vs, fs, (v) => { const n = 0.75 + 0.5 * noise(v[0] * 0.3, v[2] * 0.2); return col.map((c) => c * n); });
    const Z = rng(a + 500); for (let k = 0; k < 34; k++) { const x = (Z() * 2 - 1) * HALF, q = a < 0 ? -6 - Z() * 70 : LEN + 6 + Z() * 70, o = Math.max(-q, q - LEN), y = height(x, a < 0 ? 0 : LEN) + Math.pow(o, 1.25) * 0.07; m.cyl(x, y - 1, q, 0.22, 0.14, 5, 5, [0.2, 0.14, 0.09]); m.blob(x, y + 5, q, 2.4 + Z(), 2.1, 1, a < 0 ? [0.14, 0.25, 0.07] : [0.66, 0.3, 0.07], k, 0.4); } }
  // s は -140〜 なので int16 に入るよう 1/2 縮尺にはせず、4枚に分けず float で別形式にする
  const nv = m.p.length, f = new Float32Array(nv * 6); m.p.forEach((p, k) => f.set([p[0], p[1], -p[2], ...m.c[k]], k * 6)); const ix = Uint32Array.from(m.f.flat()); const h = Buffer.alloc(8); h.writeUInt32LE(nv, 0); h.writeUInt32LE(ix.length, 4); fs.writeFileSync(out + 'hills.bin', zlib.gzipSync(Buffer.concat([h, Buffer.from(f.buffer), Buffer.from(ix.buffer)]), { level: 9 })); }
const cxs = Array.from({ length: LEN * 8 + 1 }, (_, k) => +cx(k / 8).toFixed(4));
fs.writeFileSync(new URL('./placement.json', import.meta.url), JSON.stringify({ L, N, LEN, cx: cxs, ...place }));
const cap = (t, k) => Math.max(...report.filter((r) => r.name.startsWith(t)).map((r) => r[k]));
fs.writeFileSync(out + 'caps.json', JSON.stringify({ verts: cap('near', 'verts'), index: cap('near', 'tris') * 3, grass: cap('near', 'grass') }));
console.table(report);
